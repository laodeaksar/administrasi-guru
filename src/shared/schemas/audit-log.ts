import { z } from 'zod'
import { AUDIT_ACTION_VALUES } from '@/shared/constants/audit-log'
import { USER_ROLE_VALUES } from '@/shared/constants/roles'
import { createTableSearchSchema } from './table-search'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

const optionalDateFilterSchema = z
  .string()
  .optional()
  .default('')
  .transform((val) => (ISO_DATE_REGEX.test(val.trim()) ? val.trim() : ''))
  .catch('')

export const AUDIT_LOG_SORT_COLUMNS = ['createdAt', 'actorName', 'action'] as const

// Validasi parameter pencarian & filter halaman /pengaturan/log-audit dan API /api/audit-log
export const auditLogSearchSchema = createTableSearchSchema({
  sortBy: 'createdAt',
  sortDir: 'desc',
  pageSize: 20,
}).extend({
  sortBy: z.enum(AUDIT_LOG_SORT_COLUMNS).optional().default('createdAt').catch('createdAt'),
  action: z
    .enum(['all', ...AUDIT_ACTION_VALUES])
    .optional()
    .default('all')
    .catch('all'),
  actorRole: z
    .enum(['all', ...USER_ROLE_VALUES])
    .optional()
    .default('all')
    .catch('all'),
  dateFrom: optionalDateFilterSchema,
  dateTo: optionalDateFilterSchema,
})

export type AuditLogSearchParams = z.infer<typeof auditLogSearchSchema>
