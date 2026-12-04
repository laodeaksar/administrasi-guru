import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

const ISO_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

// Mengembalikan bulan berjalan dalam format YYYY-MM
export function getCurrentYearMonth(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

// Parameter URL untuk halaman rekap presensi (/presensi)
export const attendanceRecapSearchSchema = createTableSearchSchema({
  sortBy: 'studentName',
  sortDir: 'asc',
  pageSize: 20,
}).extend({
  period: z.enum(['semester', 'month']).optional().default('semester').catch('semester'),
  month: z
    .string()
    .optional()
    .default('')
    .transform((val) => {
      const trimmed = val.trim()
      return ISO_MONTH_REGEX.test(trimmed) ? trimmed : ''
    })
    .catch(''),
  classId: z.string().optional().default('all').catch('all'),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
})

export type AttendanceRecapSearchParams = z.infer<typeof attendanceRecapSearchSchema>
