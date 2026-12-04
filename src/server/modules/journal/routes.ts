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
  deleteTeachingJournal,
  getJournalOptions,
  getTeachingJournalDetail,
  listTeachingJournals,
  prepareJournalForm,
  saveJournalWithAttendance,
} from '@/server/modules/journal/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import { journalSearchSchema, saveJournalWithAttendanceSchema } from '@/shared/schemas/journal'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID jurnal tidak valid'),
})

const prepareQuerySchema = z.object({
  subjectAssignmentId: z.string().uuid('Penugasan mengajar tidak valid'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib berformat YYYY-MM-DD'),
})

export const journalRoutes = new Hono<AuthMiddlewareEnv>()

// Seluruh endpoint jurnal mengajar memerlukan login dan kata sandi siap
journalRoutes.use('*', requireAuth, requirePasswordReady)

// Guru mengelola penugasan miliknya; Admin & Kepala Sekolah hanya membaca
const allowReadJournal = requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER)
const allowWriteJournal = requireRole(USER_ROLES.TEACHER)

journalRoutes.get('/opsi', allowReadJournal, async (c) => {
  const session = c.get('session')
  const data = await getJournalOptions(session.user)
  return c.json(data)
})

// Menyiapkan data awal form jurnal & daftar presensi siswa (otomatis mendeteksi apakah tanggal itu sudah ada)
journalRoutes.get(
  '/persiapan',
  allowWriteJournal,
  zValidator('query', prepareQuerySchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const query = c.req.valid('query')
    const session = c.get('session')
    const result = await prepareJournalForm({
      subjectAssignmentId: query.subjectAssignmentId,
      date: query.date,
      user: session.user,
    })

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json(result.data)
  },
)

journalRoutes.get('/', allowReadJournal, async (c) => {
  const session = c.get('session')
  const parsed = journalSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    subjectAssignmentId: c.req.query('subjectAssignmentId'),
    classId: c.req.query('classId'),
    teacherId: c.req.query('teacherId'),
    dateFrom: c.req.query('dateFrom'),
    dateTo: c.req.query('dateTo'),
  })

  const data = await listTeachingJournals(parsed, session.user)
  return c.json(data)
})

// Simpan atomik jurnal + seluruh presensi siswa (khusus Guru pemilik penugasan)
journalRoutes.post(
  '/simpan',
  allowWriteJournal,
  zValidator('json', saveJournalWithAttendanceSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await saveJournalWithAttendance(body, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json(result.data, result.data.mode === 'created' ? 201 : 200)
  },
)

journalRoutes.get(
  '/:id',
  allowReadJournal,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await getTeachingJournalDetail(id, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json(result.data)
  },
)

journalRoutes.delete(
  '/:id',
  allowWriteJournal,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await deleteTeachingJournal(id, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json(result.data)
  },
)
