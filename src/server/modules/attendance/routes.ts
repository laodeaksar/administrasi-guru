import { Hono } from 'hono'
import {
  type AuthMiddlewareEnv,
  requireAuth,
  requirePasswordReady,
  requireRole,
} from '@/server/middleware/auth'
import { getAttendanceRecap } from '@/server/modules/attendance/service'
import { USER_ROLES } from '@/shared/constants/roles'
import { attendanceRecapSearchSchema } from '@/shared/schemas/attendance'

export const attendanceRoutes = new Hono<AuthMiddlewareEnv>()

// Semua peran yang sudah masuk dan siap kata sandi dapat membaca rekap presensi sesuai batasan di server
attendanceRoutes.use(
  '*',
  requireAuth,
  requirePasswordReady,
  requireRole(USER_ROLES.ADMIN, USER_ROLES.HEADMASTER, USER_ROLES.TEACHER, USER_ROLES.STUDENT),
)

attendanceRoutes.get('/', async (c) => {
  const session = c.get('session')
  const parsed = attendanceRecapSearchSchema.parse({
    search: c.req.query('search'),
    sortBy: c.req.query('sortBy'),
    sortDir: c.req.query('sortDir'),
    page: c.req.query('page'),
    pageSize: c.req.query('pageSize'),
    period: c.req.query('period'),
    month: c.req.query('month'),
    classId: c.req.query('classId'),
    subjectAssignmentId: c.req.query('subjectAssignmentId'),
  })

  const data = await getAttendanceRecap(parsed, session.user)
  return c.json(data)
})
