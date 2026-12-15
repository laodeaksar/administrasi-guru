import { createMiddleware } from 'hono/factory'
import { type GetServerSessionOptions, getServerSessionFromHeaders } from '@/server/auth'
import type { UserRole } from '@/shared/constants/roles'
import type { AuthSession } from '@/shared/types/auth'

export interface AuthMiddlewareEnv {
  Variables: {
    session: AuthSession
  }
}

type SessionResolver = (
  headers: Headers,
  options?: GetServerSessionOptions,
) => Promise<AuthSession | null>

let activeSessionResolver: SessionResolver = getServerSessionFromHeaders

// Khusus pengujian otomatis (NODE_ENV === 'test'): tidak pernah aktif di produksi maupun pengembangan
export function setSessionResolverForTests(resolver: SessionResolver | null): void {
  if (process.env.NODE_ENV !== 'test' || process.env.VERCEL === '1') {
    throw new Error('setSessionResolverForTests hanya boleh dipanggil saat NODE_ENV=test.')
  }
  activeSessionResolver = resolver ?? getServerSessionFromHeaders
}

// Middleware wajib login: memastikan setiap endpoint terlindungi memeriksa sesi valid di server
export const requireAuth = createMiddleware<AuthMiddlewareEnv>(async (c, next) => {
  const session = await activeSessionResolver(c.req.raw.headers)
  if (!session) {
    return c.json(
      {
        code: 'UNAUTHORIZED',
        message: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
      },
      401,
    )
  }

  c.set('session', session)
  await next()
})

// Middleware wajib login segar (melewati cookieCache) untuk aksi sensitif seperti ganti kata sandi dan verifikasi peran
export const requireAuthFresh = createMiddleware<AuthMiddlewareEnv>(async (c, next) => {
  const session = await activeSessionResolver(c.req.raw.headers, {
    disableCookieCache: true,
  })
  if (!session) {
    return c.json(
      {
        code: 'UNAUTHORIZED',
        message: 'Sesi Anda telah berakhir. Silakan masuk kembali.',
      },
      401,
    )
  }

  c.set('session', session)
  await next()
})

// Middleware pengaman wajib ganti kata sandi: memblokir akses API fitur lain selama status wajib ganti masih aktif
export const requirePasswordReady = createMiddleware<AuthMiddlewareEnv>(async (c, next) => {
  const session = c.get('session')
  if (session.user.mustChangePassword) {
    return c.json(
      {
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'Anda wajib mengganti kata sandi terlebih dahulu sebelum melanjutkan.',
      },
      403,
    )
  }

  await next()
})

// Middleware wajib peran: memeriksa hak akses peran langsung di server (menyembunyikan menu di layar tidak cukup)
export function requireRole(...allowedRoles: UserRole[]) {
  return createMiddleware<AuthMiddlewareEnv>(async (c, next) => {
    const session = c.get('session')
    if (!allowedRoles.includes(session.user.role)) {
      return c.json(
        {
          code: 'FORBIDDEN',
          message: 'Anda tidak memiliki hak akses untuk fitur ini.',
        },
        403,
      )
    }

    await next()
  })
}
