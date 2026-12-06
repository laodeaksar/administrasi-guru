import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { getServerSessionFromHeaders, isRequestOriginTrusted } from '@/server/auth'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { changeUserPassword, signInWithIdentifier, signOutUser } from '@/server/modules/auth/service'
import { USER_ROLES } from '@/shared/constants/roles'
import { changePasswordSchema, loginSchema } from '@/shared/schemas/auth'

// Mengubah error validasi Zod menjadi format respons JSON seragam untuk form di layar
function formatZodValidationResponse(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
) {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of issues) {
    const fieldName = issue.path.map(String).join('.') || '_form'
    if (!fieldErrors[fieldName]) {
      fieldErrors[fieldName] = []
    }
    fieldErrors[fieldName].push(issue.message)
  }

  return {
    code: 'VALIDATION_ERROR',
    message: issues[0]?.message ?? 'Data yang dikirim tidak valid.',
    fieldErrors,
  }
}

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

// Membaca sesi aktif saat ini (mengembalikan session: null jika belum login)
authRoutes.get('/sesi', async (c) => {
  const session = await getServerSessionFromHeaders(c.req.raw.headers)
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
      mustChangePassword: result.user.mustChangePassword,
    })
  },
)

// Mengganti kata sandi sendiri (wajib login; aturan kata sandi diperiksa ulang di server dengan Zod)
authRoutes.post(
  '/ganti-kata-sandi',
  requireAuth,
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
  requireAuth,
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
