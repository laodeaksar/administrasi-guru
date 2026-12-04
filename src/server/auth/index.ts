import { randomBytes } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { and, eq } from 'drizzle-orm'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import {
  academicYears,
  accounts,
  classes,
  sessions,
  users,
  verifications,
} from '@/server/db/schema'
import type { UserRole } from '@/shared/constants/roles'
import { PASSWORD_MIN_LENGTH } from '@/shared/schemas/password'
import type { AuthSession, AuthUser } from '@/shared/types/auth'

// Fallback kunci sesi di memori jika BETTER_AUTH_SECRET belum disetel (hanya agar server bisa menyala di pengembangan)
let ephemeralDevSecret: string | null = null

function resolveAuthSecret(): string {
  const envSecret = process.env.BETTER_AUTH_SECRET?.trim()
  if (envSecret) {
    return envSecret
  }
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = randomBytes(32).toString('hex')
    console.warn(
      '[Kasiaar] BETTER_AUTH_SECRET belum diatur di lingkungan. Memakai kunci sementara di memori.',
    )
  }
  return ephemeralDevSecret
}

function resolveBaseUrl(): string {
  return (
    process.env.BETTER_AUTH_URL?.trim() ||
    process.env.APP_URL?.trim() ||
    'http://localhost:3000'
  )
}

function buildTrustedOrigins(request?: Request): string[] {
  const origins = new Set<string>(['http://localhost:3000', 'http://127.0.0.1:3000'])

  for (const rawUrl of [process.env.BETTER_AUTH_URL, process.env.APP_URL]) {
    if (!rawUrl?.trim()) continue
    try {
      origins.add(new URL(rawUrl.trim()).origin)
    } catch {
      // Abaikan URL lingkungan yang tidak valid
    }
  }

  // Izinkan origin yang cocok persis dengan host permintaan saat berjalan di balik reverse proxy (Vercel / Cloud Run)
  if (request) {
    const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host')
    const forwardedProto = request.headers.get('x-forwarded-proto') || 'https'
    if (forwardedHost) {
      origins.add(`${forwardedProto}://${forwardedHost}`)
    }
  }

  return Array.from(origins)
}

function createAuthInstance() {
  const baseURL = resolveBaseUrl()
  const isSecureContext = baseURL.startsWith('https://')

  return betterAuth({
    secret: resolveAuthSecret(),
    baseURL,
    basePath: '/api/auth',
    trustedOrigins: (request) => buildTrustedOrigins(request),
    database: drizzleAdapter(getDb(), {
      provider: 'pg',
      usePlural: true,
      schema: {
        users,
        sessions,
        accounts,
        verifications,
      },
    }),
    // Login memakai email/kata sandi (siswa memakai NISN yang dipetakan di service autentikasi).
    // Pendaftaran mandiri dimatikan sepenuhnya karena akun hanya dibuat oleh Admin.
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      autoSignIn: false,
    },
    user: {
      additionalFields: {
        nip: {
          type: 'string',
          required: false,
          input: false,
        },
        nisn: {
          type: 'string',
          required: false,
          input: false,
        },
        role: {
          type: 'string',
          required: true,
          defaultValue: 'guru',
          input: false,
        },
        mustChangePassword: {
          type: 'boolean',
          required: true,
          defaultValue: true,
          input: false,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 hari
      updateAge: 60 * 60 * 24, // Perpanjang tiap 24 jam aktif
    },
    advanced: {
      useSecureCookies: isSecureContext,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: isSecureContext,
        sameSite: isSecureContext ? 'none' : 'lax',
        partitioned: isSecureContext,
      },
    },
  })
}

export type BetterAuthInstance = ReturnType<typeof createAuthInstance>

let cachedAuth: BetterAuthInstance | null = null

// Mengembalikan instance Better Auth secara lazy agar boot aplikasi tidak gagal saat DATABASE_URL belum diisi
export function getAuth(): BetterAuthInstance {
  if (!cachedAuth) {
    cachedAuth = createAuthInstance()
  }
  return cachedAuth
}

// Mengecek apakah seorang guru tercatat sebagai wali kelas (Wali Kelas bukan peran akun, melainkan kolom wali_kelas_id di tabel kelas)
export async function checkIsHomeroomTeacher(userId: string, role: UserRole): Promise<boolean> {
  if (role !== 'guru') {
    return false
  }

  const db = getDb()
  const activeYear = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1)

  const whereClause = activeYear[0]
    ? and(eq(classes.homeroomTeacherId, userId), eq(classes.academicYearId, activeYear[0].id))
    : eq(classes.homeroomTeacherId, userId)

  const homeroomMatch = await db
    .select({ id: classes.id })
    .from(classes)
    .where(whereClause)
    .limit(1)

  return homeroomMatch.length > 0
}

// Membaca profil AuthUser lengkap dari tabel users berdasarkan ID
export async function getAuthUserById(userId: string): Promise<AuthUser | null> {
  const db = getDb()
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      nip: users.nip,
      nisn: users.nisn,
      role: users.role,
      mustChangePassword: users.mustChangePassword,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return null
  }

  const isHomeroomTeacher = await checkIsHomeroomTeacher(row.id, row.role)
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    nip: row.nip ?? null,
    nisn: row.nisn ?? null,
    role: row.role,
    mustChangePassword: row.mustChangePassword,
    isHomeroomTeacher,
  }
}

// Mengambil sesi aktif dari header permintaan (cookie) untuk Router Context SSR maupun middleware Hono
export async function getServerSessionFromHeaders(headers: Headers): Promise<AuthSession | null> {
  if (!isDatabaseConfigured()) {
    return null
  }

  try {
    await ensureDatabaseBootstrapped()
    const auth = getAuth()
    const rawSession = await auth.api.getSession({ headers })
    if (!rawSession?.session || !rawSession?.user) {
      return null
    }

    const user = await getAuthUserById(rawSession.user.id)
    if (!user) {
      return null
    }

    return {
      sessionId: rawSession.session.id,
      expiresAt:
        rawSession.session.expiresAt instanceof Date
          ? rawSession.session.expiresAt.toISOString()
          : String(rawSession.session.expiresAt),
      user,
    }
  } catch (error) {
    console.error('[Kasiaar] Gagal membaca sesi autentikasi:', error instanceof Error ? error.message : 'Unknown error')
    return null
  }
}
