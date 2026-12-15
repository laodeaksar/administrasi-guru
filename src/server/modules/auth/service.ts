import { and, eq, sql } from 'drizzle-orm'
import { getAuth, getAuthUserById, MissingAuthSecretError } from '@/server/auth'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { users } from '@/server/db/schema'
import { inspectSeedAdminEnv } from '@/server/db/seed-service'
import {
  checkLoginRateLimit,
  clearLoginRateLimitOnSuccess,
  extractClientIp,
  formatRetryAfterMessage,
  maskLoginIdentifier,
  recordFailedLoginAttempt,
} from '@/server/modules/auth/rate-limit'
import type { AuthUser } from '@/shared/types/auth'

const INVALID_CREDENTIALS_MESSAGE = 'Email/NISN atau kata sandi salah'

// Format alamat email internal untuk akun siswa yang dibuat Admin (siswa tetap login menggunakan NISN)
export function buildStudentInternalEmail(nisn: string): string {
  return `${nisn.trim()}@siswa.kasiaar.internal`
}

function extractSetCookies(response: Response): string[] {
  if (typeof response.headers.getSetCookie === 'function') {
    return response.headers.getSetCookie()
  }
  const singleCookie = response.headers.get('set-cookie')
  return singleCookie ? [singleCookie] : []
}

async function readSafeErrorCode(response: Response): Promise<string | undefined> {
  try {
    const body = (await response.clone().json()) as { code?: unknown } | null
    if (body && typeof body.code === 'string' && body.code.trim()) {
      return body.code.trim()
    }
  } catch {
    // Abaikan bila body bukan JSON
  }
  return undefined
}

export interface SignInResult {
  ok: true
  user: AuthUser
  cookies: string[]
}

export interface AuthServiceError {
  ok: false
  status: 400 | 401 | 403 | 429 | 500 | 503
  code: string
  message: string
  retryAfterSeconds?: number
}

// Masuk dengan satu kolom pengenal: staf memakai email, siswa memakai NISN (keduanya diautentikasi lewat Better Auth)
export async function signInWithIdentifier(params: {
  identifier: string
  password: string
  headers: Headers
}): Promise<SignInResult | AuthServiceError> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      status: 503,
      code: 'DATABASE_NOT_CONFIGURED',
      message:
        'Koneksi database belum diatur. Silakan lengkapi DATABASE_URL di pengaturan lingkungan.',
    }
  }


  const trimmedIdentifier = params.identifier.trim()
  const clientIp = extractClientIp(params.headers)
  const maskedIdentifier = maskLoginIdentifier(trimmedIdentifier)

  // Periksa pembatasan percobaan masuk (per IP + pengenal) di database sebelum verifikasi kredensial
  const rateLimit = await checkLoginRateLimit({
    ip: clientIp,
    identifier: trimmedIdentifier,
  })
  if (!rateLimit.allowed) {
    console.warn('[Auth] login_rate_limited', {
      ip: clientIp,
      identifier: maskedIdentifier,
      scope: rateLimit.blockedScope ?? 'unknown',
      retryAfterSeconds: rateLimit.retryAfterSeconds,
    })
    return {
      ok: false,
      status: 429,
      code: 'TOO_MANY_LOGIN_ATTEMPTS',
      message: formatRetryAfterMessage(rateLimit.retryAfterSeconds),
      retryAfterSeconds: rateLimit.retryAfterSeconds,
    }
  }

  const db = getDb()
  let resolvedEmail: string | null = null
  let expectedUserId: string | null = null

  if (trimmedIdentifier.includes('@')) {
    // Pengenal berupa alamat email (staf: Admin, Kepala Sekolah, Guru)
    const normalizedEmail = trimmedIdentifier.toLowerCase()
    const emailMatches = await db
      .select({
        id: users.id,
        email: users.email,
      })
      .from(users)
      .where(sql`lower(${users.email}) = ${normalizedEmail}`)
      .limit(1)

    if (emailMatches[0]) {
      // Pastikan email di tabel users ternormalisasi ke huruf kecil agar pencarian Better Auth konsisten
      if (emailMatches[0].email !== normalizedEmail) {
        await db
          .update(users)
          .set({ email: normalizedEmail, updatedAt: new Date() })
          .where(eq(users.id, emailMatches[0].id))
      }
      resolvedEmail = normalizedEmail
      expectedUserId = emailMatches[0].id
    } else {
      // Periksa apakah database belum memiliki satu pun akun Admin (detail seed hanya ke log server, tidak ke publik)
      const adminExists = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, 'admin'))
        .limit(1)

      if (!adminExists[0]) {
        const seedDiag = inspectSeedAdminEnv()
        console.warn('[Auth] Upaya masuk ditolak karena belum ada akun Admin di database.', {
          seedEnvConfigured: seedDiag.configured,
          seedEnvValid: seedDiag.valid,
        })
        return {
          ok: false,
          status: 503,
          code: 'ADMIN_NOT_SEEDED',
          message:
            'Akun Admin awal belum tersedia di sistem. Hubungi pengelola server untuk menyelesaikan pengaturan awal.',
        }
      }

      resolvedEmail = normalizedEmail
    }
  } else {
    // Pengenal berupa NISN (Siswa): cari email internal yang terhubung ke NISN tersebut
    const studentMatches = await db
      .select({
        id: users.id,
        email: users.email,
      })
      .from(users)
      .where(and(eq(users.nisn, trimmedIdentifier), eq(users.role, 'siswa')))
      .limit(1)

    if (!studentMatches[0]) {
      await recordFailedLoginAttempt({
        ip: clientIp,
        identifier: trimmedIdentifier,
      })
      console.info('[Auth] login_failed', {
        ip: clientIp,
        identifier: maskedIdentifier,
        reason: 'INVALID_CREDENTIALS',
      })
      return {
        ok: false,
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: INVALID_CREDENTIALS_MESSAGE,
      }
    }

    resolvedEmail = studentMatches[0].email
    expectedUserId = studentMatches[0].id
  }

  const auth = getAuth()
  let signInResponse: Response
  try {
    signInResponse = await auth.api.signInEmail({
      body: {
        email: resolvedEmail,
        password: params.password,
      },
      headers: params.headers,
      asResponse: true,
    })
  } catch (error) {
    if (error instanceof MissingAuthSecretError) {
      throw error
    }
    console.error('[Auth] Pengecualian saat memproses masuk Better Auth:', {
      errorName: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : 'Unknown error',
    })
    return {
      ok: false,
      status: 500,
      code: 'AUTH_INTERNAL_ERROR',
      message:
        'Terjadi kendala pada layanan autentikasi server. Periksa log server dan koneksi database.',
    }
  }

  if (!signInResponse.ok) {
    const errorCode = await readSafeErrorCode(signInResponse)
    if (signInResponse.status === 403) {
      console.error('[Auth] Permintaan masuk ditolak oleh validasi Origin/CSRF Better Auth:', {
        status: signInResponse.status,
        code: errorCode ?? 'FORBIDDEN',
      })
      return {
        ok: false,
        status: 403,
        code: 'ORIGIN_NOT_ALLOWED',
        message:
          'Permintaan masuk ditolak karena konfigurasi alamat domain (BETTER_AUTH_URL) belum sesuai. Periksa pengaturan domain server.',
      }
    }

    if (signInResponse.status >= 500) {
      console.error('[Auth] Kesalahan internal Better Auth saat masuk:', {
        status: signInResponse.status,
        code: errorCode ?? 'INTERNAL_ERROR',
      })
      return {
        ok: false,
        status: 500,
        code: 'AUTH_INTERNAL_ERROR',
        message:
          'Terjadi kendala pada layanan autentikasi server. Periksa log server dan koneksi database.',
      }
    }

    await recordFailedLoginAttempt({
      ip: clientIp,
      identifier: trimmedIdentifier,
    })

    // Catat kegagalan masuk non-sensitif (tanpa kata sandi) untuk pemantauan keamanan
    console.info('[Auth] login_failed', {
      ip: clientIp,
      identifier: maskedIdentifier,
      status: signInResponse.status,
      code: errorCode ?? 'INVALID_CREDENTIALS',
    })

    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: INVALID_CREDENTIALS_MESSAGE,
    }
  }

  const payload = (await signInResponse.json().catch(() => null)) as {
    user?: { id?: string }
  } | null

  const userId = payload?.user?.id ?? expectedUserId
  if (!userId) {
    await recordFailedLoginAttempt({
      ip: clientIp,
      identifier: trimmedIdentifier,
    })
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: INVALID_CREDENTIALS_MESSAGE,
    }
  }

  const user = await getAuthUserById(userId)
  if (!user) {
    await recordFailedLoginAttempt({
      ip: clientIp,
      identifier: trimmedIdentifier,
    })
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: INVALID_CREDENTIALS_MESSAGE,
    }
  }

  // Hapus hitungan gagal setelah masuk berhasil dan catat log keberhasilan (tanpa kata sandi)
  await clearLoginRateLimitOnSuccess({
    ip: clientIp,
    identifier: trimmedIdentifier,
  })
  console.info('[Auth] login_success', {
    userId: user.id,
    role: user.role,
    ip: clientIp,
    identifier: maskedIdentifier,
  })

  return {
    ok: true,
    user,
    cookies: extractSetCookies(signInResponse),
  }
}

export interface ChangePasswordResult {
  ok: true
  user: AuthUser
  wasForced: boolean
  cookies: string[]
}

// Mengganti kata sandi melalui Better Auth lalu mencabut status wajib_ganti_kata_sandi
export async function changeUserPassword(params: {
  userId: string
  wasForced: boolean
  currentPassword: string
  newPassword: string
  headers: Headers
}): Promise<ChangePasswordResult | AuthServiceError> {
  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      status: 503,
      code: 'DATABASE_NOT_CONFIGURED',
      message: 'Koneksi database belum diatur.',
    }
  }

  const auth = getAuth()
  let changeResponse: Response
  try {
    changeResponse = await auth.api.changePassword({
      body: {
        currentPassword: params.currentPassword,
        newPassword: params.newPassword,
        revokeOtherSessions: true,
      },
      headers: params.headers,
      asResponse: true,
    })
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_CURRENT_PASSWORD',
      message: 'Kata sandi lama tidak sesuai.',
    }
  }

  if (!changeResponse.ok) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_CURRENT_PASSWORD',
      message: 'Kata sandi lama tidak sesuai.',
    }
  }

  const db = getDb()
  await db
    .update(users)
    .set({
      mustChangePassword: false,
      updatedAt: new Date(),
    })
    .where(eq(users.id, params.userId))

  const updatedUser = await getAuthUserById(params.userId)
  if (!updatedUser) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Sesi pengguna tidak ditemukan.',
    }
  }

  // Segarkan signed cookie cache Better Auth agar mustChangePassword: false langsung tercermin di cookie terbaru
  const changeCookies = extractSetCookies(changeResponse)
  let finalCookies = changeCookies
  try {
    const mergedCookiePairs = new Map<string, string>()
    const incomingCookie = params.headers.get('cookie') ?? ''
    for (const part of incomingCookie.split(';')) {
      const idx = part.indexOf('=')
      if (idx > 0) {
        mergedCookiePairs.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim())
      }
    }
    for (const setCookie of changeCookies) {
      const firstSegment = setCookie.split(';')[0] ?? ''
      const idx = firstSegment.indexOf('=')
      if (idx > 0) {
        mergedCookiePairs.set(firstSegment.slice(0, idx).trim(), firstSegment.slice(idx + 1).trim())
      }
    }
    const refreshedHeaders = new Headers(params.headers)
    if (mergedCookiePairs.size > 0) {
      refreshedHeaders.set(
        'cookie',
        Array.from(mergedCookiePairs.entries())
          .map(([k, v]) => `${k}=${v}`)
          .join('; '),
      )
    }
    const sessionRefreshResponse = await auth.api.getSession({
      headers: refreshedHeaders,
      query: { disableCookieCache: true },
      asResponse: true,
    })
    const refreshedCookies = extractSetCookies(sessionRefreshResponse)
    if (refreshedCookies.length > 0) {
      const byName = new Map<string, string>()
      for (const item of [...changeCookies, ...refreshedCookies]) {
        const name = (item.split(';')[0] ?? '').split('=')[0]?.trim()
        if (name) {
          byName.set(name, item)
        }
      }
      finalCookies = Array.from(byName.values())
    }
  } catch {
    // Tetap kembalikan cookie dari changePassword jika penyegaran opsional gagal
  }

  return {
    ok: true,
    user: updatedUser,
    wasForced: params.wasForced,
    cookies: finalCookies,
  }
}

// Mengakhiri sesi login aktif di Better Auth dan menghapus cookie sesi
export async function signOutUser(headers: Headers): Promise<{ cookies: string[] }> {
  if (!isDatabaseConfigured()) {
    return { cookies: [] }
  }

  try {
    const auth = getAuth()
    const signOutResponse = await auth.api.signOut({
      headers,
      asResponse: true,
    })
    return { cookies: extractSetCookies(signOutResponse) }
  } catch {
    return { cookies: [] }
  }
}
