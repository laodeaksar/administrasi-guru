import { z } from 'zod'
import {
  CURRICULUM_PHASES,
  TEACHING_DOCUMENT_STATUSES,
  TEACHING_DOCUMENT_TYPES,
} from '@/shared/constants/teaching-document'
import { createTableSearchSchema } from './table-search'

// Satu sumber kebenaran validasi Zod untuk Perangkat Ajar (dipakai di layar dan server)

export const curriculumPhaseSchema = z.enum(CURRICULUM_PHASES, {
  error: 'Fase Kurikulum Merdeka wajib dipilih',
})

const PROSEM_WEEK_KEY_REGEX = /^\d{4}-(0[1-9]|1[0-2]):W[1-5]$/

// Satu baris Tujuan Pembelajaran (TP) pada dokumen CP & ATP
export const cpAtpObjectiveItemSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Kode TP wajib diisi (misalnya TP-1)')
    .max(30, 'Kode TP maksimal 30 karakter'),
  objective: z
    .string()
    .trim()
    .min(5, 'Rumusan Tujuan Pembelajaran minimal 5 karakter')
    .max(1000, 'Rumusan Tujuan Pembelajaran maksimal 1000 karakter'),
  jpAllocation: z.coerce
    .number({ error: 'Alokasi JP wajib berupa angka' })
    .int('Alokasi JP harus bilangan bulat')
    .min(1, 'Alokasi JP minimal 1 JP')
    .max(200, 'Alokasi JP maksimal 200 JP'),
  topicScope: z
    .string()
    .trim()
    .max(300, 'Lingkup materi maksimal 300 karakter')
    .optional()
    .default(''),
})

export type CpAtpObjectiveItem = z.infer<typeof cpAtpObjectiveItemSchema>

// Isi terstruktur Standar Kurikulum Merdeka untuk CP & ATP
export const cpAtpContentSchema = z.object({
  phase: curriculumPhaseSchema,
  element: z
    .string()
    .trim()
    .min(2, 'Elemen Capaian Pembelajaran minimal 2 karakter')
    .max(200, 'Elemen Capaian Pembelajaran maksimal 200 karakter'),
  cpStatement: z
    .string()
    .trim()
    .min(10, 'Rumusan Capaian Pembelajaran minimal 10 karakter')
    .max(4000, 'Rumusan Capaian Pembelajaran maksimal 4000 karakter'),
  learningObjectives: z
    .array(cpAtpObjectiveItemSchema)
    .min(1, 'Minimal harus ada 1 Tujuan Pembelajaran (TP) pada ATP')
    .max(50, 'Maksimal 50 Tujuan Pembelajaran per dokumen'),
  notes: z
    .string()
    .trim()
    .max(2000, 'Catatan penyesuaian maksimal 2000 karakter')
    .optional()
    .default(''),
})

export type CpAtpContent = z.infer<typeof cpAtpContentSchema>

// Isi terstruktur Standar Kurikulum Merdeka (Kemendikbudristek) untuk Modul Ajar
export const modulAjarContentSchema = z.object({
  // 1. Informasi Umum
  phase: curriculumPhaseSchema,
  jpAllocation: z.coerce
    .number({ error: 'Alokasi waktu (JP) wajib berupa angka' })
    .int('Alokasi waktu harus bilangan bulat')
    .min(1, 'Alokasi waktu minimal 1 JP')
    .max(200, 'Alokasi waktu maksimal 200 JP'),
  initialCompetency: z
    .string()
    .trim()
    .max(1500, 'Kompetensi awal maksimal 1500 karakter')
    .optional()
    .default(''),
  pancasilaProfile: z
    .array(z.string().trim().min(1).max(120))
    .max(10, 'Maksimal 10 dimensi Profil Pelajar Pancasila')
    .optional()
    .default([]),
  facilitiesAndInfrastructure: z
    .string()
    .trim()
    .max(1500, 'Sarana dan prasarana maksimal 1500 karakter')
    .optional()
    .default(''),
  targetStudents: z
    .string()
    .trim()
    .max(500, 'Target peserta didik maksimal 500 karakter')
    .optional()
    .default(''),
  learningModel: z
    .string()
    .trim()
    .max(300, 'Model pembelajaran maksimal 300 karakter')
    .optional()
    .default(''),

  // 2. Komponen Inti
  learningObjectives: z
    .string()
    .trim()
    .min(10, 'Tujuan pembelajaran minimal 10 karakter')
    .max(3000, 'Tujuan pembelajaran maksimal 3000 karakter'),
  meaningfulUnderstanding: z
    .string()
    .trim()
    .max(2000, 'Pemahaman bermakna maksimal 2000 karakter')
    .optional()
    .default(''),
  triggerQuestions: z
    .string()
    .trim()
    .max(2000, 'Pertanyaan pemantik maksimal 2000 karakter')
    .optional()
    .default(''),
  openingActivities: z
    .string()
    .trim()
    .min(5, 'Kegiatan pendahuluan minimal 5 karakter')
    .max(3000, 'Kegiatan pendahuluan maksimal 3000 karakter'),
  coreActivities: z
    .string()
    .trim()
    .min(10, 'Kegiatan inti minimal 10 karakter')
    .max(5000, 'Kegiatan inti maksimal 5000 karakter'),
  closingActivities: z
    .string()
    .trim()
    .min(5, 'Kegiatan penutup minimal 5 karakter')
    .max(3000, 'Kegiatan penutup maksimal 3000 karakter'),
  assessment: z
    .string()
    .trim()
    .min(5, 'Rencana asesmen minimal 5 karakter')
    .max(3000, 'Rencana asesmen maksimal 3000 karakter'),
  enrichmentAndRemedial: z
    .string()
    .trim()
    .max(2000, 'Pengayaan dan remedial maksimal 2000 karakter')
    .optional()
    .default(''),

  // 3. Lampiran teks (bahan bacaan, glosarium, daftar pustaka)
  appendixNotes: z
    .string()
    .trim()
    .max(3000, 'Ringkasan lampiran maksimal 3000 karakter')
    .optional()
    .default(''),
})

export type ModulAjarContent = z.infer<typeof modulAjarContentSchema>

// Satu baris unit / bab / TP pada Program Tahunan (Prota — Standar Kurikulum Merdeka)
export const protaItemSchema = z.object({
  semester: z.enum(['ganjil', 'genap'], {
    error: 'Semester wajib dipilih (Ganjil atau Genap)',
  }),
  code: z
    .string()
    .trim()
    .min(1, 'Kode unit/TP wajib diisi (misalnya ATP-1)')
    .max(30, 'Kode maksimal 30 karakter'),
  topic: z
    .string()
    .trim()
    .min(3, 'Materi pokok / Tujuan Pembelajaran minimal 3 karakter')
    .max(600, 'Materi pokok maksimal 600 karakter'),
  jpAllocation: z.coerce
    .number({ error: 'Alokasi JP wajib berupa angka' })
    .int('Alokasi JP harus bilangan bulat')
    .min(1, 'Alokasi JP minimal 1 JP')
    .max(200, 'Alokasi JP maksimal 200 JP'),
  notes: z
    .string()
    .trim()
    .max(300, 'Keterangan maksimal 300 karakter')
    .optional()
    .default(''),
})

export type ProtaItem = z.infer<typeof protaItemSchema>

// Isi terstruktur Standar Kurikulum Merdeka untuk Program Tahunan (Prota)
export const protaContentSchema = z.object({
  phase: curriculumPhaseSchema,
  jpPerWeek: z.coerce
    .number({ error: 'Alokasi JP per minggu wajib berupa angka' })
    .int('JP per minggu harus bilangan bulat')
    .min(1, 'JP per minggu minimal 1 JP')
    .max(40, 'JP per minggu maksimal 40 JP'),
  meetingsPerWeek: z.coerce
    .number({ error: 'Jumlah pertemuan per minggu wajib berupa angka' })
    .int('Pertemuan per minggu harus bilangan bulat')
    .min(1, 'Pertemuan per minggu minimal 1 kali')
    .max(10, 'Pertemuan per minggu maksimal 10 kali'),
  items: z
    .array(protaItemSchema)
    .min(1, 'Minimal harus ada 1 baris alokasi materi pada Prota')
    .max(60, 'Maksimal 60 baris materi per dokumen Prota'),
  notes: z
    .string()
    .trim()
    .max(2000, 'Catatan penyesuaian maksimal 2000 karakter')
    .optional()
    .default(''),
})

export type ProtaContent = z.infer<typeof protaContentSchema>

// Satu baris TP / materi pada Program Semester (Prosem — Standar Kurikulum Merdeka)
export const prosemItemSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Kode TP/materi wajib diisi (misalnya TP-1)')
    .max(30, 'Kode maksimal 30 karakter'),
  topic: z
    .string()
    .trim()
    .min(3, 'Tujuan Pembelajaran / Materi Pokok minimal 3 karakter')
    .max(600, 'Materi pokok maksimal 600 karakter'),
  jpAllocation: z.coerce
    .number({ error: 'Alokasi JP wajib berupa angka' })
    .int('Alokasi JP harus bilangan bulat')
    .min(1, 'Alokasi JP minimal 1 JP')
    .max(200, 'Alokasi JP maksimal 200 JP'),
  plannedMeetings: z.coerce
    .number({ error: 'Rencana jumlah pertemuan wajib berupa angka' })
    .int('Rencana pertemuan harus bilangan bulat')
    .min(1, 'Rencana pertemuan minimal 1 kali')
    .max(100, 'Rencana pertemuan maksimal 100 kali'),
  scheduledWeeks: z
    .array(
      z
        .string()
        .trim()
        .regex(PROSEM_WEEK_KEY_REGEX, 'Format minggu pelaksanaan tidak valid'),
    )
    .max(40, 'Maksimal 40 minggu per baris materi')
    .optional()
    .default([])
    .transform((items) => Array.from(new Set(items)).sort()),
  notes: z
    .string()
    .trim()
    .max(300, 'Keterangan maksimal 300 karakter')
    .optional()
    .default(''),
})

export type ProsemItem = z.infer<typeof prosemItemSchema>

// Isi terstruktur Standar Kurikulum Merdeka untuk Program Semester (Prosem)
export const prosemContentSchema = z.object({
  phase: curriculumPhaseSchema,
  semester: z.enum(['ganjil', 'genap'], {
    error: 'Semester wajib dipilih',
  }),
  jpPerWeek: z.coerce
    .number({ error: 'Alokasi JP per minggu wajib berupa angka' })
    .int('JP per minggu harus bilangan bulat')
    .min(1, 'JP per minggu minimal 1 JP')
    .max(40, 'JP per minggu maksimal 40 JP'),
  meetingsPerWeek: z.coerce
    .number({ error: 'Jumlah pertemuan per minggu wajib berupa angka' })
    .int('Pertemuan per minggu harus bilangan bulat')
    .min(1, 'Pertemuan per minggu minimal 1 kali')
    .max(10, 'Pertemuan per minggu maksimal 10 kali'),
  items: z
    .array(prosemItemSchema)
    .min(1, 'Minimal harus ada 1 baris materi/TP pada Prosem')
    .max(60, 'Maksimal 60 baris materi per dokumen Prosem'),
  notes: z
    .string()
    .trim()
    .max(2000, 'Catatan penyesuaian maksimal 2000 karakter')
    .optional()
    .default(''),
})

export type ProsemContent = z.infer<typeof prosemContentSchema>

// Payload buat / ubah Perangkat Ajar (Tahap A: cp_atp & modul_ajar; Tahap B: prota & prosem)
export const teachingDocumentPayloadSchema = z.discriminatedUnion('type', [
  z.object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
    type: z.literal(TEACHING_DOCUMENT_TYPES.CP_ATP),
    title: z
      .string()
      .trim()
      .min(3, 'Judul perangkat ajar minimal 3 karakter')
      .max(200, 'Judul perangkat ajar maksimal 200 karakter'),
    content: cpAtpContentSchema,
    removeAttachment: z.boolean().optional().default(false),
  }),
  z.object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
    type: z.literal(TEACHING_DOCUMENT_TYPES.MODUL_AJAR),
    title: z
      .string()
      .trim()
      .min(3, 'Judul perangkat ajar minimal 3 karakter')
      .max(200, 'Judul perangkat ajar maksimal 200 karakter'),
    content: modulAjarContentSchema,
    removeAttachment: z.boolean().optional().default(false),
  }),
  z.object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
    type: z.literal(TEACHING_DOCUMENT_TYPES.PROTA),
    title: z
      .string()
      .trim()
      .min(3, 'Judul Prota minimal 3 karakter')
      .max(200, 'Judul Prota maksimal 200 karakter'),
    content: protaContentSchema,
    removeAttachment: z.boolean().optional().default(false),
  }),
  z.object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar wajib dipilih'),
    type: z.literal(TEACHING_DOCUMENT_TYPES.PROSEM),
    title: z
      .string()
      .trim()
      .min(3, 'Judul Prosem minimal 3 karakter')
      .max(200, 'Judul Prosem maksimal 200 karakter'),
    content: prosemContentSchema,
    removeAttachment: z.boolean().optional().default(false),
  }),
])

export type TeachingDocumentPayload = z.infer<typeof teachingDocumentPayloadSchema>

// Payload review oleh Kepala Sekolah (setujui atau kembalikan ke draft)
export const reviewTeachingDocumentSchema = z
  .object({
    decision: z.enum(['approve', 'return_to_draft'], {
      error: 'Keputusan review tidak valid',
    }),
    reviewNotes: z
      .string()
      .trim()
      .max(2000, 'Catatan review maksimal 2000 karakter')
      .optional()
      .default(''),
  })
  .superRefine((data, ctx) => {
    if (data.decision === 'return_to_draft' && data.reviewNotes.trim().length < 3) {
      ctx.addIssue({
        code: 'custom',
        message: 'Tuliskan catatan revisi minimal 3 karakter saat mengembalikan ke draft',
        path: ['reviewNotes'],
      })
    }
  })

export type ReviewTeachingDocumentPayload = z.infer<typeof reviewTeachingDocumentSchema>

// Parameter URL untuk halaman daftar Perangkat Ajar (/perangkat-ajar)
export const teachingDocumentSearchSchema = createTableSearchSchema({
  sortBy: 'updatedAt',
  sortDir: 'desc',
  pageSize: 10,
}).extend({
  type: z
    .enum([
      'all',
      TEACHING_DOCUMENT_TYPES.CP_ATP,
      TEACHING_DOCUMENT_TYPES.MODUL_AJAR,
      TEACHING_DOCUMENT_TYPES.PROTA,
      TEACHING_DOCUMENT_TYPES.PROSEM,
    ])
    .optional()
    .default('all')
    .catch('all'),
  status: z
    .enum([
      'all',
      TEACHING_DOCUMENT_STATUSES.DRAFT,
      TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW,
      TEACHING_DOCUMENT_STATUSES.APPROVED,
    ])
    .optional()
    .default('all')
    .catch('all'),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
  teacherId: z.string().optional().default('all').catch('all'),
})

export type TeachingDocumentSearchParams = z.infer<typeof teachingDocumentSearchSchema>

// Parameter URL untuk halaman form buat/ubah Perangkat Ajar (/perangkat-ajar/form)
export const teachingDocumentFormSearchSchema = z.object({
  id: z.string().optional().default('').catch(''),
  type: z
    .enum([
      TEACHING_DOCUMENT_TYPES.CP_ATP,
      TEACHING_DOCUMENT_TYPES.MODUL_AJAR,
      TEACHING_DOCUMENT_TYPES.PROTA,
      TEACHING_DOCUMENT_TYPES.PROSEM,
    ])
    .optional()
    .default(TEACHING_DOCUMENT_TYPES.CP_ATP)
    .catch(TEACHING_DOCUMENT_TYPES.CP_ATP),
  assignmentId: z.string().optional().default('').catch(''),
  redirect: z.string().optional().default('').catch(''),
})

export type TeachingDocumentFormSearchParams = z.infer<typeof teachingDocumentFormSearchSchema>
