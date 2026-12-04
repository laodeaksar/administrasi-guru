import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

const ISO_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

// Parameter URL untuk halaman Dasbor (/dasbor) — menyimpan periode pantauan Kepala Sekolah & filter tabel di URL
export const dashboardSearchSchema = createTableSearchSchema({
  sortBy: 'teacherName',
  sortDir: 'asc',
  pageSize: 10,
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
  status: z.enum(['all', 'complete', 'incomplete']).optional().default('all').catch('all'),
})

export type DashboardSearchParams = z.infer<typeof dashboardSearchSchema>
