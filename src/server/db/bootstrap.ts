import { eq, sql } from 'drizzle-orm'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { users } from '@/server/db/schema'
import { inspectSeedAdminEnv } from '@/server/db/seed-service'

// Error 503 saat database belum terkonfigurasi atau struktur tabel belum dimigrasi lewat workflow db-migrate.yml
export class DatabaseNotReadyError extends Error {
  constructor(
    message = 'Database belum siap atau belum dimigrasi. Jalankan workflow migrasi database (db-migrate.yml) terlebih dahulu.',
  ) {
    super(message)
    this.name = 'DatabaseNotReadyError'
  }
}

// Mendeteksi error PostgreSQL saat tabel/kolom belum dimigrasi (42P01 = undefined_table, 42703 = undefined_column)
export function isDatabaseSchemaMissingError(error: unknown): boolean {
  let current: unknown = error
  for (let depth = 0; depth < 4 && current && typeof current === 'object'; depth += 1) {
    const record = current as { code?: unknown; cause?: unknown }
    if (record.code === '42P01' || record.code === '42703') {
      return true
    }
    current = record.cause
  }
  return false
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
  errorMessage?: string
}

export interface PublicDatabaseHealthStatus {
  ok: boolean
}

// Pemeriksaan kesehatan publik minimal (baca-saja, tidak pernah menjalankan migrasi atau seed)
export async function getPublicDatabaseHealth(): Promise<PublicDatabaseHealthStatus> {
  const isProd =
    process.env.NODE_ENV === 'production' ||
    process.env.VERCEL === '1' ||
    process.env.VERCEL_ENV === 'production' ||
    process.env.VERCEL_ENV === 'preview'

  if (isProd && !process.env.BETTER_AUTH_SECRET?.trim()) {
    console.error(
      '[Kesehatan] BETTER_AUTH_SECRET belum diatur pada lingkungan produksi/Vercel.',
    )
    return { ok: false }
  }

  if (!isDatabaseConfigured()) {
    console.error('[Kesehatan] DATABASE_URL belum diatur.')
    return { ok: false }
  }

  try {
    const db = getDb()
    await db.execute(sql`SELECT 1`)
    // Verifikasi baca-saja bahwa skema inti sudah termigrasi tanpa menjalankan migrasi dari jalur request
    await db.select({ id: users.id }).from(users).limit(1)
    return { ok: true }
  } catch (error) {
    if (isDatabaseSchemaMissingError(error)) {
      console.error(
        '[Kesehatan] Struktur tabel database belum termigrasi. Jalankan workflow db-migrate.yml / npm run db:migrate.',
      )
    } else {
      console.error(
        '[Kesehatan] Gagal memeriksa koneksi database:',
        error instanceof Error ? error.message : 'Unknown error',
      )
    }
    return { ok: false }
  }
}

// Pemeriksaan diagnostik detail khusus Admin yang sudah login (baca-saja, tanpa migrasi/seed)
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
      errorMessage: 'DATABASE_URL belum diatur.',
    }
  }

  let databaseConnected = false
  try {
    const db = getDb()
    await db.execute(sql`SELECT 1`)
    databaseConnected = true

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
    }
  } catch (error) {
    const schemaMissing = isDatabaseSchemaMissingError(error)
    console.error(
      '[Kesehatan Diagnostik] Pemeriksaan database gagal:',
      error instanceof Error ? error.message : 'Unknown error',
    )
    return {
      ok: false,
      databaseConfigured: true,
      databaseConnected,
      tablesReady: false,
      adminSeeded: false,
      authSecretConfigured,
      seedEnvConfigured: seedDiag.configured,
      seedEnvValid: seedDiag.valid,
      ...(seedDiag.issues.length > 0 ? { seedIssues: seedDiag.issues } : {}),
      errorMessage: schemaMissing
        ? 'Struktur tabel database belum termigrasi. Jalankan workflow db-migrate.yml terlebih dahulu.'
        : 'Gagal terhubung ke database. Periksa log server.',
    }
  }
}
