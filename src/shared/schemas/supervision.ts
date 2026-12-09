import { z } from 'zod'
import {
  SUPERVISION_COMPLETENESS_FILTERS,
  SUPERVISION_DOCUMENT_STATUS_FILTERS,
  SUPERVISION_TABS,
} from '@/shared/constants/supervision'
import { ACTIVE_TEACHING_DOCUMENT_TYPES } from '@/shared/constants/teaching-document'
import { createTableSearchSchema } from './table-search'
import { reviewTeachingDocumentSchema } from './teaching-document'

// Validasi Zod tunggal (layar & server) untuk halaman dan API Supervisi Digital (/supervisi)

export const SUPERVISION_SORT_COLUMNS = [
  'teacherName',
  'assignmentCount',
  'journalCount',
  'attendanceEntryCount',
  'assessmentCount',
  'submittedAt',
  'updatedAt',
] as const

const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

export const supervisionSearchSchema = createTableSearchSchema({
  sortBy: 'teacherName',
  sortDir: 'asc',
  pageSize: 10,
}).extend({
  tab: z
    .enum([SUPERVISION_TABS.COMPLETENESS, SUPERVISION_TABS.REVIEW_QUEUE])
    .optional()
    .default(SUPERVISION_TABS.COMPLETENESS)
    .catch(SUPERVISION_TABS.COMPLETENESS),
  period: z.enum(['semester', 'month']).optional().default('semester').catch('semester'),
  month: z
    .string()
    .regex(YEAR_MONTH_REGEX, 'Format bulan harus YYYY-MM')
    .or(z.literal(''))
    .optional()
    .default('')
    .catch(''),
  completenessStatus: z
    .enum(SUPERVISION_COMPLETENESS_FILTERS)
    .optional()
    .default('all')
    .catch('all'),
  documentStatus: z
    .enum(SUPERVISION_DOCUMENT_STATUS_FILTERS)
    .optional()
    .default('menunggu_review')
    .catch('menunggu_review'),
  documentType: z
    .enum(['all', ...ACTIVE_TEACHING_DOCUMENT_TYPES])
    .optional()
    .default('all')
    .catch('all'),
  teacherId: z.string().optional().default('all').catch('all'),
  sortBy: z
    .enum(SUPERVISION_SORT_COLUMNS)
    .optional()
    .default('teacherName')
    .catch('teacherName'),
})

export type SupervisionSearchParams = z.infer<typeof supervisionSearchSchema>

// Aturan review tunggal yang sama antara /perangkat-ajar dan /supervisi
export const supervisionReviewPayloadSchema = reviewTeachingDocumentSchema
export type SupervisionReviewPayload = z.infer<typeof supervisionReviewPayloadSchema>
