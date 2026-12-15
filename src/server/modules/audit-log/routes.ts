import { Hono } from 'hono'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { listAuditLogs } from '@/server/modules/audit-log/service'
import { USER_ROLES } from '@/shared/constants/roles'
import { auditLogSearchSchema } from '@/shared/schemas/audit-log'

// Endpoint baca-saja riwayat log audit aksi sensitif (KHUSUS Admin & Kepala Sekolah; tidak ada rute ubah/hapus)
export const auditLogRoutes = new Hono<AuthMiddlewareEnv>()

auditLogRoutes.use(
  '*',
  requireAuth,
  requirePasswordReady,
  requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER),
)

auditLogRoutes.get('/', async (c) => {
  c.header('Cache-Control', 'no-store')
  const parsed = auditLogSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    action: c.req.query('action'),
    actorRole: c.req.query('actorRole'),
    dateFrom: c.req.query('dateFrom'),
    dateTo: c.req.query('dateTo'),
  })

  const data = await listAuditLogs(parsed)
  return c.json(data)
})
