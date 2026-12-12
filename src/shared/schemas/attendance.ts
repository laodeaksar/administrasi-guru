import { z } from 'zod'
import { getCurrentYearMonth } from '../utils/date-time'
import { optionalIsoMonthSchema } from './common'
import { createTableSearchSchema } from './table-search'

export { getCurrentYearMonth }

// Parameter URL untuk halaman rekap presensi (/presensi)
export const attendanceRecapSearchSchema = createTableSearchSchema({
  sortBy: 'studentName',
  sortDir: 'asc',
  pageSize: 20,
}).extend({
  period: z.enum(['semester', 'month']).optional().default('semester').catch('semester'),
  month: optionalIsoMonthSchema,
  classId: z.string().optional().default('all').catch('all'),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
})

export type AttendanceRecapSearchParams = z.infer<typeof attendanceRecapSearchSchema>
