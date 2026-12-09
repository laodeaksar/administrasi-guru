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
  createAttitudeNote,
  deleteAttitudeNote,
  getAttitudeNoteDetail,
  getAttitudeNoteOptions,
  listAttitudeNotes,
  updateAttitudeNote,
} from '@/server/modules/attitude/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import { attitudeNotePayloadSchema, attitudeNoteSearchSchema } from '@/shared/schemas/attitude'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID catatan sikap tidak valid'),
})

export const attitudeRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint catatan sikap memerlukan login dan status kata sandi siap
attitudeRoutes.use('*', requireAuth, requirePasswordReady)

// Hanya Guru (termasuk Wali Kelas) dan Kepala Sekolah yang boleh membaca; Admin & Siswa ditolak (403)
const allowReadAttitude = requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER)
// Hanya Guru (semua guru, termasuk Wali Kelas) yang boleh menambah/mengubah/menghapus catatannya sendiri
const allowWriteAttitude = requireRole(USER_ROLES.TEACHER)

attitudeRoutes.get('/opsi', allowReadAttitude, async (c) => {
  const session = c.get('session')
  const result = await getAttitudeNoteOptions(session.user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

attitudeRoutes.get('/', allowReadAttitude, async (c) => {
  const session = c.get('session')
  const parsed = attitudeNoteSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    category: c.req.query('category'),
    classId: c.req.query('classId'),
    dateFrom: c.req.query('dateFrom'),
    dateTo: c.req.query('dateTo'),
  })

  const result = await listAttitudeNotes(parsed, session.user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

attitudeRoutes.get(
  '/:id',
  allowReadAttitude,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await getAttitudeNoteDetail(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

attitudeRoutes.post(
  '/',
  allowWriteAttitude,
  zValidator('json', attitudeNotePayloadSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await createAttitudeNote(body, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 201)
  },
)

attitudeRoutes.put(
  '/:id',
  allowWriteAttitude,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', attitudeNotePayloadSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await updateAttitudeNote(id, body, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

attitudeRoutes.delete(
  '/:id',
  allowWriteAttitude,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await deleteAttitudeNote(id, session.user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)
