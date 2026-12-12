import { z } from 'zod'
import { ATTITUDE_CATEGORIES } from '@/shared/constants/attitude'
import { optionalIsoDateSchema, requiredIsoDateSchema } from './common'
import { createTableSearchSchema } from './table-search'

export const attitudeCategorySchema = z.enum(
  [ATTITUDE_CATEGORIES.POSITIVE, ATTITUDE_CATEGORIES.VIOLATION, ATTITUDE_CATEGORIES.COUNSELING],
  {
    error: 'Kategori catatan sikap wajib dipilih (Positif, Pelanggaran, atau Konseling)',
  },
)

export const attitudeCategoryFilterSchema = z
  .enum([
    'all',
    ATTITUDE_CATEGORIES.POSITIVE,
    ATTITUDE_CATEGORIES.VIOLATION,
    ATTITUDE_CATEGORIES.COUNSELING,
  ])
  .optional()
  .default('all')
  .catch('all')

// Skema tambah & ubah catatan sikap/konseling (dipakai bersama di layar dan server)
export const attitudeNotePayloadSchema = z.object({
  studentId: z.string().uuid('Siswa wajib dipilih'),
  date: requiredIsoDateSchema('Tanggal wajib diisi dengan format YYYY-MM-DD'),
  category: attitudeCategorySchema,
  description: z
    .string()
    .trim()
    .min(5, 'Deskripsi catatan minimal 5 karakter')
    .max(2000, 'Deskripsi catatan maksimal 2000 karakter'),
})

export type AttitudeNotePayload = z.infer<typeof attitudeNotePayloadSchema>

// Parameter URL untuk halaman daftar catatan sikap (/catatan-sikap)
export const attitudeNoteSearchSchema = createTableSearchSchema({
  sortBy: 'date',
  sortDir: 'desc',
  pageSize: 10,
}).extend({
  category: attitudeCategoryFilterSchema,
  classId: z.string().optional().default('all').catch('all'),
  dateFrom: optionalIsoDateSchema,
  dateTo: optionalIsoDateSchema,
})

export type AttitudeNoteSearchParams = z.infer<typeof attitudeNoteSearchSchema>
