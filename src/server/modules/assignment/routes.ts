import { Hono } from 'hono'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { recordAuditLog } from '@/server/modules/audit-log/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { AUDIT_ACTIONS } from '@/shared/constants/audit-log'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  assignmentSubmissionsSearchSchema,
  gradeAttemptPayloadSchema,
  onlineAssignmentPayloadSchema,
  onlineAssignmentSearchSchema,
  syncAssessmentScoresPayloadSchema,
} from '@/shared/schemas/assignment'
import {
  getAssignmentSubmissions,
  getAttemptDetailForGrading,
  publishAssignmentResults,
  saveAttemptGrades,
  syncTaskScoresToAssessment,
  unpublishAssignmentResults,
} from './grading-service'
import {
  createOnlineAssignment,
  deleteOnlineAssignment,
  getOnlineAssignmentDetail,
  getOnlineAssignmentOptions,
  listBankQuestionsForAssignment,
  listOnlineAssignments,
  publishOnlineAssignment,
  unpublishOnlineAssignment,
  updateOnlineAssignment,
} from './service'

// Modul API Tugas Online (/api/tugas/*) — Tahap 4 (Tahap A & C)
// Pembatasan hak akses wajib di server:
// - Guru pengampu: kelola penuh tugas, penilaian, kirim ke nilai, dan terbitkan hasil untuk penugasan miliknya
// - Wali Kelas: baca-saja untuk tugas & hasil lintas mapel di kelas perwaliannya
// - Kepala Sekolah & Admin: baca-saja untuk pemantauan
// - Siswa: ditolak 403 (menggunakan /api/tugas-saya)
export const assignmentRoutes = new Hono<AuthMiddlewareEnv>()

assignmentRoutes.use('*', requireAuth, requirePasswordReady)
assignmentRoutes.use('*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
})

// GET /api/tugas/opsi — Penugasan mengajar, kelas, guru, dan asesmen opsional
assignmentRoutes.get(
  '/opsi',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const { user } = c.get('session')
    const result = await getOnlineAssignmentOptions(user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// GET /api/tugas/butir-soal — Ambil daftar butir soal Bank Soal milik guru untuk disalin ke tugas
assignmentRoutes.get('/butir-soal', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const subjectAssignmentId = c.req.query('subjectAssignmentId') ?? ''
  const search = c.req.query('search') ?? ''
  const result = await listBankQuestionsForAssignment(subjectAssignmentId, search, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// GET /api/tugas — Daftar tugas online dengan cari, filter status & kelas, dan paginasi
assignmentRoutes.get(
  '/',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const searchState = onlineAssignmentSearchSchema.parse(c.req.query())
    const { user } = c.get('session')
    const result = await listOnlineAssignments(searchState, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// GET /api/tugas/:id/pengerjaan — Daftar seluruh siswa kelas beserta status pengerjaan & nilai (Tahap C)
assignmentRoutes.get(
  '/:id/pengerjaan',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const searchState = assignmentSubmissionsSearchSchema.parse(c.req.query())
    const { user } = c.get('session')
    const result = await getAssignmentSubmissions(c.req.param('id'), searchState, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// GET /api/tugas/:id/pengerjaan/:attemptId — Rincian jawaban satu siswa untuk dikoreksi atau dilihat
assignmentRoutes.get(
  '/:id/pengerjaan/:attemptId',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const { user } = c.get('session')
    const result = await getAttemptDetailForGrading(
      c.req.param('id'),
      c.req.param('attemptId'),
      user,
    )
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// PUT /api/tugas/:id/pengerjaan/:attemptId/nilai — Simpan penilaian manual uraian & catatan guru
assignmentRoutes.put(
  '/:id/pengerjaan/:attemptId/nilai',
  requireRole(USER_ROLES.TEACHER),
  async (c) => {
    const body = await c.req.json().catch(() => null)
    const parsed = gradeAttemptPayloadSchema.safeParse(body)
    if (!parsed.success) {
      return c.json(formatZodValidationResponse(parsed.error.issues), 400)
    }

    const { user } = c.get('session')
    const result = await saveAttemptGrades(
      c.req.param('id'),
      c.req.param('attemptId'),
      parsed.data,
      user,
    )
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// POST /api/tugas/:id/kirim-nilai — Kirim nilai tugas ke nilai_siswa (kolom nilai_awal) dengan pengaman konflik
assignmentRoutes.post('/:id/kirim-nilai', requireRole(USER_ROLES.TEACHER), async (c) => {
  const body = await c.req.json().catch(() => ({}))
  const parsed = syncAssessmentScoresPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(formatZodValidationResponse(parsed.error.issues), 400)
  }

  const { user } = c.get('session')
  const assignmentId = c.req.param('id')
  const result = await syncTaskScoresToAssessment(assignmentId, parsed.data, user)
  if (!result.ok) {
    return c.json(
      {
        code: result.code,
        message: result.message,
        ...(result.conflicts ? { conflicts: result.conflicts } : {}),
      },
      result.status,
    )
  }

  await recordAuditLog({
    actor: user,
    action: AUDIT_ACTIONS.ASSIGNMENT_SCORES_SYNCED,
    entityType: 'tugas_online',
    entityId: assignmentId,
    summary: `Mengirim ${result.data.syncedCount} nilai tugas ke rekap nilai${parsed.data.overwriteExisting ? ' (menimpa nilai lama)' : ''}.`,
    headers: c.req.raw.headers,
  })

  return c.json(result.data)
})

// POST /api/tugas/:id/terbitkan-hasil — Terbitkan nilai & kunci jawaban ke siswa
assignmentRoutes.post('/:id/terbitkan-hasil', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const assignmentId = c.req.param('id')
  const result = await publishAssignmentResults(assignmentId, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }

  await recordAuditLog({
    actor: user,
    action: AUDIT_ACTIONS.ASSIGNMENT_RESULTS_PUBLISHED,
    entityType: 'tugas_online',
    entityId: assignmentId,
    summary: `Menerbitkan hasil penilaian & kunci jawaban tugas online ID ${assignmentId}.`,
    headers: c.req.raw.headers,
  })

  return c.json(result.data)
})

// POST /api/tugas/:id/tarik-hasil — Sembunyikan kembali hasil penilaian & kunci jawaban dari siswa
assignmentRoutes.post('/:id/tarik-hasil', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const assignmentId = c.req.param('id')
  const result = await unpublishAssignmentResults(assignmentId, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }

  await recordAuditLog({
    actor: user,
    action: AUDIT_ACTIONS.ASSIGNMENT_RESULTS_UNPUBLISHED,
    entityType: 'tugas_online',
    entityId: assignmentId,
    summary: `Menarik kembali hasil penilaian tugas online ID ${assignmentId}.`,
    headers: c.req.raw.headers,
  })

  return c.json(result.data)
})

// GET /api/tugas/:id — Rincian lengkap tugas beserta daftar soalnya
assignmentRoutes.get(
  '/:id',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const { user } = c.get('session')
    const result = await getOnlineAssignmentDetail(c.req.param('id'), user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data)
  },
)

// POST /api/tugas — Buat tugas baru (Draft atau langsung Terbit)
assignmentRoutes.post('/', requireRole(USER_ROLES.TEACHER), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = onlineAssignmentPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(formatZodValidationResponse(parsed.error.issues), 400)
  }

  const { user } = c.get('session')
  const result = await createOnlineAssignment(parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data, 201)
})

// PUT /api/tugas/:id — Ubah tugas dan soalnya (terkunci di server bila sudah dikerjakan siswa)
assignmentRoutes.put('/:id', requireRole(USER_ROLES.TEACHER), async (c) => {
  const body = await c.req.json().catch(() => null)
  const parsed = onlineAssignmentPayloadSchema.safeParse(body)
  if (!parsed.success) {
    return c.json(formatZodValidationResponse(parsed.error.issues), 400)
  }

  const { user } = c.get('session')
  const result = await updateOnlineAssignment(c.req.param('id'), parsed.data, user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// POST /api/tugas/:id/terbitkan — Terbitkan tugas ke kelas
assignmentRoutes.post('/:id/terbitkan', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const result = await publishOnlineAssignment(c.req.param('id'), user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// POST /api/tugas/:id/tarik-draft — Tarik tugas kembali ke Draft bila belum dikerjakan siswa
assignmentRoutes.post('/:id/tarik-draft', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const result = await unpublishOnlineAssignment(c.req.param('id'), user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})

// DELETE /api/tugas/:id — Hapus tugas bila belum dikerjakan siswa
assignmentRoutes.delete('/:id', requireRole(USER_ROLES.TEACHER), async (c) => {
  const { user } = c.get('session')
  const result = await deleteOnlineAssignment(c.req.param('id'), user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }
  return c.json(result.data)
})
