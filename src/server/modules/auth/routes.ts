import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { getServerSessionFromHeaders, isRequestOriginTrusted } from '@/server/auth'
import {
  type AuthMiddlewareEnv,
  requireAuthFresh,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { changeUserPassword, signInWithIdentifier, signOutUser } from '@/server/modules/auth/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import { changePasswordSchema, loginSchema } from '@/shared/schemas/auth'

export const authRoutes = new Hono<AuthMiddlewareEnv>()

// Validasi Origin pada seluruh rute mutasi autentikasi berbasis cookie terhadap Host / X-Forwarded-Host dan trustedOrigins
authRoutes.use('*', async (c, next) => {
  const method = c.req.method.toUpperCase()
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    if (!isRequestOriginTrusted(c.req.raw.headers)) {
      console.warn('[Auth] Permintaan mutasi autentikasi ditolak karena Origin tidak cocok.')
      return c.json(
        {
          code: 'ORIGIN_NOT_ALLOWED',
          message:
            'Permintaan ditolak karena asal domain tidak dikenali. Periksa konfigurasi BETTER_AUTH_URL server.',
        },
        403,
      )
    }
  }
  await next()
})

// Membaca sesi aktif saat ini secara segar dari database (mengembalikan session: null jika belum login)
authRoutes.get('/sesi', async (c) => {
  c.header('Cache-Control', 'no-store')
  const session = await getServerSessionFromHeaders(c.req.raw.headers, {
    disableCookieCache: true,
  })
  return c.json({ session })
})

// Masuk memakai satu kolom "Email atau NISN" dan kata sandi (tanpa memeriksa kekuatan kata sandi saat login)
authRoutes.post(
  '/masuk',
  zValidator('json', loginSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await signInWithIdentifier({
      identifier: body.identifier,
      password: body.password,
      headers: c.req.raw.headers,
    })

    if (!result.ok) {
      if (result.retryAfterSeconds && result.retryAfterSeconds > 0) {
        c.header('Retry-After', String(result.retryAfterSeconds))
      }
      return c.json(
        {
          code: result.code,
          message: result.message,
          ...(result.retryAfterSeconds ? { retryAfterSeconds: result.retryAfterSeconds } : {}),
        },
        result.status,
      )
    }

    for (const cookie of result.cookies) {
      c.header('Set-Cookie', cookie, { append: true })
    }

    return c.json({
      user: result.user,
      mustChangePassword: result.user.mustChangePassword,
    })
  },
)

// Mengganti kata sandi sendiri (wajib login; aturan kata sandi diperiksa ulang di server dengan Zod)
authRoutes.post(
  '/ganti-kata-sandi',
  requireAuthFresh,
  zValidator('json', changePasswordSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const session = c.get('session')
    const body = c.req.valid('json')

    const result = await changeUserPassword({
      userId: session.user.id,
      wasForced: session.user.mustChangePassword,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      headers: c.req.raw.headers,
    })

    if (!result.ok) {
      return c.json(
        {
          code: result.code,
          message: result.message,
        },
        result.status,
      )
    }

    for (const cookie of result.cookies) {
      c.header('Set-Cookie', cookie, { append: true })
    }

    return c.json({
      user: result.user,
      wasForced: result.wasForced,
      message: 'Kata sandi berhasil diperbarui.',
    })
  },
)

// Keluar dari sesi aktif
authRoutes.post('/keluar', async (c) => {
  const { cookies } = await signOutUser(c.req.raw.headers)
  for (const cookie of cookies) {
    c.header('Set-Cookie', cookie, { append: true })
  }
  return c.json({ ok: true, message: 'Anda telah keluar dari aplikasi.' })
})

// Endpoint verifikasi hak akses di server (khusus peran Admin dan sudah mengganti kata sandi wajib)
authRoutes.get(
  '/cek-peran-admin',
  requireAuthFresh,
  requirePasswordReady,
  requireRole(USER_ROLES.ADMIN),
  (c) => {
    const session = c.get('session')
    return c.json({
      ok: true,
      role: session.user.role,
      message: 'Akses khusus Admin berhasil diverifikasi di server.',
    })
  },
)
