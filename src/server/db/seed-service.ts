import { randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { accounts, schoolSettings, users } from '@/server/db/schema'
import { passwordSchema } from '@/shared/schemas/password'

// Skema validasi variabel lingkungan untuk pembuatan akun Admin pertama
const seedEnvSchema = z.object({
  name: z.string().trim().min(2, 'SEED_ADMIN_NAME minimal 2 karakter'),
  email: z.string().trim().email('SEED_ADMIN_EMAIL harus berupa alamat email yang valid'),
  password: passwordSchema,
})

export interface SeedResult {
  ok: boolean
  created: boolean
  message: string
  issues?: string[]
}

// Menjalankan seed akun Admin pertama secara idempoten (aman dipanggil ulang tanpa menimpa akun yang sudah ada)
// Kata sandi diperiksa dengan passwordSchema yang sama dan tidak pernah dicetak di log.
export async function seedInitialAdmin(): Promise<SeedResult> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      created: false,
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

  const existingUser = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.email, email))
    .limit(1)

  if (existingUser[0]) {
    return {
      ok: true,
      created: false,
      message: 'Akun Admin awal sudah tersedia di database. Tidak ada data yang ditimpa.',
    }
  }

  const userId = randomUUID()
  const accountId = randomUUID()
  const hashedPassword = await hashPassword(password)
  const now = new Date()

  await db.transaction(async (tx) => {
    await tx.insert(users).values({
      id: userId,
      name,
      email,
      emailVerified: true,
      role: 'admin',
      // Usulan: akun Admin dari seed wajib mengganti kata sandi saat login pertama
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
    message: 'Akun Admin pertama berhasil dibuat dengan status wajib ganti kata sandi aktif.',
  }
}
