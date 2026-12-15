import { Hono } from 'hono'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  studentAssignmentDraftPayloadSchema,
  studentAssignmentSearchSchema,
  studentAssignmentSubmitPayloadSchema,
} from '@/shared/schemas/assignment'
import {
  getStudentAssignmentWorkspace,
  listStudentAssignments,
  saveStudentAssignmentDraft,
  startStudentAssignment,
  submitStudentAssignment,
} from './student-service'

// Modul API Tugas Online khusus Siswa (/api/tugas-saya/*) — Tahap 4 (Tahap B)
// Seluruh endpoint terkunci ketat khusus peran SISWA, hanya tugas TERBIT di kelas siswa sendiri,
// dan tidak pernah menyertakan kunci jawaban maupun nilai.
export const studentAssignmentRoutes = new Hono<AuthMiddlewareEnv>()

studentAssignmentRoutes.use('*', requireAuth, requirePasswordReady, requireRole(USER_ROLES.STUDENT))
studentAssignmentRoutes.use('*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
})

// GET /api/tugas-saya — Daftar tugas terbit untuk kelas siswa
studentAssignmentRoutes.get('/', async (c) => {
  const searchState = studentAssignmentSearchSchema.parse(c.req.query())
  const { user } = c.get('session')
  const result = await listStudentAssignments(searchState, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// GET /api/tugas-saya/:id — Memuat petunjuk, soal (tanpa kunci), dan draft jawaban siswa
studentAssignmentRoutes.get('/:id', async (c) => {
  const { user } = c.get('session')
  const result = await getStudentAssignmentWorkspace(c.req.param('id'), user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// POST /api/tugas-saya/:id/mulai — Menandai siswa mulai mengerjakan tugas
studentAssignmentRoutes.post('/:id/mulai', async (c) => {
  const { user } = c.get('session')
  const result = await startStudentAssignment(c.req.param('id'), user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// PUT /api/tugas-saya/:id/draft — Simpan draft jawaban siswa (otomatis berkala & manual)
studentAssignmentRoutes.put('/:id/draft', async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = studentAssignmentDraftPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(formatZodValidationResponse(parsed.error.issues), 400)
  }

  const { user } = c.get('session')
  const result = await saveStudentAssignmentDraft(c.req.param('id'), parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// POST /api/tugas-saya/:id/kumpulkan — Kumpulkan jawaban siswa secara final (1 kali, anti ganda)
studentAssignmentRoutes.post('/:id/kumpulkan', async (c) => {
  const body = await c.req.json().catch(() => ({}))
  const parsed = studentAssignmentSubmitPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(formatZodValidationResponse(parsed.error.issues), 400)
  }

  const { user } = c.get('session')
  const result = await submitStudentAssignment(c.req.param('id'), parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})
