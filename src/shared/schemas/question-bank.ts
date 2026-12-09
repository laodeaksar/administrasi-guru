import { z } from 'zod'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  QUESTION_BANK_TABS,
  QUESTION_DIFFICULTY_VALUES,
  QUESTION_TYPE_VALUES,
} from '@/shared/constants/question-bank'
import { createTableSearchSchema } from './table-search'

// Satu sumber kebenaran validasi Zod untuk Bank Soal & Kisi-Kisi (dipakai di layar dan server)

export const questionTypeSchema = z.enum(QUESTION_TYPE_VALUES, {
  error: 'Jenis soal wajib dipilih (Pilihan Ganda atau Uraian)',
})

export const questionDifficultySchema = z.enum(QUESTION_DIFFICULTY_VALUES, {
  error: 'Tingkat kesulitan wajib dipilih (Mudah, Sedang, atau Sulit)',
})

export const multipleChoiceOptionLabelSchema = z.enum(MULTIPLE_CHOICE_OPTION_LABELS, {
  error: 'Label pilihan jawaban harus berupa huruf A sampai E',
})

export const questionOptionSchema = z.object({
  label: multipleChoiceOptionLabelSchema,
  text: z
    .string()
    .trim()
    .min(1, 'Isi pilihan jawaban tidak boleh kosong')
    .max(1000, 'Isi pilihan jawaban maksimal 1000 karakter'),
})

export type QuestionOptionInput = z.infer<typeof questionOptionSchema>

export const questionItemPayloadSchema = z
  .object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar (kelas & mata pelajaran) wajib dipilih'),
    teachingDocumentId: z
      .union([z.string().uuid('Referensi dokumen CP/ATP tidak valid'), z.literal(''), z.null()])
      .optional()
      .transform((val) => (val ? val : null)),
    learningObjectiveCode: z
      .string()
      .trim()
      .max(40, 'Kode TP maksimal 40 karakter')
      .optional()
      .default(''),
    learningObjective: z
      .string()
      .trim()
      .min(3, 'Tujuan Pembelajaran minimal 3 karakter')
      .max(1000, 'Tujuan Pembelajaran maksimal 1000 karakter'),
    questionType: questionTypeSchema,
    difficulty: questionDifficultySchema,
    questionText: z
      .string()
      .trim()
      .min(5, 'Isi soal minimal 5 karakter')
      .max(5000, 'Isi soal maksimal 5000 karakter'),
    options: z.array(questionOptionSchema).max(5, 'Maksimal 5 pilihan jawaban (A–E)').nullable().optional(),
    answerKey: z
      .string()
      .trim()
      .min(1, 'Kunci atau pedoman jawaban wajib diisi')
      .max(3000, 'Kunci atau pedoman jawaban maksimal 3000 karakter'),
    scoringRubric: z
      .string()
      .trim()
      .max(3000, 'Pedoman penskoran maksimal 3000 karakter')
      .optional()
      .default(''),
  })
  .superRefine((data, ctx) => {
    if (data.questionType === 'pilihan_ganda') {
      const options = data.options ?? []
      if (options.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['options'],
          message: 'Soal pilihan ganda minimal memiliki 2 pilihan jawaban (misalnya A dan B)',
        })
        return
      }

      const seenLabels = new Set<string>()
      for (let i = 0; i < options.length; i += 1) {
        const label = options[i].label
        if (seenLabels.has(label)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['options', i, 'label'],
            message: `Label pilihan ${label} tidak boleh ganda`,
          })
        }
        seenLabels.add(label)
      }

      const normalizedKey = data.answerKey.trim().toUpperCase()
      if (!seenLabels.has(normalizedKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['answerKey'],
          message: 'Kunci jawaban pilihan ganda harus sesuai salah satu huruf pilihan yang tersedia',
        })
      }
    } else if (data.questionType === 'uraian') {
      if (data.answerKey.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['answerKey'],
          message: 'Pedoman jawaban uraian minimal 3 karakter',
        })
      }
    }
  })

export type QuestionItemPayload = z.infer<typeof questionItemPayloadSchema>

// Satu baris butir soal di dalam dokumen Kisi-Kisi
export const blueprintItemInputSchema = z.object({
  questionItemId: z.string().uuid('Butir soal wajib dipilih'),
  questionNumber: z.coerce
    .number({ error: 'Nomor soal wajib berupa angka' })
    .int('Nomor soal harus bilangan bulat')
    .min(1, 'Nomor soal minimal 1')
    .max(200, 'Nomor soal maksimal 200'),
  indicator: z
    .string()
    .trim()
    .max(500, 'Indikator soal maksimal 500 karakter')
    .optional()
    .default(''),
  scoreWeight: z.coerce
    .number({ error: 'Bobot skor wajib berupa angka' })
    .int('Bobot skor harus bilangan bulat')
    .min(1, 'Bobot skor minimal 1')
    .max(100, 'Bobot skor maksimal 100')
    .default(1),
})

export type BlueprintItemInput = z.infer<typeof blueprintItemInputSchema>

// Payload simpan/ubah dokumen Kisi-Kisi
export const questionBlueprintPayloadSchema = z
  .object({
    subjectAssignmentId: z.string().uuid('Penugasan mengajar (kelas & mata pelajaran) wajib dipilih'),
    title: z
      .string()
      .trim()
      .min(3, 'Judul kisi-kisi minimal 3 karakter')
      .max(200, 'Judul kisi-kisi maksimal 200 karakter'),
    assessmentLabel: z
      .string()
      .trim()
      .max(120, 'Nama asesmen maksimal 120 karakter')
      .optional()
      .default(''),
    notes: z
      .string()
      .trim()
      .max(2000, 'Catatan kisi-kisi maksimal 2000 karakter')
      .optional()
      .default(''),
    items: z
      .array(blueprintItemInputSchema)
      .min(1, 'Pilih minimal 1 butir soal untuk menyusun kisi-kisi')
      .max(100, 'Maksimal 100 butir soal dalam satu kisi-kisi'),
  })
  .superRefine((data, ctx) => {
    const seenIds = new Set<string>()
    for (let i = 0; i < data.items.length; i += 1) {
      const id = data.items[i].questionItemId
      if (seenIds.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['items', i, 'questionItemId'],
          message: 'Butir soal yang sama tidak boleh dimasukkan dua kali dalam satu kisi-kisi',
        })
      }
      seenIds.add(id)
    }
  })

export type QuestionBlueprintPayload = z.infer<typeof questionBlueprintPayloadSchema>

// Parameter pencarian & filter di URL halaman /bank-soal (nilai tidak valid diganti nilai bawaan)
export const QUESTION_BANK_SORT_COLUMNS = [
  'updatedAt',
  'difficulty',
  'questionType',
  'learningObjective',
] as const

export const questionBankSearchSchema = createTableSearchSchema({
  sortBy: 'updatedAt',
  sortDir: 'desc',
  pageSize: 10,
}).extend({
  sortBy: z.enum(QUESTION_BANK_SORT_COLUMNS).optional().default('updatedAt').catch('updatedAt'),
  tab: z
    .enum([QUESTION_BANK_TABS.QUESTIONS, QUESTION_BANK_TABS.BLUEPRINTS])
    .optional()
    .default(QUESTION_BANK_TABS.QUESTIONS)
    .catch(QUESTION_BANK_TABS.QUESTIONS),
  subjectId: z.string().optional().default('all').catch('all'),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
  difficulty: z
    .enum(['all', ...QUESTION_DIFFICULTY_VALUES])
    .optional()
    .default('all')
    .catch('all'),
  questionType: z
    .enum(['all', ...QUESTION_TYPE_VALUES])
    .optional()
    .default('all')
    .catch('all'),
  learningObjective: z.string().max(300).optional().default('').catch(''),
  teacherId: z.string().optional().default('all').catch('all'),
})

export type QuestionBankSearchParams = z.infer<typeof questionBankSearchSchema>
