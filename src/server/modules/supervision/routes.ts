import { zValidator } from '@hono/zod-validator'
import { Hono } from 'hono'
import { z } from 'zod'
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
  supervisionReviewPayloadSchema,
  supervisionSearchSchema,
} from '@/shared/schemas/supervision'
import {
  getSupervisionDocumentDetail,
  getSupervisionOverview,
  reviewSupervisionDocument,
} from './service'

const documentIdParamSchema = z.object({
  id: z.string().uuid('ID perangkat ajar tidak valid'),
})

// Modul API Supervisi Digital (/api/supervisi/*)
// Hak akses wajib di server:
// - GET /: Kepala Sekolah & Admin (baca-saja)
// - GET /dokumen/:id & POST /dokumen/:id/review: KHUSUS Kepala Sekolah (Admin, Guru, Siswa ditolak 403)
export const supervisionRoutes = new Hono<AuthMiddlewareEnv>()

supervisionRoutes.use('*', requireAuth, requirePasswordReady)

// Ringkasan kelengkapan per guru & daftar perangkat ajar pada periode terpilih
supervisionRoutes.get(
  '/',
  requireRole(USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const searchState = supervisionSearchSchema.parse({
      tab: c.req.query('tab'),
      period: c.req.query('period'),
      month: c.req.query('month'),
      completenessStatus: c.req.query('completenessStatus'),
      documentStatus: c.req.query('documentStatus'),
      documentType: c.req.query('documentType'),
      teacherId: c.req.query('teacherId'),
      search: c.req.query('search'),
      sortBy: c.req.query('sortBy'),
      sortDir: c.req.query('sortDir'),
      page: c.req.query('page'),
      pageSize: c.req.query('pageSize'),
    })

    const { user } = c.get('session')
    const result = await getSupervisionOverview(searchState, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Detail perangkat ajar & riwayat catatan supervisi — khusus Kepala Sekolah
supervisionRoutes.get(
  '/dokumen/:id',
  requireRole(USER_ROLES.HEADMASTER),
  zValidator('param', documentIdParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const { user } = c.get('session')
    const result = await getSupervisionDocumentDetail(id, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }
    return c.json(result.data, 200)
  },
)

// Menyetujui atau mengembalikan perangkat ajar ke draft beserta catatan supervisi — khusus Kepala Sekolah
supervisionRoutes.post(
  '/dokumen/:id/review',
  requireRole(USER_ROLES.HEADMASTER),
  zValidator('param', documentIdParamSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  zValidator('json', supervisionReviewPayloadSchema, (res, c) => {
    if (!res.success) {
      return c.json(formatZodValidationResponse(res.error.issues), 400)
    }
  }),
  async (c) => {
    const { id } = c.req.valid('param')
    const payload = c.req.valid('json')
    const { user } = c.get('session')
    const result = await reviewSupervisionDocument(id, payload, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: user,
      action: AUDIT_ACTIONS.TEACHING_DOC_REVIEWED,
      entityType: 'perangkat_ajar',
      entityId: id,
      summary: `Keputusan supervisi perangkat ajar: ${payload.decision}.`,
      headers: c.req.raw.headers,
    })

    return c.json(result.data, 200)
  },
)
