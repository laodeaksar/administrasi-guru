import { randomBytes } from 'node:crypto'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { eq, sql } from 'drizzle-orm'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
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

// Fallback kunci sesi di memori HANYA untuk pengembangan lokal (tidak pernah dipakai di produksi/Vercel)
let ephemeralDevSecret: string | null = null
let warnedLoopbackOnVercel = false

// Error khusus saat BETTER_AUTH_SECRET belum dipasang pada lingkungan produksi/Vercel
export class MissingAuthSecretError extends Error {
  constructor() {
    super(
      '[Kasiaar] BETTER_AUTH_SECRET wajib diatur pada lingkungan produksi/Vercel. Server menolak berjalan dengan kunci sesi sementara.',
    )
    this.name = 'MissingAuthSecretError'
  }
}

export function isProductionRuntime(): boolean {
  return Boolean(
    process.env.NODE_ENV === 'production' ||
      process.env.VERCEL === '1' ||
      process.env.VERCEL_ENV === 'production' ||
      process.env.VERCEL_ENV === 'preview',
  )
}

export function isAuthSecretConfigured(): boolean {
  return Boolean(process.env.BETTER_AUTH_SECRET?.trim())
}

// Memastikan kunci sesi tersedia di produksi; gagal tegas agar sesi tidak diam-diam memakai kunci sementara
export function assertAuthSecretConfiguredInProduction(): void {
  if (isProductionRuntime() && !isAuthSecretConfigured()) {
    throw new MissingAuthSecretError()
  }
}

function resolveAuthSecret(): string {
  const envSecret = process.env.BETTER_AUTH_SECRET?.trim()
  if (envSecret) {
    return envSecret
  }
  assertAuthSecretConfiguredInProduction()
  if (!ephemeralDevSecret) {
    ephemeralDevSecret = randomBytes(32).toString('hex')
    console.warn(
      '[Kasiaar] BETTER_AUTH_SECRET belum diatur di pengembangan lokal. Memakai kunci sementara di memori (khusus lokal).',
    )
  }
  return ephemeralDevSecret
}

const SAFE_HOST_REGEX = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/

function parseValidHttpUrl(raw?: string): string | undefined {
  const trimmed = raw?.trim()
  if (!trimmed) return undefined
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin
    }
  } catch {
    // Abaikan nilai lingkungan yang bukan URL valid (misalnya placeholder)
  }
  return undefined
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const hostname = new URL(origin).hostname.toLowerCase()
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1'
  } catch {
    return false
  }
}

function isVercelRuntime(): boolean {
  return Boolean(
    process.env.VERCEL === '1' ||
      process.env.VERCEL_ENV ||
      process.env.VERCEL_URL ||
      process.env.VERCEL_PROJECT_PRODUCTION_URL,
  )
}

function normalizeHostToHttpsOrigin(rawHost?: string): string | undefined {
  const host = rawHost?.trim()
  if (!host) return undefined
  const candidate =
    host.startsWith('http://') || host.startsWith('https://') ? host : `https://${host}`
  return parseValidHttpUrl(candidate)
}

// Mengumpulkan seluruh domain Vercel (domain produksi, branch, dan deployment)
function resolveVercelOrigins(): string[] {
  const origins = new Set<string>()
  for (const rawHost of [
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_URL,
  ]) {
    const normalized = normalizeHostToHttpsOrigin(rawHost)
    if (normalized) {
      origins.add(normalized)
    }
  }
  return Array.from(origins)
}

export function resolveBaseUrl(): string {
  const authUrl = parseValidHttpUrl(process.env.BETTER_AUTH_URL)
  const appUrl = parseValidHttpUrl(process.env.APP_URL)
  const vercelOrigins = resolveVercelOrigins()
  const onVercel = isVercelRuntime()

  // Di Vercel produksi/preview, abaikan BETTER_AUTH_URL yang masih berupa localhost agar cookie & origin tidak rusak
  if (onVercel && authUrl && isLoopbackOrigin(authUrl)) {
    if (!warnedLoopbackOnVercel) {
      warnedLoopbackOnVercel = true
      console.warn(
        '[Kasiaar] BETTER_AUTH_URL masih menunjuk ke localhost di lingkungan Vercel. Menggunakan domain HTTPS Vercel secara otomatis.',
      )
    }
  } else if (authUrl) {
    return authUrl
  }

  if (appUrl && (!onVercel || !isLoopbackOrigin(appUrl))) {
    return appUrl
  }

  if (vercelOrigins[0]) {
    return vercelOrigins[0]
  }

  return authUrl || appUrl || 'http://localhost:3000'
}

function extractRequestOriginFromHeaders(headers: Headers): string | undefined {
  const rawHost = (headers.get('x-forwarded-host') || headers.get('host') || '')
    .split(',')[0]
    ?.trim()
  if (!rawHost || !SAFE_HOST_REGEX.test(rawHost)) {
    return undefined
  }
  const rawProto = (headers.get('x-forwarded-proto') || (isVercelRuntime() ? 'https' : 'http'))
    .split(',')[0]
    ?.trim()
    .toLowerCase()
  const safeProto = rawProto === 'http' || rawProto === 'https' ? rawProto : 'https'
  return `${safeProto}://${rawHost}`
}

function resolveExtraTrustedOriginsFromEnv(): string[] {
  const raw = process.env.TRUSTED_ORIGINS?.trim()
  if (!raw) return []
  const parsed: string[] = []
  for (const part of raw.split(',')) {
    const normalized = parseValidHttpUrl(part)
    if (normalized) {
      parsed.push(normalized)
    }
  }
  return parsed
}

export function buildTrustedOrigins(request?: Request): string[] {
  const isProd = isProductionRuntime()
  const origins = new Set<string>()

  // Origin localhost/127.0.0.1 hanya dipercaya di pengembangan lokal, bukan produksi
  if (!isProd) {
    origins.add('http://localhost:3000')
    origins.add('http://127.0.0.1:3000')
  }

  for (const candidate of [
    parseValidHttpUrl(process.env.BETTER_AUTH_URL),
    parseValidHttpUrl(process.env.APP_URL),
    ...resolveExtraTrustedOriginsFromEnv(),
    ...resolveVercelOrigins(),
  ]) {
    if (!candidate) continue
    if (isProd && isLoopbackOrigin(candidate)) {
      continue
    }
    origins.add(candidate)
  }

  // Di pengembangan lokal/pratinjau dev, izinkan host proxy dev; di produksi JANGAN pernah percaya header Host/X-Forwarded-Host request
  if (!isProd && request) {
    const requestOrigin = extractRequestOriginFromHeaders(request.headers)
    if (requestOrigin) {
      origins.add(requestOrigin)
    }
  }

  return Array.from(origins)
}

// Memverifikasi header Origin pada rute mutasi berbasis cookie.
// Di produksi: hanya menerima daftar origin eksplisit (BETTER_AUTH_URL/TRUSTED_ORIGINS/domain Vercel),
// serta menolak mutasi berbasis cookie tanpa header Origin kecuali jelas bertanda same-origin.
export function isRequestOriginTrusted(headers: Headers): boolean {
  const isProd = isProductionRuntime()
  const originHeader = headers.get('origin')?.trim()

  if (!originHeader) {
    if (!isProd) {
      return true
    }

    const hasCookie = Boolean(headers.get('cookie')?.trim())
    if (!hasCookie) {
      return true
    }

    // Jika mutasi membawa cookie di produksi tanpa Origin, wajib cocok Referer terpercaya atau Sec-Fetch-Site: same-origin
    const secFetchSite = headers.get('sec-fetch-site')?.trim().toLowerCase()
    if (secFetchSite === 'same-origin') {
      return true
    }

    const refererHeader = headers.get('referer')?.trim()
    if (refererHeader) {
      const parsedReferer = parseValidHttpUrl(refererHeader)
      if (parsedReferer && buildTrustedOrigins().includes(parsedReferer)) {
        return true
      }
    }

    return false
  }

  const parsedOrigin = parseValidHttpUrl(originHeader)
  if (!parsedOrigin) {
    return false
  }

  if (buildTrustedOrigins().includes(parsedOrigin)) {
    return true
  }

  // Hanya di lingkungan pengembangan lokal, cocokkan host reverse proxy dev
  if (!isProd) {
    const requestHostOrigin = extractRequestOriginFromHeaders(headers)
    if (requestHostOrigin) {
      if (parsedOrigin === requestHostOrigin) {
        return true
      }
      try {
        const originHost = new URL(parsedOrigin).host.toLowerCase()
        const targetHost = new URL(requestHostOrigin).host.toLowerCase()
        if (originHost === targetHost) {
          return true
        }
      } catch {
        return false
      }
    }
  }

  return false
}

function createAuthInstance() {
  const baseURL = resolveBaseUrl()
  const isProd = isProductionRuntime()
  const isSecureContext = baseURL.startsWith('https://') || isVercelRuntime()
  // Keputusan Project Owner: produksi dipakai langsung di browser (tanpa iframe), jadi cookie memakai SameSite=Lax.
  // Hanya pada pengembangan HTTPS di dalam iframe pratinjau (non-produksi) dipakai SameSite=None; Partitioned.
  const useIframeDevCookie = !isProd && isSecureContext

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
      cookieCache: {
        enabled: true,
        maxAge: 60, // Cache cookie bertanda tangan singkat 60 detik agar permintaan paralel hemat query DB
      },
    },
    advanced: {
      useSecureCookies: isSecureContext,
      defaultCookieAttributes: {
        httpOnly: true,
        secure: isSecureContext,
        sameSite: useIframeDevCookie ? 'none' : 'lax',
        ...(useIframeDevCookie ? { partitioned: true } : {}),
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

// Cache memori singkat status wali kelas per guru agar beberapa permintaan API paralel tidak mengulang query yang sama
const HOMEROOM_CACHE_TTL_MS = 30_000
const homeroomTeacherCache = new Map<string, { value: boolean; expiresAt: number }>()

// Membersihkan cache status wali kelas saat Admin mengubah data kelas atau tahun ajaran aktif
export function clearHomeroomTeacherCache(userId?: string): void {
  if (userId) {
    homeroomTeacherCache.delete(userId)
    return
  }
  homeroomTeacherCache.clear()
}

// Mengecek apakah seorang guru tercatat sebagai wali kelas dalam 1 query gabungan + cache memori singkat
export async function checkIsHomeroomTeacher(userId: string, role: UserRole): Promise<boolean> {
  if (role !== 'guru') {
    return false
  }

  const now = Date.now()
  const cached = homeroomTeacherCache.get(userId)
  if (cached && cached.expiresAt > now) {
    return cached.value
  }

  const db = getDb()
  const rows = await db
    .select({
      isActiveYear: academicYears.isActive,
      hasAnyActiveYear: sql<boolean>`exists (select 1 from ${academicYears} where ${academicYears.isActive} = true)`,
    })
    .from(classes)
    .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
    .where(eq(classes.homeroomTeacherId, userId))

  const isHomeroom =
    rows.length === 0
      ? false
      : rows[0].hasAnyActiveYear
        ? rows.some((row) => row.isActiveYear)
        : true

  // Batasi ukuran cache agar pemakaian memori tetap ringan
  if (homeroomTeacherCache.size > 500) {
    homeroomTeacherCache.clear()
  }
  homeroomTeacherCache.set(userId, {
    value: isHomeroom,
    expiresAt: now + HOMEROOM_CACHE_TTL_MS,
  })

  return isHomeroom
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

function isValidUserRole(value: unknown): value is UserRole {
  return (
    value === 'admin' ||
    value === 'kepala_sekolah' ||
    value === 'guru' ||
    value === 'siswa'
  )
}

export interface GetServerSessionOptions {
  disableCookieCache?: boolean
}

// Mengambil sesi aktif dari header permintaan (cookie) untuk Router Context SSR maupun middleware Hono
export async function getServerSessionFromHeaders(
  headers: Headers,
  options?: GetServerSessionOptions,
): Promise<AuthSession | null> {
  if (!isDatabaseConfigured()) {
    return null
  }

  try {
    const auth = getAuth()
    const rawSession = await auth.api.getSession({
      headers,
      ...(options?.disableCookieCache ? { query: { disableCookieCache: true } } : {}),
    })
    if (!rawSession?.session || !rawSession?.user) {
      return null
    }

    const sessionUser = rawSession.user as {
      id: string
      name: string
      email: string
      nip?: string | null
      nisn?: string | null
      role?: unknown
      mustChangePassword?: unknown
    }

    let user: AuthUser | null
    if (
      isValidUserRole(sessionUser.role) &&
      typeof sessionUser.mustChangePassword === 'boolean'
    ) {
      // Langsung pakai data pengguna dari sesi Better Auth tanpa mengulang query SELECT users
      const isHomeroomTeacher = await checkIsHomeroomTeacher(sessionUser.id, sessionUser.role)
      user = {
        id: sessionUser.id,
        name: sessionUser.name,
        email: sessionUser.email,
        nip: typeof sessionUser.nip === 'string' && sessionUser.nip.length > 0 ? sessionUser.nip : null,
        nisn:
          typeof sessionUser.nisn === 'string' && sessionUser.nisn.length > 0
            ? sessionUser.nisn
            : null,
        role: sessionUser.role,
        mustChangePassword: sessionUser.mustChangePassword,
        isHomeroomTeacher,
      }
    } else {
      user = await getAuthUserById(rawSession.user.id)
    }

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
    if (error instanceof MissingAuthSecretError) {
      throw error
    }
    console.error(
      '[Kasiaar] Gagal membaca sesi autentikasi:',
      error instanceof Error ? error.message : 'Unknown error',
    )
    return null
  }
}
