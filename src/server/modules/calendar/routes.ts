import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import {
  createCalendarEvent,
  deleteCalendarEvent,
  getAcademicCalendarOverview,
  listAdminCalendarEvents,
  updateCalendarEvent,
} from '@/server/modules/calendar/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  academicCalendarPayloadSchema,
  adminCalendarSearchSchema,
  calendarViewSearchSchema,
} from '@/shared/schemas/calendar'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID agenda kalender tidak valid'),
})

// Route baca-saja Kalender Akademik (/api/kalender-akademik): dapat diakses semua peran yang sudah login
export const calendarRoutes = new Hono<AuthMiddlewareEnv>()

calendarRoutes.use('*', requireAuth, requirePasswordReady)

calendarRoutes.get('/', async (c) => {
  const parsed = calendarViewSearchSchema.parse({
    academicYearId: c.req.query('academicYearId'),
    type: c.req.query('type'),
    month: c.req.query('month'),
  })

  const overview = await getAcademicCalendarOverview(parsed)
  return c.json(overview)
})

// Route kelola Kalender Akademik (/api/pengaturan/kalender-akademik): khusus Admin
export const adminCalendarRoutes = new Hono<AuthMiddlewareEnv>()

adminCalendarRoutes.use('*', requireAuth, requirePasswordReady, requireRole(USER_ROLES.ADMIN))

adminCalendarRoutes.get('/', async (c) => {
  const parsed = adminCalendarSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    academicYearId: c.req.query('academicYearId'),
    type: c.req.query('type'),
  })

  const result = await listAdminCalendarEvents(parsed)
  return c.json(result)
})

adminCalendarRoutes.post(
  '/',
  zValidator('json', academicCalendarPayloadSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await createCalendarEvent(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

adminCalendarRoutes.put(
  '/:id',
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', academicCalendarPayloadSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const result = await updateCalendarEvent(id, body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

adminCalendarRoutes.delete(
  '/:id',
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await deleteCalendarEvent(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)
