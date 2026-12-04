import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'

export type AppDatabase = PostgresJsDatabase<typeof schema>

let cachedSqlClient: postgres.Sql | null = null
let cachedDb: AppDatabase | null = null

// Memeriksa apakah alamat koneksi PostgreSQL sudah diisi di pengaturan lingkungan
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim())
}

function resolveSslOption(databaseUrl: string): boolean | 'prefer' | 'require' | undefined {
  try {
    const parsed = new URL(databaseUrl)
    if (parsed.searchParams.has('sslmode')) {
      return undefined
    }
    const host = parsed.hostname.toLowerCase()
    if (host === 'localhost' || host === '127.0.0.1') {
      return false
    }
    return 'require'
  } catch {
    return 'prefer'
  }
}

// Mengembalikan instance koneksi Drizzle PostgreSQL secara lazy agar aplikasi tidak crash saat .env belum diisi
export function getDb(): AppDatabase {
  if (cachedDb) {
    return cachedDb
  }

  const databaseUrl = process.env.DATABASE_URL?.trim()
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL belum diatur. Isi alamat koneksi PostgreSQL (Supabase) di pengaturan lingkungan (.env atau Secrets).',
    )
  }

  const ssl = resolveSslOption(databaseUrl)

  // prepare: false dan batas koneksi singkat direkomendasikan untuk Supabase Transaction Pooler (port 6543) di Vercel Serverless
  cachedSqlClient = postgres(databaseUrl, {
    prepare: false,
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
    ...(ssl !== undefined ? { ssl } : {}),
  })

  cachedDb = drizzle(cachedSqlClient, { schema })
  return cachedDb
}

// Menutup koneksi database secara bersih (dipakai oleh skrip seed sekali jalan)
export async function closeDb(): Promise<void> {
  if (cachedSqlClient) {
    await cachedSqlClient.end()
    cachedSqlClient = null
    cachedDb = null
  }
}
