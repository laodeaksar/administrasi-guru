import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

const ISO_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

// Batas ambang penanda "Tertinggal" sesuai keputusan Project Owner: di bawah 50% dari target
export const LAGGING_MATERIAL_PROGRESS_THRESHOLD = 50
export const MAX_TARGET_MEETINGS_PER_SEMESTER = 200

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
  progressFilter: z
    .enum(['all', 'lagging', 'on_track', 'unconfigured'])
    .optional()
    .default('all')
    .catch('all'),
})

export type DashboardSearchParams = z.infer<typeof dashboardSearchSchema>

export const materialTargetItemSchema = z.object({
  subjectAssignmentId: z.string().uuid('ID penugasan mengajar tidak valid'),
  targetMeetings: z
    .number()
    .int('Target pertemuan harus berupa bilangan bulat')
    .min(1, 'Target pertemuan minimal 1 kali')
    .max(
      MAX_TARGET_MEETINGS_PER_SEMESTER,
      `Target pertemuan maksimal ${MAX_TARGET_MEETINGS_PER_SEMESTER} kali`,
    )
    .nullable(),
})

// Skema validasi penyimpanan target jumlah pertemuan per semester milik Guru
export const updateMaterialTargetsSchema = z.object({
  targets: z
    .array(materialTargetItemSchema)
    .min(1, 'Minimal satu penugasan mengajar harus disertakan'),
})

export type MaterialTargetItemPayload = z.infer<typeof materialTargetItemSchema>
export type UpdateMaterialTargetsPayload = z.infer<typeof updateMaterialTargetsSchema>
