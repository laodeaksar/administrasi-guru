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
  createAssessment,
  deleteAssessment,
  getAssessmentDetail,
  getGradesOverview,
  getHomeroomClassRecap,
  getTeacherAssessmentCategories,
  saveAssessmentScores,
  saveTeacherAssessmentCategories,
  updateAssessment,
} from '@/server/modules/assessment/service'
import { recordAuditLog } from '@/server/modules/audit-log/service'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { AUDIT_ACTIONS } from '@/shared/constants/audit-log'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  gradePageSearchSchema,
  homeroomClassSearchSchema,
  saveAssessmentCategoriesSchema,
  saveAssessmentSchema,
  saveAssessmentScoresSchema,
} from '@/shared/schemas/assessment'

const uuidParamSchema = z.object({
  id: z.string().uuid('ID asesmen tidak valid'),
})

// ============================================================================
// 1. Endpoint Pengaturan Kategori Penilaian (/api/pengaturan/kategori-penilaian)
//    Khusus Guru & Wali Kelas (Wali Kelas memakai peran guru)
// ============================================================================
export const assessmentCategoryRoutes = new Hono<AuthMiddlewareEnv>()

assessmentCategoryRoutes.use(
  '*',
  requireAuth,
  requirePasswordReady,
  requireRole(USER_ROLES.TEACHER),
)

assessmentCategoryRoutes.get('/', async (c) => {
  const session = c.get('session')
  const assignmentId = c.req.query('assignmentId')
  const data = await getTeacherAssessmentCategories(assignmentId, session.user)
  return c.json(data)
})

assessmentCategoryRoutes.put(
  '/',
  zValidator('json', saveAssessmentCategoriesSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await saveTeacherAssessmentCategories(body, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json(result.data)
  },
)

// ============================================================================
// 2. Endpoint Nilai & Asesmen (/api/nilai)
// ============================================================================
export const assessmentRoutes = new Hono<AuthMiddlewareEnv>()

assessmentRoutes.use('*', requireAuth, requirePasswordReady)

const allowReadGrades = requireRole(
  USER_ROLES.ADMIN,
  USER_ROLES.HEADMASTER,
  USER_ROLES.TEACHER,
  USER_ROLES.STUDENT,
)
const allowReadAssessmentDetail = requireRole(
  USER_ROLES.ADMIN,
  USER_ROLES.HEADMASTER,
  USER_ROLES.TEACHER,
)
const allowWriteAssessment = requireRole(USER_ROLES.TEACHER)

assessmentRoutes.get('/', allowReadGrades, async (c) => {
  const session = c.get('session')
  const parsed = gradePageSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    tab: c.req.query('tab'),
    classId: c.req.query('classId'),
    subjectAssignmentId: c.req.query('subjectAssignmentId'),
    categoryId: c.req.query('categoryId'),
  })

  const data = await getGradesOverview(parsed, session.user)
  return c.json(data)
})

assessmentRoutes.post(
  '/asesmen',
  allowWriteAssessment,
  zValidator('json', saveAssessmentSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await createAssessment(body, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: session.user,
      action: AUDIT_ACTIONS.ASSESSMENT_CREATED,
      entityType: 'asesmen',
      entityId: result.data.id,
      summary: `Membuat asesmen "${body.title}" (${body.date}).`,
      headers: c.req.raw.headers,
    })

    return c.json(result.data, 201)
  },
)

assessmentRoutes.get(
  '/asesmen/:id',
  allowReadAssessmentDetail,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await getAssessmentDetail(id, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    return c.json(result.data)
  },
)

assessmentRoutes.put(
  '/asesmen/:id',
  allowWriteAssessment,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', saveAssessmentSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await updateAssessment(id, body, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: session.user,
      action: AUDIT_ACTIONS.ASSESSMENT_UPDATED,
      entityType: 'asesmen',
      entityId: id,
      summary: `Mengubah asesmen "${body.title}" (${body.date}).`,
      headers: c.req.raw.headers,
    })

    return c.json(result.data)
  },
)

assessmentRoutes.delete(
  '/asesmen/:id',
  allowWriteAssessment,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const session = c.get('session')
    const result = await deleteAssessment(id, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: session.user,
      action: AUDIT_ACTIONS.ASSESSMENT_DELETED,
      entityType: 'asesmen',
      entityId: id,
      summary: `Menghapus asesmen ID ${id}.`,
      headers: c.req.raw.headers,
    })

    return c.json(result.data)
  },
)

assessmentRoutes.put(
  '/asesmen/:id/nilai-siswa',
  allowWriteAssessment,
  zValidator('param', uuidParamSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  zValidator('json', saveAssessmentScoresSchema, (result, c) => {
    if (!result.success) {
      return c.json(formatZodValidationResponse(result.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const body = c.req.valid('json')
    const session = c.get('session')
    const result = await saveAssessmentScores(id, body, session.user)

    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: session.user,
      action: AUDIT_ACTIONS.GRADE_SAVED,
      entityType: 'nilai_siswa',
      entityId: id,
      summary: `Menyimpan/memperbarui nilai untuk ${body.scores.length} siswa pada asesmen ${id}.`,
      headers: c.req.raw.headers,
    })

    return c.json(result.data)
  },
)

// ============================================================================
// 3. Endpoint Kelas Perwalian (/api/kelas-perwalian) — Khusus Wali Kelas (Baca Saja)
// ============================================================================
export const homeroomRoutes = new Hono<AuthMiddlewareEnv>()

homeroomRoutes.use('*', requireAuth, requirePasswordReady, requireRole(USER_ROLES.TEACHER))

homeroomRoutes.get('/', async (c) => {
  const session = c.get('session')
  const parsed = homeroomClassSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    tab: c.req.query('tab'),
    classId: c.req.query('classId'),
    subjectAssignmentId: c.req.query('subjectAssignmentId'),
    period: c.req.query('period'),
    month: c.req.query('month'),
  })

  const result = await getHomeroomClassRecap(parsed, session.user)
  if (!result.ok) {
    return c.json({ code: result.code, message: result.message }, result.status)
  }

  return c.json(result.data)
})
