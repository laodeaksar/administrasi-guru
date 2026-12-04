import { z } from 'zod'
import { createTableSearchSchema } from './table-search'

// Skema validasi formulir kelas (dipakai di layar dan server)
export const classSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nama kelas wajib diisi')
    .max(50, 'Nama kelas maksimal 50 karakter'),
  gradeLevel: z
    .string()
    .trim()
    .min(1, 'Tingkat kelas wajib diisi')
    .max(20, 'Tingkat kelas maksimal 20 karakter'),
  academicYearId: z.string().uuid('Tahun ajaran wajib dipilih'),
  homeroomTeacherId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
})

export type ClassFormValues = z.infer<typeof classSchema>

// Parameter URL untuk halaman daftar kelas
export const classSearchSchema = createTableSearchSchema({
  sortBy: 'name',
  sortDir: 'asc',
  pageSize: 10,
}).extend({
  academicYearId: z.string().optional().default('active').catch('active'),
})

export type ClassSearchParams = z.infer<typeof classSearchSchema>

// Skema validasi formulir siswa dan penempatan kelas di tahun ajaran aktif
export const studentSchema = z.object({
  nisn: z
    .string()
    .trim()
    .min(4, 'NISN minimal 4 karakter')
    .max(20, 'NISN maksimal 20 karakter')
    .regex(/^[0-9A-Za-z-]+$/, 'NISN hanya boleh berisi angka, huruf, atau tanda hubung'),
  name: z
    .string()
    .trim()
    .min(2, 'Nama siswa minimal 2 karakter')
    .max(150, 'Nama siswa maksimal 150 karakter'),
  gender: z.enum(['L', 'P'], {
    error: 'Jenis kelamin wajib dipilih',
  }),
  isActive: z.boolean(),
  classId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine(
      (val) => val === null || z.string().uuid().safeParse(val).success,
      'Kelas yang dipilih tidak valid',
    ),
})

export type StudentFormValues = z.infer<typeof studentSchema>

// Parameter URL untuk halaman daftar siswa
export const studentSearchSchema = createTableSearchSchema({
  sortBy: 'name',
  sortDir: 'asc',
  pageSize: 10,
}).extend({
  classId: z.string().optional().default('all').catch('all'),
  status: z
    .enum(['all', 'active', 'inactive'])
    .optional()
    .default('all')
    .catch('all'),
  accountStatus: z
    .enum(['all', 'has_account', 'no_account'])
    .optional()
    .default('all')
    .catch('all'),
})

export type StudentSearchParams = z.infer<typeof studentSearchSchema>

// Skema validasi formulir mata pelajaran
export const subjectSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Kode mata pelajaran minimal 2 karakter')
    .max(30, 'Kode mata pelajaran maksimal 30 karakter')
    .transform((val) => val.toUpperCase()),
  name: z
    .string()
    .trim()
    .min(2, 'Nama mata pelajaran minimal 2 karakter')
    .max(120, 'Nama mata pelajaran maksimal 120 karakter'),
})

export type SubjectFormValues = z.infer<typeof subjectSchema>

// Parameter URL untuk halaman daftar mata pelajaran
export const subjectSearchSchema = createTableSearchSchema({
  sortBy: 'code',
  sortDir: 'asc',
  pageSize: 10,
})

export type SubjectSearchParams = z.infer<typeof subjectSearchSchema>

// Skema validasi formulir penugasan mengajar (guru + kelas + mata pelajaran pada tahun ajaran aktif)
export const subjectAssignmentSchema = z.object({
  teacherId: z.string().trim().min(1, 'Guru pengampu wajib dipilih'),
  classId: z.string().uuid('Kelas wajib dipilih'),
  subjectId: z.string().uuid('Mata pelajaran wajib dipilih'),
})

export type SubjectAssignmentFormValues = z.infer<typeof subjectAssignmentSchema>

// Parameter URL untuk halaman daftar penugasan mengajar
export const subjectAssignmentSearchSchema = createTableSearchSchema({
  sortBy: 'className',
  sortDir: 'asc',
  pageSize: 10,
}).extend({
  classId: z.string().optional().default('all').catch('all'),
  teacherId: z.string().optional().default('all').catch('all'),
  subjectId: z.string().optional().default('all').catch('all'),
})

export type SubjectAssignmentSearchParams = z.infer<typeof subjectAssignmentSearchSchema>
