import { z } from 'zod'
import {
  ANALYSIS_DIFFICULTY_CATEGORIES,
  ANALYSIS_DISCRIMINATION_CATEGORIES,
  ITEM_ANALYSIS_SOURCES,
  ITEM_ANALYSIS_TABS,
} from '@/shared/constants/item-analysis'
import { createTableSearchSchema } from './table-search'

// Validasi Zod tunggal (layar & server) untuk Analisis Butir Soal, Remedial, dan Pengayaan

export const analysisItemInputSchema = z.object({
  id: z.string().uuid('ID butir analisis tidak valid').optional(),
  questionItemId: z
    .union([z.string().uuid('Referensi butir soal tidak valid'), z.literal(''), z.null()])
    .optional()
    .transform((val) => (val ? val : null)),
  questionNumber: z.coerce
    .number({ error: 'Nomor soal wajib berupa angka' })
    .int('Nomor soal harus bilangan bulat')
    .min(1, 'Nomor soal minimal 1')
    .max(200, 'Nomor soal maksimal 200'),
  label: z
    .string()
    .trim()
    .max(255, 'Label butir maksimal 255 karakter')
    .optional()
    .default(''),
  maxScore: z.coerce
    .number({ error: 'Skor maksimal wajib berupa angka' })
    .gt(0, 'Skor maksimal harus lebih dari 0')
    .max(1000, 'Skor maksimal paling besar 1000'),
})

export type AnalysisItemInput = z.infer<typeof analysisItemInputSchema>

export const configureAnalysisItemsPayloadSchema = z
  .object({
    items: z
      .array(analysisItemInputSchema)
      .min(1, 'Tambahkan minimal 1 butir soal untuk dianalisis')
      .max(150, 'Maksimal 150 butir soal dalam satu asesmen'),
  })
  .superRefine((data, ctx) => {
    const seenNumbers = new Set<number>()
    for (let i = 0; i < data.items.length; i += 1) {
      const num = data.items[i].questionNumber
      if (seenNumbers.has(num)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['items', i, 'questionNumber'],
          message: `Nomor soal ${num} tidak boleh ganda`,
        })
      }
      seenNumbers.add(num)
    }
  })

export type ConfigureAnalysisItemsPayload = z.infer<typeof configureAnalysisItemsPayloadSchema>

export const importBlueprintAnalysisPayloadSchema = z.object({
  blueprintId: z.string().uuid('Kisi-kisi yang akan diimpor wajib dipilih'),
})

export type ImportBlueprintAnalysisPayload = z.infer<typeof importBlueprintAnalysisPayloadSchema>

export const studentItemScoreInputSchema = z.object({
  analysisItemId: z.string().uuid('Butir analisis tidak valid'),
  studentId: z.string().uuid('Data siswa tidak valid'),
  score: z
    .union([
      z.coerce
        .number({ error: 'Skor butir harus berupa angka' })
        .min(0, 'Skor butir tidak boleh negatif')
        .max(1000, 'Skor butir maksimal 1000'),
      z.null(),
    ]),
})

export type StudentItemScoreInput = z.infer<typeof studentItemScoreInputSchema>

export const saveItemScoresPayloadSchema = z.object({
  scores: z
    .array(studentItemScoreInputSchema)
    .max(15000, 'Jumlah entri skor melebihi batas dalam satu pengiriman'),
})

export type SaveItemScoresPayload = z.infer<typeof saveItemScoresPayloadSchema>

export const ITEM_ANALYSIS_SORT_COLUMNS = [
  'questionNumber',
  'maxScore',
  'averageScore',
  'difficultyIndex',
  'discriminationIndex',
] as const

export const itemAnalysisSearchSchema = createTableSearchSchema({
  sortBy: 'questionNumber',
  sortDir: 'asc',
  pageSize: 20,
}).extend({
  sortBy: z
    .enum(ITEM_ANALYSIS_SORT_COLUMNS)
    .optional()
    .default('questionNumber')
    .catch('questionNumber'),
  tab: z
    .enum([
      ITEM_ANALYSIS_TABS.ANALYSIS,
      ITEM_ANALYSIS_TABS.REMEDIAL,
      ITEM_ANALYSIS_TABS.ENRICHMENT,
    ])
    .optional()
    .default(ITEM_ANALYSIS_TABS.ANALYSIS)
    .catch(ITEM_ANALYSIS_TABS.ANALYSIS),
  source: z
    .enum([ITEM_ANALYSIS_SOURCES.ASSESSMENT, ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT])
    .optional()
    .default(ITEM_ANALYSIS_SOURCES.ASSESSMENT)
    .catch(ITEM_ANALYSIS_SOURCES.ASSESSMENT),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
  assessmentId: z.string().optional().default('').catch(''),
  onlineAssignmentId: z.string().optional().default('').catch(''),
  difficultyCategory: z
    .enum(['all', ...ANALYSIS_DIFFICULTY_CATEGORIES])
    .optional()
    .default('all')
    .catch('all'),
  discriminationCategory: z
    .enum(['all', ...ANALYSIS_DISCRIMINATION_CATEGORIES])
    .optional()
    .default('all')
    .catch('all'),
})

export type ItemAnalysisSearchParams = z.infer<typeof itemAnalysisSearchSchema>
