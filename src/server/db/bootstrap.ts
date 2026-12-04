import { existsSync } from 'node:fs'
import path from 'node:path'
import { eq, sql } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { users } from '@/server/db/schema'
import { seedInitialAdmin } from '@/server/db/seed-service'

let bootstrapPromise: Promise<void> | null = null
let bootstrapCompleted = false

// Menjalankan migrasi Drizzle dan seed Admin pertama sekali saja per proses server (idempoten)
export async function ensureDatabaseBootstrapped(): Promise<void> {
  if (!isDatabaseConfigured()) {
    return
  }

  if (bootstrapCompleted) {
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
  const migrationsFolder = path.resolve(process.cwd(), 'drizzle')

  // Jalankan migrasi Drizzle yang belum diterapkan ke database pengembangan
  if (existsSync(migrationsFolder)) {
    await migrate(db, { migrationsFolder })
    console.info('[Kasiaar] Pemeriksaan dan migrasi database selesai.')
  }

  // Jalankan seed akun Admin pertama jika belum ada akun admin dan variabel lingkungan sudah terisi
  const existingAdmin = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.role, 'admin'))
    .limit(1)

  if (!existingAdmin[0] && process.env.SEED_ADMIN_EMAIL?.trim() && process.env.SEED_ADMIN_PASSWORD) {
    const result = await seedInitialAdmin()
    if (result.ok) {
      console.info(`[Seed] ${result.message}`)
    } else {
      console.error(`[Seed] ${result.message}`)
      if (result.issues) {
        for (const issue of result.issues) {
          console.error(`  - ${issue}`)
        }
      }
    }
  }

  bootstrapCompleted = true
}

export interface DatabaseHealthStatus {
  ok: boolean
  databaseConfigured: boolean
  databaseConnected: boolean
  tablesReady: boolean
  adminSeeded: boolean
  errorMessage?: string
}

// Mengecek kesiapan database tanpa membocorkan informasi sensitif
export async function getDatabaseHealth(): Promise<DatabaseHealthStatus> {
  const configured = isDatabaseConfigured()
  if (!configured) {
    return {
      ok: false,
      databaseConfigured: false,
      databaseConnected: false,
      tablesReady: false,
      adminSeeded: false,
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
    }
  } catch (error) {
    return {
      ok: false,
      databaseConfigured: true,
      databaseConnected: false,
      tablesReady: false,
      adminSeeded: false,
      errorMessage: error instanceof Error ? error.message : 'Gagal terhubung ke database.',
    }
  }
}
