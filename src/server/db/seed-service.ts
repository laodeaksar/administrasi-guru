import { randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { and, asc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { accounts, schoolSettings, sessions, users, verifications } from '@/server/db/schema'
import { passwordSchema } from '@/shared/schemas/password'

const ADMIN_RESET_VERIFICATION_IDENTIFIER = 'kasiaar:admin-env-reset'

// Skema validasi variabel lingkungan untuk pembuatan atau reset akun Admin pertama
const seedEnvSchema = z.object({
  name: z.string().trim().min(2, 'SEED_ADMIN_NAME minimal 2 karakter'),
  email: z.string().trim().email('SEED_ADMIN_EMAIL harus berupa alamat email yang valid'),
  password: passwordSchema,
})

export interface SeedEnvDiagnostics {
  configured: boolean
  valid: boolean
  issues: string[]
  adminResetFlagActive: boolean
}

export interface SeedResult {
  ok: boolean
  created: boolean
  resetApplied: boolean
  message: string
  issues?: string[]
}

export interface SeedInitialAdminOptions {
  forceReset?: boolean
  resetTrigger?: string
}

// Membaca nilai pemicu reset Admin dari environment variable (nilai false/0/off/kosong dianggap tidak aktif)
export function getAdminForceResetTrigger(): string | null {
  const raw = process.env.SEED_ADMIN_FORCE_RESET?.trim()
  if (!raw) return null
  const lowered = raw.toLowerCase()
  if (lowered === 'false' || lowered === '0' || lowered === 'no' || lowered === 'off') {
    return null
  }
  return raw
}

export function isAdminForceResetEnabled(): boolean {
  return getAdminForceResetTrigger() !== null
}

// Mengecek kelengkapan dan kepatuhan kebijakan variabel SEED_ADMIN_* tanpa pernah mengembalikan nilai rahasia
export function inspectSeedAdminEnv(): SeedEnvDiagnostics {
  const rawEmail = process.env.SEED_ADMIN_EMAIL?.trim() ?? ''
  const rawPassword = process.env.SEED_ADMIN_PASSWORD ?? ''
  const configured = Boolean(rawEmail || rawPassword)
  const adminResetFlagActive = isAdminForceResetEnabled()

  if (!configured) {
    return {
      configured: false,
      valid: false,
      issues: [],
      adminResetFlagActive,
    }
  }

  const parsed = seedEnvSchema.safeParse({
    name: process.env.SEED_ADMIN_NAME?.trim() || 'Administrator Sekolah',
    email: rawEmail.toLowerCase(),
    password: rawPassword,
  })

  if (parsed.success) {
    return {
      configured: true,
      valid: true,
      issues: [],
      adminResetFlagActive,
    }
  }

  const issues = parsed.error.issues.map((issue) => {
    const fieldLabel = issue.path.join('.') || 'env'
    return `${fieldLabel}: ${issue.message}`
  })

  return {
    configured: true,
    valid: false,
    issues,
    adminResetFlagActive,
  }
}

// Menghapus penanda reset sekali jalan saat SEED_ADMIN_FORCE_RESET sudah dicabut dari environment
export async function clearAdminForceResetMarker(): Promise<void> {
  if (!isDatabaseConfigured()) return
  const db = getDb()
  await db
    .delete(verifications)
    .where(eq(verifications.identifier, ADMIN_RESET_VERIFICATION_IDENTIFIER))
}

// Menjalankan seed akun Admin pertama secara idempoten, atau reset sekali jalan bila forceReset diaktifkan
// Kata sandi diperiksa dengan passwordSchema yang sama dan tidak pernah dicetak di log maupun disimpan di penanda.
export async function seedInitialAdmin(
  options: SeedInitialAdminOptions = {},
): Promise<SeedResult> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      created: false,
      resetApplied: false,
      message:
        'DATABASE_URL belum diisi. Tambahkan alamat koneksi PostgreSQL (Supabase) ke .env atau Secrets.',
    }
  }

  const parsedEnv = seedEnvSchema.safeParse({
    name: process.env.SEED_ADMIN_NAME?.trim() || 'Administrator Sekolah',
    email: process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ?? '',
    password: process.env.SEED_ADMIN_PASSWORD ?? '',
  })

  if (!parsedEnv.success) {
    const issues = parsedEnv.error.issues.map((issue) => {
      const fieldLabel = issue.path.join('.') || 'env'
      return `${fieldLabel}: ${issue.message}`
    })
    return {
      ok: false,
      created: false,
      resetApplied: false,
      message: 'Pengaturan lingkungan akun Admin belum memenuhi syarat.',
      issues,
    }
  }

  const { name, email, password } = parsedEnv.data
  const db = getDb()

  // Pastikan baris tunggal pengaturan_sekolah tersedia dengan nilai kosong (tanpa nilai bawaan untuk penilaian/presensi)
  await db
    .insert(schoolSettings)
    .values({ id: 1 })
    .onConflictDoNothing({ target: schoolSettings.id })

  const forceReset = Boolean(options.forceReset)
  const resetTrigger = options.resetTrigger?.trim() || null
  // Penanda non-sensitif (hanya pemicu + email, tanpa kata sandi) agar reset serverless berjalan sekali saja
  const markerValue = resetTrigger ? `${resetTrigger}::${email}` : null

  if (forceReset && markerValue) {
    const existingMarker = await db
      .select({ id: verifications.id, value: verifications.value })
      .from(verifications)
      .where(eq(verifications.identifier, ADMIN_RESET_VERIFICATION_IDENTIFIER))
      .limit(1)

    if (existingMarker[0]?.value === markerValue) {
      return {
        ok: true,
        created: false,
        resetApplied: false,
        message:
          'Reset akun Admin via environment untuk pemicu saat ini sudah dijalankan. Hapus SEED_ADMIN_FORCE_RESET dari pengaturan deployment.',
      }
    }
  }

  const matchingEmailRows = await db
    .select({ id: users.id, role: users.role, email: users.email })
    .from(users)
    .where(sql`lower(${users.email}) = ${email}`)
    .limit(1)

  const matchingEmailUser = matchingEmailRows[0] ?? null

  if (!forceReset) {
    const existingAdminRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1)

    if (matchingEmailUser || existingAdminRows[0]) {
      return {
        ok: true,
        created: false,
        resetApplied: false,
        message: 'Akun Admin awal sudah tersedia di database. Tidak ada data yang ditimpa.',
      }
    }
  }

  if (matchingEmailUser && matchingEmailUser.role !== 'admin') {
    return {
      ok: false,
      created: false,
      resetApplied: false,
      message: 'Email SEED_ADMIN_EMAIL sudah digunakan oleh akun non-Admin.',
    }
  }

  let targetAdminId: string | null = matchingEmailUser?.id ?? null
  if (!targetAdminId && forceReset) {
    const existingAdmins = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .orderBy(asc(users.createdAt))
      .limit(1)
    targetAdminId = existingAdmins[0]?.id ?? null
  }

  const hashedPassword = await hashPassword(password)
  const now = new Date()

  if (targetAdminId) {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          name,
          email,
          emailVerified: true,
          mustChangePassword: true,
          updatedAt: now,
        })
        .where(eq(users.id, targetAdminId))

      const existingCredential = await tx
        .select({ id: accounts.id })
        .from(accounts)
        .where(and(eq(accounts.userId, targetAdminId), eq(accounts.providerId, 'credential')))
        .limit(1)

      if (existingCredential[0]) {
        await tx
          .update(accounts)
          .set({
            accountId: targetAdminId,
            password: hashedPassword,
            updatedAt: now,
          })
          .where(eq(accounts.id, existingCredential[0].id))
      } else {
        await tx.insert(accounts).values({
          id: randomUUID(),
          accountId: targetAdminId,
          providerId: 'credential',
          userId: targetAdminId,
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        })
      }

      // Cabut seluruh sesi lama Admin agar kata sandi lama tidak bisa meneruskan sesi aktif
      await tx.delete(sessions).where(eq(sessions.userId, targetAdminId))

      if (markerValue) {
        await tx
          .delete(verifications)
          .where(eq(verifications.identifier, ADMIN_RESET_VERIFICATION_IDENTIFIER))
        await tx.insert(verifications).values({
          id: randomUUID(),
          identifier: ADMIN_RESET_VERIFICATION_IDENTIFIER,
          value: markerValue,
          expiresAt: new Date(now.getTime() + 1000 * 60 * 60 * 24 * 365),
          createdAt: now,
          updatedAt: now,
        })
      }
    })

    return {
      ok: true,
      created: false,
      resetApplied: true,
      message:
        'Kredensial akun Admin berhasil direset dari environment dengan status wajib ganti kata sandi aktif. Segera hapus SEED_ADMIN_FORCE_RESET setelah masuk.',
    }
  }

  const userId = randomUUID()
  const accountId = randomUUID()

  await db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      name,
      email,
      emailVerified: true,
      role: 'admin',
      // Akun Admin dari seed wajib mengganti kata sandi saat login pertama
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now,
    })

    await tx.insert(accounts).values({
      id: accountId,
      accountId: userId,
      providerId: 'credential',
      userId,
      password: hashedPassword,
      createdAt: now,
      updatedAt: now,
    })

    if (markerValue) {
      await tx
        .delete(verifications)
        .where(eq(verifications.identifier, ADMIN_RESET_VERIFICATION_IDENTIFIER))
      await tx.insert(verifications).values({
        id: randomUUID(),
        identifier: ADMIN_RESET_VERIFICATION_IDENTIFIER,
        value: markerValue,
        expiresAt: new Date(now.getTime() + 1000 * 60 * 60 * 24 * 365),
        createdAt: now,
        updatedAt: now,
      })
    }
  })

  return {
    ok: true,
    created: true,
    resetApplied: forceReset,
    message: 'Akun Admin pertama berhasil dibuat dengan status wajib ganti kata sandi aktif.',
  }
}
