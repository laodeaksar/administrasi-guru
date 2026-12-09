import { z } from 'zod'
import {
  MAX_UPLOAD_FILE_SIZE_MB,
  MIN_UPLOAD_FILE_SIZE_MB,
  UPLOAD_FORMAT_GROUP_KEYS,
  UPLOAD_PROVIDER_PREFERENCES,
} from '@/shared/constants/material'
import { createTableSearchSchema } from './table-search'

// Daftar pilihan jenjang pendidikan standar di Indonesia
export const EDUCATION_LEVEL_OPTIONS = [
  { value: 'SD', label: 'SD (Sekolah Dasar)' },
  { value: 'MI', label: 'MI (Madrasah Ibtidaiyah)' },
  { value: 'SMP', label: 'SMP (Sekolah Menengah Pertama)' },
  { value: 'MTs', label: 'MTs (Madrasah Tsanawiyah)' },
  { value: 'SMA', label: 'SMA (Sekolah Menengah Atas)' },
  { value: 'MA', label: 'MA (Madrasah Aliyah)' },
  { value: 'SMK', label: 'SMK (Sekolah Menengah Kejuruan)' },
  { value: 'SLB', label: 'SLB (Sekolah Luar Biasa)' },
] as const

export const SEMESTER_OPTIONS = [
  { value: 'ganjil', label: 'Ganjil' },
  { value: 'genap', label: 'Genap' },
] as const

export const REMEDIAL_RULE_OPTIONS = [
  {
    value: 'ganti_nilai_awal',
    label: 'Menggantikan nilai awal (nilai remedial langsung menjadi nilai akhir)',
  },
  {
    value: 'batas_maksimal',
    label: 'Dibatasi nilai maksimal (nilai akhir tidak melebihi batas maksimal remedial)',
  },
] as const

// Skema parameter URL redirect opsional untuk halaman pengaturan berbentuk form
export const settingsRedirectSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
})

// Skema identitas sekolah (/pengaturan/sekolah)
export const schoolIdentitySchema = z.object({
  schoolName: z
    .string()
    .trim()
    .min(2, 'Nama sekolah minimal 2 karakter')
    .max(200, 'Nama sekolah maksimal 200 karakter'),
  educationLevel: z
    .string()
    .trim()
    .min(2, 'Jenjang pendidikan wajib dipilih')
    .max(50, 'Jenjang pendidikan maksimal 50 karakter'),
  schoolDaysPerWeek: z
    .union([z.literal(5), z.literal(6)], {
      error: 'Hari masuk sekolah wajib dipilih (Senin–Jumat atau Senin–Sabtu)',
    })
    .default(5),
})

export type SchoolIdentityFormValues = z.infer<typeof schoolIdentitySchema>

// Skema pengaturan penilaian (/pengaturan/penilaian) — tanpa nilai bawaan
export const gradingSettingsSchema = z
  .object({
    minScore: z
      .number({ error: 'Nilai terendah wajib diisi dengan angka' })
      .min(0, 'Nilai terendah minimal 0')
      .max(1000, 'Nilai terendah maksimal 1000'),
    maxScore: z
      .number({ error: 'Nilai tertinggi wajib diisi dengan angka' })
      .min(1, 'Nilai tertinggi minimal 1')
      .max(1000, 'Nilai tertinggi maksimal 1000'),
    passingGrade: z
      .number({ error: 'Batas ketuntasan wajib diisi dengan angka' })
      .min(0, 'Batas ketuntasan minimal 0')
      .max(1000, 'Batas ketuntasan maksimal 1000'),
    enrichmentThreshold: z
      .number({ error: 'Ambang pengayaan harus berupa angka' })
      .min(0, 'Ambang pengayaan minimal 0')
      .max(1000, 'Ambang pengayaan maksimal 1000')
      .nullable()
      .optional()
      .default(null),
    remedialRule: z.enum(['ganti_nilai_awal', 'batas_maksimal'], {
      error: 'Aturan nilai remedial wajib dipilih',
    }),
    remedialMaxScore: z
      .number({ error: 'Nilai maksimal remedial harus berupa angka' })
      .min(0, 'Nilai maksimal remedial minimal 0')
      .max(1000, 'Nilai maksimal remedial maksimal 1000')
      .nullable(),
  })
  .refine((data) => data.maxScore > data.minScore, {
    message: 'Nilai tertinggi harus lebih besar dari nilai terendah',
    path: ['maxScore'],
  })
  .refine((data) => data.passingGrade >= data.minScore && data.passingGrade <= data.maxScore, {
    message: 'Batas ketuntasan harus berada di antara nilai terendah dan tertinggi',
    path: ['passingGrade'],
  })
  .refine(
    (data) => {
      if (data.enrichmentThreshold === null || data.enrichmentThreshold === undefined) {
        return true
      }
      return (
        data.enrichmentThreshold >= data.passingGrade && data.enrichmentThreshold <= data.maxScore
      )
    },
    {
      message: 'Ambang pengayaan harus berada di antara batas ketuntasan dan nilai tertinggi',
      path: ['enrichmentThreshold'],
    },
  )
  .refine(
    (data) => {
      if (data.remedialRule !== 'batas_maksimal') {
        return true
      }
      return (
        data.remedialMaxScore !== null &&
        data.remedialMaxScore >= data.minScore &&
        data.remedialMaxScore <= data.maxScore
      )
    },
    {
      message:
        'Nilai maksimal remedial wajib diisi dan harus berada di dalam rentang nilai yang ditetapkan',
      path: ['remedialMaxScore'],
    },
  )

export type GradingSettingsFormValues = z.infer<typeof gradingSettingsSchema>

// Skema pengaturan presensi (/pengaturan/presensi) — tanpa nilai bawaan
export const attendanceSettingsSchema = z.object({
  sickCountsAsPresent: z.boolean({ error: 'Pilih aturan apakah status Sakit dihitung hadir' }),
  excusedCountsAsPresent: z.boolean({ error: 'Pilih aturan apakah status Izin dihitung hadir' }),
})

export type AttendanceSettingsFormValues = z.infer<typeof attendanceSettingsSchema>

// Skema pengaturan unggah file seragam untuk Bank Materi & Perangkat Ajar (/pengaturan/unggah-file)
export const uploadSettingsSchema = z
  .object({
    uploadEnabled: z.boolean({ error: 'Pilih status aktif/nonaktif unggah file' }),
    uploadProvider: z.enum(UPLOAD_PROVIDER_PREFERENCES, {
      error: 'Pilihan penyedia penyimpanan tidak valid',
    }),
    uploadMaxSizeMb: z.coerce
      .number({ error: 'Batas ukuran file wajib berupa angka bulat' })
      .int('Batas ukuran file harus bilangan bulat (1–4 MB)')
      .min(MIN_UPLOAD_FILE_SIZE_MB, `Batas ukuran file minimal ${MIN_UPLOAD_FILE_SIZE_MB} MB`)
      .max(MAX_UPLOAD_FILE_SIZE_MB, `Batas ukuran file maksimal ${MAX_UPLOAD_FILE_SIZE_MB} MB`),
    uploadAllowedFormats: z
      .array(
        z.enum(UPLOAD_FORMAT_GROUP_KEYS, {
          error: 'Jenis format file tidak valid',
        }),
      )
      .transform((items) => Array.from(new Set(items))),
  })
  .superRefine((data, ctx) => {
    if (data.uploadEnabled && data.uploadAllowedFormats.length === 0) {
      ctx.addIssue({
        code: 'custom',
        message: 'Pilih minimal satu jenis file yang diizinkan saat unggah file diaktifkan',
        path: ['uploadAllowedFormats'],
      })
    }
  })

export type UploadSettingsFormValues = z.infer<typeof uploadSettingsSchema>

const DATE_STRING_REGEX = /^\d{4}-\d{2}-\d{2}$/

// Skema tambah & ubah tahun ajaran (/pengaturan/tahun-ajaran)
export const academicYearSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(4, 'Tahun ajaran minimal 4 karakter (contoh: 2025/2026)')
      .max(50, 'Tahun ajaran maksimal 50 karakter'),
    semester: z.enum(['ganjil', 'genap'], {
      error: 'Semester wajib dipilih',
    }),
    startDate: z
      .string()
      .trim()
      .refine((value) => value === '' || DATE_STRING_REGEX.test(value), {
        message: 'Format tanggal mulai tidak valid',
      }),
    endDate: z
      .string()
      .trim()
      .refine((value) => value === '' || DATE_STRING_REGEX.test(value), {
        message: 'Format tanggal selesai tidak valid',
      }),
    isActive: z.boolean(),
  })
  .refine(
    (data) => {
      if (!data.startDate || !data.endDate) return true
      return data.endDate >= data.startDate
    },
    {
      message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai',
      path: ['endDate'],
    },
  )

export type AcademicYearFormValues = z.infer<typeof academicYearSchema>

// Skema pencarian URL untuk tabel tahun ajaran
export const academicYearSearchSchema = createTableSearchSchema({
  sortBy: 'name',
  sortDir: 'desc',
  pageSize: 10,
})

export type AcademicYearSearchParams = z.infer<typeof academicYearSearchSchema>
