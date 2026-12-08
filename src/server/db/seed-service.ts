import { randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { and, asc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { accounts, schoolSettings, sessions, users } from '@/server/db/schema'
import { passwordSchema } from '@/shared/schemas/password'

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
}

export interface SeedResult {
  ok: boolean
  created: boolean
  resetApplied: boolean
  message: string
  issues?: string[]
}

export interface SeedInitialAdminOptions {
  // Hanya boleh diaktifkan secara eksplisit lewat CLI `npm run db:reset-admin` (--force-reset) atau GitHub Actions
  forceReset?: boolean
}

// Mengecek kelengkapan dan kepatuhan kebijakan variabel SEED_ADMIN_* tanpa pernah mengembalikan nilai rahasia
export function inspectSeedAdminEnv(): SeedEnvDiagnostics {
  const rawEmail = process.env.SEED_ADMIN_EMAIL?.trim() ?? ''
  const rawPassword = process.env.SEED_ADMIN_PASSWORD ?? ''
  const configured = Boolean(rawEmail || rawPassword)

  if (!configured) {
    return {
      configured: false,
      valid: false,
      issues: [],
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
  }
}

// Menjalankan seed akun Admin pertama secara idempoten, atau reset eksplisit bila forceReset: true
// Kata sandi diperiksa dengan passwordSchema yang sama dan tidak pernah dicetak di log.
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
    })

    return {
      ok: true,
      created: false,
      resetApplied: true,
      message:
        'Kredensial akun Admin berhasil direset dengan status wajib ganti kata sandi aktif dan seluruh sesi lama dicabut.',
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
  })

  return {
    ok: true,
    created: true,
    resetApplied: forceReset,
    message: 'Akun Admin pertama berhasil dibuat dengan status wajib ganti kata sandi aktif.',
  }
}
