import { existsSync } from 'node:fs'
import path from 'node:path'
import { eq, sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { users } from '@/server/db/schema'
import {
  clearAdminForceResetMarker,
  getAdminForceResetTrigger,
  inspectSeedAdminEnv,
  seedInitialAdmin,
} from '@/server/db/seed-service'

let bootstrapPromise: Promise<void> | null = null
let migrationsCompleted = false
let seedSyncCompleted = false

// Menjalankan migrasi Drizzle sekali per proses dan sinkronisasi/seed/reset Admin secara idempoten
export async function ensureDatabaseBootstrapped(): Promise<void> {
  if (!isDatabaseConfigured()) {
    return
  }

  if (migrationsCompleted && seedSyncCompleted) {
    return
  }

  if (!bootstrapPromise) {
    bootstrapPromise = runBootstrap().finally(() => {
      bootstrapPromise = null
    })
  }

  await bootstrapPromise
}

async function runBootstrap(): Promise<void> {
  const db = getDb()

  if (!migrationsCompleted) {
    const migrationsFolder = path.resolve(process.cwd(), 'drizzle')
    // Jalankan migrasi Drizzle yang belum diterapkan bila folder migrasi tersedia di runtime
    if (existsSync(migrationsFolder)) {
      await migrate(db, { migrationsFolder })
      console.info('[Kasiaar] Pemeriksaan dan migrasi database selesai.')
    }
    migrationsCompleted = true
  }

  const resetTrigger = getAdminForceResetTrigger()
  if (resetTrigger) {
    const result = await seedInitialAdmin({ forceReset: true, resetTrigger })
    if (result.ok) {
      console.info(`[Seed] ${result.message}`)
      if (result.resetApplied) {
        console.warn(
          '[Seed] PERINGATAN: SEED_ADMIN_FORCE_RESET sedang aktif. Hapus variabel ini dari pengaturan deployment setelah Admin berhasil masuk.',
        )
      }
      seedSyncCompleted = true
    } else {
      console.error(`[Seed] ${result.message}`)
      if (result.issues) {
        for (const issue of result.issues) {
          console.error(`  - ${issue}`)
        }
      }
    }
    return
  }

  // Bersihkan penanda reset sekali jalan bila SEED_ADMIN_FORCE_RESET sudah dicabut
  await clearAdminForceResetMarker().catch(() => {
    // Abaikan bila tabel belum siap atau penanda tidak ada
  })

  // Jalankan seed akun Admin pertama jika belum ada akun admin dan variabel lingkungan sudah terisi
  const existingAdmin = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'admin'))
    .limit(1)

  if (existingAdmin[0]) {
    seedSyncCompleted = true
    return
  }

  if (process.env.SEED_ADMIN_EMAIL?.trim() || process.env.SEED_ADMIN_PASSWORD) {
    const result = await seedInitialAdmin()
    if (result.ok) {
      console.info(`[Seed] ${result.message}`)
      seedSyncCompleted = true
    } else {
      // Jangan kunci seedSyncCompleted agar perbaikan env atau diagnosa tetap terdeteksi
      console.error(`[Seed] ${result.message}`)
      if (result.issues) {
        for (const issue of result.issues) {
          console.error(`  - ${issue}`)
        }
      }
    }
  }
}

export interface DatabaseHealthStatus {
  ok: boolean
  databaseConfigured: boolean
  databaseConnected: boolean
  tablesReady: boolean
  adminSeeded: boolean
  authSecretConfigured: boolean
  seedEnvConfigured: boolean
  seedEnvValid: boolean
  seedIssues?: string[]
  adminResetFlagActive: boolean
  errorMessage?: string
}

// Mengecek kesiapan database & seed Admin tanpa membocorkan informasi sensitif
export async function getDatabaseHealth(): Promise<DatabaseHealthStatus> {
  const configured = isDatabaseConfigured()
  const authSecretConfigured = Boolean(process.env.BETTER_AUTH_SECRET?.trim())
  const seedDiag = inspectSeedAdminEnv()

  if (!configured) {
    return {
      ok: false,
      databaseConfigured: false,
      databaseConnected: false,
      tablesReady: false,
      adminSeeded: false,
      authSecretConfigured,
      seedEnvConfigured: seedDiag.configured,
      seedEnvValid: seedDiag.valid,
      ...(seedDiag.issues.length > 0 ? { seedIssues: seedDiag.issues } : {}),
      adminResetFlagActive: seedDiag.adminResetFlagActive,
      errorMessage: 'DATABASE_URL belum diatur.',
    }
  }

  try {
    await ensureDatabaseBootstrapped()
    const db = getDb()
    await db.execute(sql`SELECT 1`)
    const adminRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1)

    return {
      ok: true,
      databaseConfigured: true,
      databaseConnected: true,
      tablesReady: true,
      adminSeeded: adminRows.length > 0,
      authSecretConfigured,
      seedEnvConfigured: seedDiag.configured,
      seedEnvValid: seedDiag.valid,
      ...(seedDiag.issues.length > 0 ? { seedIssues: seedDiag.issues } : {}),
      adminResetFlagActive: seedDiag.adminResetFlagActive,
    }
  } catch (error) {
    return {
      ok: false,
      databaseConfigured: true,
      databaseConnected: false,
      tablesReady: false,
      adminSeeded: false,
      authSecretConfigured,
      seedEnvConfigured: seedDiag.configured,
      seedEnvValid: seedDiag.valid,
      ...(seedDiag.issues.length > 0 ? { seedIssues: seedDiag.issues } : {}),
      adminResetFlagActive: seedDiag.adminResetFlagActive,
      errorMessage: error instanceof Error ? error.message : 'Gagal terhubung ke database.',
    }
  }
}
