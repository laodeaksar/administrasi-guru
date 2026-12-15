import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { formatZodValidationResponse } from '@/server/modules/validation'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  configureAnalysisItemsPayloadSchema,
  importBlueprintAnalysisPayloadSchema,
  saveItemScoresPayloadSchema,
} from '@/shared/schemas/item-analysis'
import {
  configureAssessmentAnalysisItems,
  getAssessmentItemAnalysis,
  getItemAnalysisOptions,
  getOnlineAssignmentItemAnalysis,
  importBlueprintToAnalysis,
  resetAssessmentAnalysis,
  saveStudentItemScores,
} from './service'

const assessmentParamSchema = z.object({
  assessmentId: z.string().uuid('ID asesmen tidak valid'),
})

const onlineAssignmentParamSchema = z.object({
  onlineAssignmentId: z.string().uuid('ID tugas online tidak valid'),
})

// Router Hono untuk fitur Analisis Butir Soal, Remedial, & Pengayaan (/api/analisis-soal)
// Baca: Guru (asesmen miliknya), Kepala Sekolah & Admin (baca-saja). Kelola: khusus Guru. Siswa ditolak 403.
export const itemAnalysisRoutes = new Hono<AuthMiddlewareEnv>()

itemAnalysisRoutes.use('*', requireAuth, requirePasswordReady)

// Opsi penugasan, daftar asesmen, dan status pengaturan penilaian
itemAnalysisRoutes.get(
  '/opsi',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const { user } = c.get('session')
    const result = await getItemAnalysisOptions(user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Detail analisis butir soal, daftar remedial & pengayaan langsung dari hasil Tugas Online (Tahap 4 — Tahap D)
itemAnalysisRoutes.get(
  '/tugas/:onlineAssignmentId',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  zValidator('param', onlineAssignmentParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { user } = c.get('session')
    const { onlineAssignmentId } = c.req.valid('param')
    const result = await getOnlineAssignmentItemAnalysis(onlineAssignmentId, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Detail analisis butir soal, matriks skor, daftar remedial & pengayaan untuk satu asesmen
itemAnalysisRoutes.get(
  '/:assessmentId',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  zValidator('param', assessmentParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { user } = c.get('session')
    const { assessmentId } = c.req.valid('param')
    const result = await getAssessmentItemAnalysis(assessmentId, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Simpan / ubah konfigurasi daftar butir soal asesmen (manual) — khusus Guru pengampu
itemAnalysisRoutes.put(
  '/:assessmentId/butir',
  requireRole(USER_ROLES.TEACHER),
  zValidator('param', assessmentParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  zValidator('json', configureAnalysisItemsPayloadSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { user } = c.get('session')
    const { assessmentId } = c.req.valid('param')
    const payload = c.req.valid('json')
    const result = await configureAssessmentAnalysisItems(assessmentId, payload, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Impor daftar butir soal dari Kisi-Kisi Bank Soal — khusus Guru pengampu
itemAnalysisRoutes.post(
  '/:assessmentId/impor-kisi-kisi',
  requireRole(USER_ROLES.TEACHER),
  zValidator('param', assessmentParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  zValidator('json', importBlueprintAnalysisPayloadSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { user } = c.get('session')
    const { assessmentId } = c.req.valid('param')
    const payload = c.req.valid('json')
    const result = await importBlueprintToAnalysis(assessmentId, payload, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Simpan matriks skor per butir siswa — khusus Guru pengampu
itemAnalysisRoutes.put(
  '/:assessmentId/skor',
  requireRole(USER_ROLES.TEACHER),
  zValidator('param', assessmentParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  zValidator('json', saveItemScoresPayloadSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { user } = c.get('session')
    const { assessmentId } = c.req.valid('param')
    const payload = c.req.valid('json')
    const result = await saveStudentItemScores(assessmentId, payload, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Reset / hapus daftar butir analisis asesmen — khusus Guru pengampu
itemAnalysisRoutes.delete(
  '/:assessmentId/butir',
  requireRole(USER_ROLES.TEACHER),
  zValidator('param', assessmentParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { user } = c.get('session')
    const { assessmentId } = c.req.valid('param')
    const result = await resetAssessmentAnalysis(assessmentId, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)
