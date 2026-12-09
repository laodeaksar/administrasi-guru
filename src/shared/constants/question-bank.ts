// Konstanta bersama untuk fitur Bank Soal dan Kisi-Kisi (Tahap 3 — Tahap C)

export const QUESTION_TYPES = {
  MULTIPLE_CHOICE: 'pilihan_ganda',
  ESSAY: 'uraian',
} as const

export type QuestionType = (typeof QUESTION_TYPES)[keyof typeof QUESTION_TYPES]

export const QUESTION_TYPE_VALUES = [
  QUESTION_TYPES.MULTIPLE_CHOICE,
  QUESTION_TYPES.ESSAY,
] as const

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  pilihan_ganda: 'Pilihan Ganda',
  uraian: 'Uraian',
}

export const QUESTION_TYPE_OPTIONS: ReadonlyArray<{ value: QuestionType; label: string }> = [
  { value: QUESTION_TYPES.MULTIPLE_CHOICE, label: 'Pilihan Ganda' },
  { value: QUESTION_TYPES.ESSAY, label: 'Uraian' },
]

export const QUESTION_DIFFICULTIES = {
  EASY: 'mudah',
  MEDIUM: 'sedang',
  HARD: 'sulit',
} as const

export type QuestionDifficulty =
  (typeof QUESTION_DIFFICULTIES)[keyof typeof QUESTION_DIFFICULTIES]

export const QUESTION_DIFFICULTY_VALUES = [
  QUESTION_DIFFICULTIES.EASY,
  QUESTION_DIFFICULTIES.MEDIUM,
  QUESTION_DIFFICULTIES.HARD,
] as const

export const QUESTION_DIFFICULTY_LABELS: Record<QuestionDifficulty, string> = {
  mudah: 'Mudah',
  sedang: 'Sedang',
  sulit: 'Sulit',
}

export const QUESTION_DIFFICULTY_OPTIONS: ReadonlyArray<{
  value: QuestionDifficulty
  label: string
}> = [
  { value: QUESTION_DIFFICULTIES.EASY, label: 'Mudah' },
  { value: QUESTION_DIFFICULTIES.MEDIUM, label: 'Sedang' },
  { value: QUESTION_DIFFICULTIES.HARD, label: 'Sulit' },
]

export const MULTIPLE_CHOICE_OPTION_LABELS = ['A', 'B', 'C', 'D', 'E'] as const

export type MultipleChoiceOptionLabel = (typeof MULTIPLE_CHOICE_OPTION_LABELS)[number]

export const QUESTION_BANK_TABS = {
  QUESTIONS: 'soal',
  BLUEPRINTS: 'kisi-kisi',
} as const

export type QuestionBankTab = (typeof QUESTION_BANK_TABS)[keyof typeof QUESTION_BANK_TABS]
