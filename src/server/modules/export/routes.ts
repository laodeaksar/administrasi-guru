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
  attendanceExportQuerySchema,
  blueprintExportQuerySchema,
  gradeExportQuerySchema,
  journalExportQuerySchema,
  supervisionExportQuerySchema,
} from '@/shared/schemas/export'
import {
  type ExportBinaryPayload,
  exportAttendanceRecap,
  exportGrades,
  exportJournals,
  exportQuestionBlueprint,
  exportSupervisionReport,
} from './service'

// Modul API Ekspor (/api/ekspor/*) untuk mengunduh laporan PDF dan Excel dengan pemeriksaan hak akses di server
export const exportRoutes = new Hono<AuthMiddlewareEnv>()

exportRoutes.use('*', requireAuth, requirePasswordReady)

function buildBinaryResponse(payload: ExportBinaryPayload): Response {
  return new Response(new Uint8Array(payload.buffer), {
    status: 200,
    headers: {
      'Content-Type': payload.contentType,
      'Content-Disposition': `attachment; filename="${payload.filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

// GET /api/ekspor/jurnal-mengajar — Admin, Kepala Sekolah, Guru (hanya milik sendiri)
exportRoutes.get(
  '/jurnal-mengajar',
  requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER),
  async (c) => {
    const parsed = journalExportQuerySchema.safeParse(c.req.query())
    if (!parsed.success) {
      return c.json(formatZodValidationResponse(parsed.error.issues), 400)
    }

    const { user } = c.get('session')
    const result = await exportJournals(parsed.data, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: user,
      action: AUDIT_ACTIONS.DATA_EXPORTED,
      entityType: 'ekspor_jurnal',
      summary: `Mengekspor laporan jurnal mengajar (${parsed.data.format.toUpperCase()}).`,
      headers: c.req.raw.headers,
    })

    return buildBinaryResponse(result.data)
  },
)

// GET /api/ekspor/presensi — Admin, Kepala Sekolah, Guru/Wali Kelas, Siswa (milik sendiri)
exportRoutes.get(
  '/presensi',
  requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT),
  async (c) => {
    const parsed = attendanceExportQuerySchema.safeParse(c.req.query())
    if (!parsed.success) {
      return c.json(formatZodValidationResponse(parsed.error.issues), 400)
    }

    const { user } = c.get('session')
    const result = await exportAttendanceRecap(parsed.data, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: user,
      action: AUDIT_ACTIONS.DATA_EXPORTED,
      entityType: 'ekspor_presensi',
      summary: `Mengekspor rekap presensi siswa (${parsed.data.format.toUpperCase()}).`,
      headers: c.req.raw.headers,
    })

    return buildBinaryResponse(result.data)
  },
)

// GET /api/ekspor/nilai — Admin, Kepala Sekolah, Guru (milik sendiri), Siswa (milik sendiri)
exportRoutes.get(
  '/nilai',
  requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT),
  async (c) => {
    const parsed = gradeExportQuerySchema.safeParse(c.req.query())
    if (!parsed.success) {
      return c.json(formatZodValidationResponse(parsed.error.issues), 400)
    }

    const { user } = c.get('session')
    const result = await exportGrades(parsed.data, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: user,
      action: AUDIT_ACTIONS.DATA_EXPORTED,
      entityType: 'ekspor_nilai',
      summary: `Mengekspor rekap nilai siswa (${parsed.data.format.toUpperCase()}).`,
      headers: c.req.raw.headers,
    })

    return buildBinaryResponse(result.data)
  },
)

// GET /api/ekspor/kisi-kisi — Guru (hanya kisi-kisi miliknya) & Kepala Sekolah (Siswa & Admin ditolak 403)
exportRoutes.get(
  '/kisi-kisi',
  requireRole(USER_ROLES.TEACHER, USER_ROLES.HEADMASTER),
  async (c) => {
    const parsed = blueprintExportQuerySchema.safeParse(c.req.query())
    if (!parsed.success) {
      return c.json(formatZodValidationResponse(parsed.error.issues), 400)
    }

    const { user } = c.get('session')
    const result = await exportQuestionBlueprint(parsed.data, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: user,
      action: AUDIT_ACTIONS.DATA_EXPORTED,
      entityType: 'ekspor_kisi_kisi',
      entityId: parsed.data.blueprintId,
      summary: `Mengekspor dokumen kisi-kisi soal (${parsed.data.format.toUpperCase()}).`,
      headers: c.req.raw.headers,
    })

    return buildBinaryResponse(result.data)
  },
)

// GET /api/ekspor/supervisi — Kepala Sekolah & Admin (baca-saja); Guru & Siswa ditolak 403
exportRoutes.get(
  '/supervisi',
  requireRole(USER_ROLES.HEADMASTER, USER_ROLES.ADMIN),
  async (c) => {
    const parsed = supervisionExportQuerySchema.safeParse(c.req.query())
    if (!parsed.success) {
      return c.json(formatZodValidationResponse(parsed.error.issues), 400)
    }

    const { user } = c.get('session')
    const result = await exportSupervisionReport(parsed.data, user)
    if (!result.ok) {
      return c.json({ code: result.code, message: result.message }, result.status)
    }

    await recordAuditLog({
      actor: user,
      action: AUDIT_ACTIONS.DATA_EXPORTED,
      entityType: 'ekspor_supervisi',
      summary: `Mengekspor laporan supervisi (${parsed.data.format.toUpperCase()}).`,
      headers: c.req.raw.headers,
    })

    return buildBinaryResponse(result.data)
  },
)
