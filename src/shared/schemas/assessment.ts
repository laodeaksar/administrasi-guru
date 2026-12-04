import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
const ISO_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

// Memeriksa apakah jumlah bobot seluruh kategori tepat 100% (toleransi pembulatan 2 angka desimal)
export function calculateCategoryWeightTotal(weights: ReadonlyArray<number>): number {
  const sum = weights.reduce((acc, w) => acc + (Number.isFinite(w) ? w : 0), 0)
  return Number(sum.toFixed(2))
}

export function isTotalWeightExact100(weights: ReadonlyArray<number>): boolean {
  const totalBasisPoints = Math.round(
    weights.reduce((acc, w) => acc + (Number.isFinite(w) ? w : 0), 0) * 100,
  )
  return totalBasisPoints === 10000
}

// Skema satu kategori penilaian pada halaman /pengaturan/kategori-penilaian
export const assessmentCategoryItemSchema = z.object({
  id: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine(
      (val) => val === null || z.string().uuid().safeParse(val).success,
      'ID kategori tidak valid',
    ),
  name: z
    .string()
    .trim()
    .min(2, 'Nama kategori minimal 2 karakter')
    .max(100, 'Nama kategori maksimal 100 karakter'),
  type: z.enum(['formatif', 'sumatif'], {
    error: 'Jenis penilaian wajib dipilih',
  }),
  weight: z.coerce
    .number({ error: 'Bobot wajib berupa angka' })
    .gt(0, 'Bobot harus lebih besar dari 0%')
    .max(100, 'Bobot maksimal 100%'),
})

export type AssessmentCategoryItemInput = z.infer<typeof assessmentCategoryItemSchema>

// Skema simpan seluruh kategori penilaian untuk satu penugasan mengajar (total wajib 100%)
export const saveAssessmentCategoriesSchema = z
  .object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
    categories: z
      .array(assessmentCategoryItemSchema)
      .min(1, 'Minimal harus ada 1 kategori penilaian'),
  })
  .superRefine((data, ctx) => {
    // Pastikan tidak ada nama kategori yang kembar pada penugasan yang sama
    const seenNames = new Set<string>()
    data.categories.forEach((item, index) => {
      const normalized = item.name.trim().toLowerCase()
      if (seenNames.has(normalized)) {
        ctx.addIssue({
          code: 'custom',
          message: `Nama kategori "${item.name}" tidak boleh duplikat`,
          path: ['categories', index, 'name'],
        })
      }
      seenNames.add(normalized)
    })

    // Wajib: total seluruh bobot kategori harus tepat 100%
    const weights = data.categories.map((item) => item.weight)
    if (!isTotalWeightExact100(weights)) {
      const total = calculateCategoryWeightTotal(weights)
      ctx.addIssue({
        code: 'custom',
        message: `Total bobot seluruh kategori wajib tepat 100% (saat ini ${total}%)`,
        path: ['categories'],
      })
    }
  })

export type SaveAssessmentCategoriesPayload = z.infer<typeof saveAssessmentCategoriesSchema>

// Parameter URL untuk halaman /pengaturan/kategori-penilaian
export const assessmentCategorySearchSchema = z.object({
  assignmentId: z.string().optional().default('').catch(''),
  redirect: z.string().optional().default('').catch(''),
})

export type AssessmentCategorySearchParams = z.infer<typeof assessmentCategorySearchSchema>

// Skema buat & ubah satu sesi asesmen (ulangan / tugas)
export const saveAssessmentSchema = z.object({
  subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
  categoryId: z.string().uuid('Kategori penilaian wajib dipilih'),
  title: z
    .string()
    .trim()
    .min(2, 'Judul asesmen minimal 2 karakter')
    .max(150, 'Judul asesmen maksimal 150 karakter'),
  date: z
    .string()
    .trim()
    .regex(ISO_DATE_REGEX, 'Tanggal asesmen wajib diisi dengan format YYYY-MM-DD'),
  passingThreshold: z
    .union([
      z.literal(''),
      z.null(),
      z.undefined(),
      z.coerce
        .number({ error: 'Batas ketercapaian harus berupa angka' })
        .min(0, 'Batas ketercapaian minimal 0')
        .max(1000, 'Batas ketercapaian maksimal 1000'),
    ])
    .transform((val) => (val === '' || val === undefined ? null : val)),
})

export type SaveAssessmentPayload = z.infer<typeof saveAssessmentSchema>

// Skema satu baris nilai siswa pada asesmen (rentang nilai terendah-tertinggi diperiksa lagi terhadap pengaturan sekolah)
export const studentScoreEntrySchema = z.object({
  studentId: z.string().uuid('ID siswa tidak valid'),
  initialScore: z.coerce
    .number({ error: 'Nilai awal wajib diisi berupa angka' })
    .refine((val) => Number.isFinite(val), 'Nilai awal harus berupa angka yang valid'),
  remedialScore: z
    .union([
      z.literal(''),
      z.null(),
      z.undefined(),
      z.coerce
        .number({ error: 'Nilai remedial harus berupa angka' })
        .refine((val) => Number.isFinite(val), 'Nilai remedial harus berupa angka yang valid'),
    ])
    .transform((val) => (val === '' || val === undefined ? null : val)),
  notes: z
    .string()
    .trim()
    .max(500, 'Catatan maksimal 500 karakter')
    .optional()
    .default('')
    .transform((val) => val || null),
})

export type StudentScoreEntryInput = z.infer<typeof studentScoreEntrySchema>

// Skema simpan atomik nilai seluruh siswa untuk satu asesmen
export const saveAssessmentScoresSchema = z.object({
  scores: z
    .array(studentScoreEntrySchema)
    .min(1, 'Minimal satu nilai siswa harus diisi sebelum menyimpan'),
})

export type SaveAssessmentScoresPayload = z.infer<typeof saveAssessmentScoresSchema>

// Parameter URL untuk halaman utama Nilai (/nilai)
export const gradePageSearchSchema = createTableSearchSchema({
  sortBy: 'date',
  sortDir: 'desc',
  pageSize: 10,
}).extend({
  tab: z.enum(['assessments', 'recap']).optional().default('assessments').catch('assessments'),
  classId: z.string().optional().default('all').catch('all'),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
  categoryId: z.string().optional().default('all').catch('all'),
})

export type GradePageSearchParams = z.infer<typeof gradePageSearchSchema>

// Parameter URL untuk halaman input/detail nilai satu asesmen (/nilai/$assessmentId)
export const assessmentScorePageSearchSchema = z.object({
  redirect: z.string().optional().default('').catch(''),
})

export type AssessmentScorePageSearchParams = z.infer<typeof assessmentScorePageSearchSchema>

// Parameter URL untuk halaman Kelas Perwalian (/kelas-perwalian) khusus Wali Kelas
export const homeroomClassSearchSchema = createTableSearchSchema({
  sortBy: 'studentName',
  sortDir: 'asc',
  pageSize: 20,
}).extend({
  tab: z.enum(['grades', 'attendance']).optional().default('grades').catch('grades'),
  classId: z.string().optional().default('').catch(''),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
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
})

export type HomeroomClassSearchParams = z.infer<typeof homeroomClassSearchSchema>
