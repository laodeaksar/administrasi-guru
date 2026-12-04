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
  createTeachingSchedule,
  deleteTeachingSchedule,
  getScheduleOptions,
  listTeachingSchedules,
  updateTeachingSchedule,
} from '@/server/modules/schedule/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import { teachingScheduleSchema, teachingScheduleSearchSchema } from '@/shared/schemas/schedule'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID jadwal tidak valid'),
})

export const scheduleRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint jadwal mengajar wajib login dan kata sandi sudah diperbarui
scheduleRoutes.use('*', requireAuth, requirePasswordReady)

// Admin, Kepala Sekolah, dan Guru boleh melihat jadwal (Guru hanya melihat miliknya di service)
const allowReadSchedule = requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER)
// Sesuai keputusan Project Owner (Opsi 1): hanya Admin yang boleh menambah, mengubah, dan menghapus jadwal
const allowWriteSchedule = requireRole(USER_ROLES.ADMIN)

scheduleRoutes.get('/opsi', allowReadSchedule, async (c) => {
  const session = c.get('session')
  const data = await getScheduleOptions(session.user)
  return c.json(data)
})

scheduleRoutes.get('/', allowReadSchedule, async (c) => {
  const session = c.get('session')
  const parsed = teachingScheduleSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    day: c.req.query('day'),
    classId: c.req.query('classId'),
    teacherId: c.req.query('teacherId'),
  })

  const data = await listTeachingSchedules(parsed, session.user)
  return c.json(data)
})

scheduleRoutes.post(
  '/',
  allowWriteSchedule,
  zValidator('json', teachingScheduleSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const result = await createTeachingSchedule(body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

scheduleRoutes.put(
  '/:id',
  allowWriteSchedule,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', teachingScheduleSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const result = await updateTeachingSchedule(id, body)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

scheduleRoutes.delete(
  '/:id',
  allowWriteSchedule,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const result = await deleteTeachingSchedule(id)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)
