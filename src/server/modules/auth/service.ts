import { and, eq } from 'drizzle-orm'
import { getAuth, getAuthUserById } from '@/server/auth'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { users } from '@/server/db/schema'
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

export interface SignInResult {
  ok: true
  user: AuthUser
  cookies: string[]
}

export interface AuthServiceError {
  ok: false
  status: 400 | 401 | 503
  code: string
  message: string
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
      message: 'Koneksi database belum diatur. Silakan lengkapi DATABASE_URL di pengaturan lingkungan.',
    }
  }

  await ensureDatabaseBootstrapped()

  const trimmedIdentifier = params.identifier.trim()
  const db = getDb()
  let resolvedEmail: string | null = null
  let expectedUserId: string | null = null

  if (trimmedIdentifier.includes('@')) {
    // Pengenal berupa alamat email (staf: Admin, Kepala Sekolah, Guru)
    resolvedEmail = trimmedIdentifier.toLowerCase()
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
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: INVALID_CREDENTIALS_MESSAGE,
    }
  }

  if (!signInResponse.ok) {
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
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: INVALID_CREDENTIALS_MESSAGE,
    }
  }

  const user = await getAuthUserById(userId)
  if (!user) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: INVALID_CREDENTIALS_MESSAGE,
    }
  }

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

  return {
    ok: true,
    user: updatedUser,
    wasForced: params.wasForced,
    cookies: extractSetCookies(changeResponse),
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
