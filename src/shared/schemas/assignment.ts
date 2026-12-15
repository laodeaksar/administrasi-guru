import { z } from 'zod'
import {
  ONLINE_ASSIGNMENT_STATUS,
  ONLINE_ASSIGNMENT_STATUS_VALUES,
} from '@/shared/constants/assignment'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  QUESTION_TYPE_VALUES,
} from '@/shared/constants/question-bank'
import { createTableSearchSchema } from './table-search'

// Satu sumber kebenaran validasi Zod untuk modul Tugas Online (dipakai di layar dan server)

const optionLabelSchema = z.enum(MULTIPLE_CHOICE_OPTION_LABELS, {
  error: 'Label pilihan jawaban harus huruf A sampai E',
})

export const onlineAssignmentQuestionOptionSchema = z.object({
  label: optionLabelSchema,
  text: z
    .string()
    .trim()
    .min(1, 'Isi pilihan jawaban tidak boleh kosong')
    .max(1000, 'Isi pilihan jawaban maksimal 1000 karakter'),
})

export type OnlineAssignmentQuestionOptionInput = z.infer<
  typeof onlineAssignmentQuestionOptionSchema
>

export const onlineAssignmentQuestionInputSchema = z
  .object({
    id: z.string().uuid().optional().nullable(),
    questionItemId: z
      .union([z.string().uuid('Referensi butir soal tidak valid'), z.literal(''), z.null()])
      .optional()
      .transform((val) => (val ? val : null)),
    questionType: z.enum(QUESTION_TYPE_VALUES, {
      error: 'Jenis soal wajib dipilih (Pilihan Ganda atau Uraian)',
    }),
    questionText: z
      .string()
      .trim()
      .min(5, 'Isi soal minimal 5 karakter')
      .max(5000, 'Isi soal maksimal 5000 karakter'),
    options: z
      .array(onlineAssignmentQuestionOptionSchema)
      .max(5, 'Maksimal 5 pilihan jawaban (A–E)')
      .nullable()
      .optional(),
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
    maxScore: z.coerce
      .number({ error: 'Skor maksimal wajib berupa angka' })
      .gt(0, 'Skor maksimal harus lebih dari 0')
      .max(1000, 'Skor maksimal paling besar 1000')
      .transform((val) => Number(val.toFixed(2))),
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

export type OnlineAssignmentQuestionInput = z.infer<typeof onlineAssignmentQuestionInputSchema>

const optionalIsoDateTimeSchema = z
  .union([z.string().trim(), z.null()])
  .optional()
  .transform((val) => {
    if (!val) return null
    return val
  })
  .refine(
    (val) => {
      if (val === null) return true
      const parsed = Date.parse(val)
      return !Number.isNaN(parsed)
    },
    { message: 'Format tanggal dan jam tidak valid' },
  )

// Payload simpan / ubah Tugas Online (Draft maupun Terbit)
export const onlineAssignmentPayloadSchema = z
  .object({
    subjectAssignmentId: z
      .string()
      .uuid('Penugasan mengajar (kelas & mata pelajaran) wajib dipilih'),
    assessmentId: z
      .union([z.string().uuid('Referensi asesmen tidak valid'), z.literal(''), z.null()])
      .optional()
      .transform((val) => (val ? val : null)),
    title: z
      .string()
      .trim()
      .min(3, 'Judul tugas minimal 3 karakter')
      .max(200, 'Judul tugas maksimal 200 karakter'),
    instructions: z
      .string()
      .trim()
      .max(3000, 'Petunjuk pengerjaan maksimal 3000 karakter')
      .optional()
      .default(''),
    status: z
      .enum(ONLINE_ASSIGNMENT_STATUS_VALUES, {
        error: 'Status tugas tidak valid (Draft atau Terbit)',
      })
      .default(ONLINE_ASSIGNMENT_STATUS.DRAFT),
    openAt: optionalIsoDateTimeSchema,
    dueAt: optionalIsoDateTimeSchema,
    questions: z
      .array(onlineAssignmentQuestionInputSchema)
      .max(100, 'Maksimal 100 soal dalam satu tugas'),
  })
  .superRefine((data, ctx) => {
    if (data.openAt && data.dueAt) {
      const openTime = Date.parse(data.openAt)
      const dueTime = Date.parse(data.dueAt)
      if (!Number.isNaN(openTime) && !Number.isNaN(dueTime) && dueTime <= openTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dueAt'],
          message: 'Tenggat pengumpulan harus lebih akhir dari waktu buka tugas',
        })
      }
    }

    if (data.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED) {
      if (data.questions.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['questions'],
          message: 'Tugas yang diterbitkan wajib memiliki minimal 1 soal',
        })
      }
      if (!data.dueAt) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dueAt'],
          message: 'Tenggat pengumpulan wajib diisi sebelum tugas diterbitkan',
        })
      }
    }
  })

export type OnlineAssignmentPayload = z.infer<typeof onlineAssignmentPayloadSchema>

// Parameter URL halaman daftar /tugas (nilai tidak valid otomatis diganti nilai bawaan)
export const ONLINE_ASSIGNMENT_SORT_COLUMNS = ['updatedAt', 'title', 'dueAt', 'status'] as const

export const onlineAssignmentSearchSchema = createTableSearchSchema({
  sortBy: 'updatedAt',
  sortDir: 'desc',
  pageSize: 10,
}).extend({
  sortBy: z.enum(ONLINE_ASSIGNMENT_SORT_COLUMNS).optional().default('updatedAt').catch('updatedAt'),
  status: z
    .enum(['all', ...ONLINE_ASSIGNMENT_STATUS_VALUES])
    .optional()
    .default('all')
    .catch('all'),
  classId: z.string().optional().default('all').catch('all'),
  subjectAssignmentId: z.string().optional().default('all').catch('all'),
  teacherId: z.string().optional().default('all').catch('all'),
})

export type OnlineAssignmentSearchParams = z.infer<typeof onlineAssignmentSearchSchema>

// Parameter URL halaman formulir /tugas/form
export const onlineAssignmentFormSearchSchema = z.object({
  id: z.string().optional().catch(undefined),
  subjectAssignmentId: z.string().optional().catch(undefined),
  redirect: z.string().optional().catch(undefined),
})

export type OnlineAssignmentFormSearchParams = z.infer<typeof onlineAssignmentFormSearchSchema>

// ============================================================================
// VALIDASI ZOD TUGAS ONLINE SISWA (TAHAP B — /tugas-saya & /api/tugas-saya)
// ============================================================================

export const STUDENT_ASSIGNMENT_SORT_COLUMNS = ['dueAt', 'title', 'publishedAt'] as const

export const studentAssignmentSearchSchema = createTableSearchSchema({
  sortBy: 'dueAt',
  sortDir: 'asc',
  pageSize: 10,
}).extend({
  sortBy: z.enum(STUDENT_ASSIGNMENT_SORT_COLUMNS).optional().default('dueAt').catch('dueAt'),
  status: z
    .enum(['all', 'belum_mulai', 'sedang_dikerjakan', 'dikumpulkan', 'sudah_dinilai'])
    .optional()
    .default('all')
    .catch('all'),
  subjectId: z.string().optional().default('all').catch('all'),
})

export type StudentAssignmentSearchParams = z.infer<typeof studentAssignmentSearchSchema>

export const studentAssignmentWorkSearchSchema = z.object({
  redirect: z.string().optional().catch(undefined),
})

export type StudentAssignmentWorkSearchParams = z.infer<typeof studentAssignmentWorkSearchSchema>

export const studentAssignmentAnswerInputSchema = z.object({
  questionId: z.string().uuid('ID soal tidak valid'),
  selectedOption: z
    .union([optionLabelSchema, z.literal(''), z.null()])
    .optional()
    .transform((val) => (val ? val : null)),
  answerText: z
    .union([z.string().max(10000, 'Jawaban uraian maksimal 10.000 karakter'), z.null()])
    .optional()
    .transform((val) => (val !== undefined ? val : null)),
})

export type StudentAssignmentAnswerInput = z.infer<typeof studentAssignmentAnswerInputSchema>

export const studentAssignmentDraftPayloadSchema = z.object({
  answers: z
    .array(studentAssignmentAnswerInputSchema)
    .max(100, 'Jumlah jawaban melebihi batas soal'),
})

export type StudentAssignmentDraftPayload = z.infer<typeof studentAssignmentDraftPayloadSchema>

export const studentAssignmentSubmitPayloadSchema = z.object({
  answers: z
    .array(studentAssignmentAnswerInputSchema)
    .max(100, 'Jumlah jawaban melebihi batas soal')
    .optional(),
})

export type StudentAssignmentSubmitPayload = z.infer<typeof studentAssignmentSubmitPayloadSchema>

// ============================================================================
// VALIDASI ZOD PENILAIAN TUGAS ONLINE (TAHAP C — /tugas/$tugasId/pengerjaan)
// ============================================================================

export const ASSIGNMENT_SUBMISSIONS_SORT_COLUMNS = [
  'studentName',
  'status',
  'submittedAt',
  'totalScore',
] as const

export const assignmentSubmissionsSearchSchema = createTableSearchSchema({
  sortBy: 'studentName',
  sortDir: 'asc',
  pageSize: 20,
}).extend({
  sortBy: z
    .enum(ASSIGNMENT_SUBMISSIONS_SORT_COLUMNS)
    .optional()
    .default('studentName')
    .catch('studentName'),
  status: z
    .enum(['all', 'belum_mulai', 'sedang_dikerjakan', 'dikumpulkan', 'sudah_dinilai'])
    .optional()
    .default('all')
    .catch('all'),
  redirect: z.string().optional().catch(undefined),
})

export type AssignmentSubmissionsSearchParams = z.infer<typeof assignmentSubmissionsSearchSchema>

export const gradeAttemptItemInputSchema = z.object({
  questionId: z.string().uuid('ID soal tidak valid'),
  score: z.coerce
    .number({ error: 'Skor harus berupa angka' })
    .min(0, 'Skor tidak boleh kurang dari 0')
    .max(1000, 'Skor melebihi batas maksimal')
    .transform((val) => Number(val.toFixed(2))),
  teacherNotes: z
    .string()
    .trim()
    .max(1000, 'Catatan guru maksimal 1000 karakter')
    .optional()
    .default(''),
})

export type GradeAttemptItemInput = z.infer<typeof gradeAttemptItemInputSchema>

export const gradeAttemptPayloadSchema = z.object({
  items: z
    .array(gradeAttemptItemInputSchema)
    .min(1, 'Minimal satu penilaian soal wajib dikirim')
    .max(100, 'Jumlah penilaian melebihi batas soal'),
})

export type GradeAttemptPayload = z.infer<typeof gradeAttemptPayloadSchema>

export const syncAssessmentScoresPayloadSchema = z.object({
  overwriteExisting: z.boolean().default(false),
  studentIds: z.array(z.string().uuid()).max(200).optional(),
})

export type SyncAssessmentScoresPayload = z.infer<typeof syncAssessmentScoresPayloadSchema>


