import { Hono } from 'hono'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
} from '@/server/middleware/auth'
import { dashboardSearchSchema } from '@/shared/schemas/dashboard'
import { getDashboardData } from './service'

// Modul API Dasbor (/api/dasbor) — menyalurkan data dasbor sesuai peran pengguna terautentikasi
export const dashboardRoutes = new Hono<AuthMiddlewareEnv>()

dashboardRoutes.use('*', requireAuth, requirePasswordReady)

dashboardRoutes.get('/', async (c) => {
  const parsed = dashboardSearchSchema.safeParse(c.req.query())
  const searchState = parsed.success ? parsed.data : dashboardSearchSchema.parse({})
  const { user } = c.get('session')

  const data = await getDashboardData(searchState, user)
  c.header('Cache-Control', 'no-store')
  return c.json(data)
})
