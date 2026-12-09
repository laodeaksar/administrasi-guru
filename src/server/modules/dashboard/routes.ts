import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import { dashboardSearchSchema, updateMaterialTargetsSchema } from '@/shared/schemas/dashboard'
import { getDashboardData, updateTeacherMaterialTargets } from './service'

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

// Menyimpan target jumlah pertemuan per semester (khusus Guru untuk penugasannya sendiri)
dashboardRoutes.put(
  '/target-pertemuan',
  requireRole(USER_ROLES.TEACHER),
  zValidator('json', updateMaterialTargetsSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const { user } = c.get('session')
    const result = await updateTeacherMaterialTargets(body, user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)
