// Konstanta dan label Bahasa Indonesia untuk modul Tugas Online (Tahap 4 — Tahap A)

export const ONLINE_ASSIGNMENT_STATUS = {
  DRAFT: 'draft',
  PUBLISHED: 'terbit',
} as const

export type OnlineAssignmentStatus =
  (typeof ONLINE_ASSIGNMENT_STATUS)[keyof typeof ONLINE_ASSIGNMENT_STATUS]

export const ONLINE_ASSIGNMENT_STATUS_VALUES = [
  ONLINE_ASSIGNMENT_STATUS.DRAFT,
  ONLINE_ASSIGNMENT_STATUS.PUBLISHED,
] as const

export const ONLINE_ASSIGNMENT_STATUS_LABELS: Record<OnlineAssignmentStatus, string> = {
  draft: 'Draft',
  terbit: 'Terbit',
}

export const ONLINE_ASSIGNMENT_STATUS_DESCRIPTIONS: Record<OnlineAssignmentStatus, string> = {
  draft: 'Masih disusun oleh guru dan belum terlihat oleh siswa',
  terbit: 'Sudah diterbitkan ke kelas untuk dikerjakan siswa',
}

export const STUDENT_ATTEMPT_STATUS = {
  NOT_STARTED: 'belum_mulai',
  IN_PROGRESS: 'sedang_dikerjakan',
  SUBMITTED: 'dikumpulkan',
  GRADED: 'sudah_dinilai',
} as const

export type StudentAttemptStatus =
  (typeof STUDENT_ATTEMPT_STATUS)[keyof typeof STUDENT_ATTEMPT_STATUS]

export const STUDENT_ATTEMPT_STATUS_VALUES = [
  STUDENT_ATTEMPT_STATUS.NOT_STARTED,
  STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
  STUDENT_ATTEMPT_STATUS.SUBMITTED,
  STUDENT_ATTEMPT_STATUS.GRADED,
] as const

export const STUDENT_ATTEMPT_STATUS_LABELS: Record<StudentAttemptStatus, string> = {
  belum_mulai: 'Belum Mulai',
  sedang_dikerjakan: 'Sedang Dikerjakan',
  dikumpulkan: 'Dikumpulkan',
  sudah_dinilai: 'Sudah Dinilai',
}

export const DEFAULT_ASSIGNMENT_QUESTION_MAX_SCORE = 10
