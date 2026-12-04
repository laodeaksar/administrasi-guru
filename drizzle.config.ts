import { defineConfig } from 'drizzle-kit'

// Menambahkan sslmode=require secara otomatis untuk database jarak jauh (seperti Supabase) bila belum ada di URL
function resolveDatabaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim() ?? ''
  if (!trimmed) {
    return ''
  }

  try {
    const parsed = new URL(trimmed)
    const host = parsed.hostname.toLowerCase()
    if (host !== 'localhost' && host !== '127.0.0.1' && !parsed.searchParams.has('sslmode')) {
      parsed.searchParams.set('sslmode', 'require')
    }
    return parsed.toString()
  } catch {
    return trimmed
  }
}

// Konfigurasi Drizzle Kit untuk membuat dan menjalankan migrasi PostgreSQL
export default defineConfig({
  schema: './src/server/db/schema/index.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: resolveDatabaseUrl(process.env.DATABASE_URL),
  },
  strict: true,
  verbose: true,
})
