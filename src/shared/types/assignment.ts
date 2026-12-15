import type { OnlineAssignmentStatus } from '@/shared/constants/assignment'
import type {
  MultipleChoiceOptionLabel,
  QuestionDifficulty,
  QuestionType,
} from '@/shared/constants/question-bank'

// Tipe data bersama (layar dan server) untuk modul Tugas Online (Tahap 4 — Tahap A)

export interface OnlineAssignmentOptionDto {
  id: string
  classId: string
  className: string
  gradeLevel: string
  subjectId: string
  subjectName: string
  subjectCode: string
  teacherId: string
  teacherName: string
  label: string
}

export interface OnlineAssignmentClassOptionDto {
  id: string
  name: string
  gradeLevel: string
}

export interface OnlineAssignmentTeacherOptionDto {
  id: string
  name: string
}

export interface OnlineAssignmentAssessmentOptionDto {
  id: string
  subjectAssignmentId: string
  title: string
  categoryName: string
  date: string
}

export interface OnlineAssignmentOptionsResponse {
  activeAcademicYear: {
    id: string
    name: string
    semester: string
  } | null
  canManage: boolean
  assignments: OnlineAssignmentOptionDto[]
  classes: OnlineAssignmentClassOptionDto[]
  teachers: OnlineAssignmentTeacherOptionDto[]
  assessments: OnlineAssignmentAssessmentOptionDto[]
}

export interface OnlineAssignmentQuestionOptionDto {
  label: MultipleChoiceOptionLabel
  text: string
}

export interface OnlineAssignmentQuestionDto {
  id: string
  questionItemId: string | null
  orderNumber: number
  questionType: QuestionType
  questionText: string
  options: OnlineAssignmentQuestionOptionDto[] | null
  answerKey: string
  scoringRubric: string | null
  maxScore: number
}

export interface OnlineAssignmentListItemDto {
  id: string
  subjectAssignmentId: string
  classId: string
  className: string
  gradeLevel: string
  subjectId: string
  subjectName: string
  subjectCode: string
  teacherId: string
  teacherName: string
  assessmentId: string | null
  assessmentTitle: string | null
  title: string
  instructions: string | null
  status: OnlineAssignmentStatus
  openAt: string | null
  dueAt: string | null
  publishedAt: string | null
  resultPublishedAt: string | null
  questionCount: number
  multipleChoiceCount: number
  essayCount: number
  totalMaxScore: number
  startedAttemptCount: number
  submittedAttemptCount: number
  isQuestionsLocked: boolean
  canManageItem?: boolean
  createdAt: string
  updatedAt: string
}

export interface OnlineAssignmentListResponse {
  items: OnlineAssignmentListItemDto[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface OnlineAssignmentDetailDto extends OnlineAssignmentListItemDto {
  questions: OnlineAssignmentQuestionDto[]
}

export interface AssignmentBankQuestionOptionDto {
  id: string
  subjectAssignmentId: string
  learningObjectiveCode: string | null
  learningObjective: string
  questionType: QuestionType
  difficulty: QuestionDifficulty
  questionText: string
  options: OnlineAssignmentQuestionOptionDto[] | null
  answerKey: string
  scoringRubric: string | null
}

export interface AssignmentBankQuestionListResponse {
  items: AssignmentBankQuestionOptionDto[]
}

// ============================================================================
// TIPE DATA TUGAS ONLINE SISWA (TAHAP B) — TANPA KUNCI JAWABAN & TANPA NILAI
// ============================================================================

export type StudentAssignmentAvailability = 'belum_dibuka' | 'tersedia' | 'lewat_tenggat'

export interface StudentAssignmentSubjectOptionDto {
  id: string
  name: string
  code: string
}

export interface StudentAssignmentListItemDto {
  id: string
  title: string
  instructions: string | null
  classId: string
  className: string
  subjectId: string
  subjectName: string
  subjectCode: string
  teacherName: string
  openAt: string | null
  dueAt: string | null
  publishedAt: string | null
  questionCount: number
  multipleChoiceCount: number
  essayCount: number
  totalMaxScore: number
  attemptStatus: import('@/shared/constants/assignment').StudentAttemptStatus
  answeredCount: number
  startedAt: string | null
  submittedAt: string | null
  availability: StudentAssignmentAvailability
  canWork: boolean
  // Nilai & status terbit hasil: totalScore HANYA diisi server jika hasil sudah diterbitkan guru
  resultPublished: boolean
  resultPublishedAt: string | null
  totalScore: number | null
}

export interface StudentAssignmentListResponse {
  activeAcademicYear: {
    id: string
    name: string
    semester: string
  } | null
  studentProfile: {
    id: string
    name: string
    nisn: string
    className: string | null
  } | null
  serverNow: string
  subjects: StudentAssignmentSubjectOptionDto[]
  summary: {
    total: number
    notStarted: number
    inProgress: number
    submitted: number
    graded: number
  }
  items: StudentAssignmentListItemDto[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

// Perhatian keamanan: answerKey, scoringRubric, awardedScore, dan teacherNotes HANYA diisi server
// ketika guru telah menerbitkan hasil penilaian (resultPublishedAt !== null).
export interface StudentAssignmentQuestionDto {
  id: string
  orderNumber: number
  questionType: QuestionType
  questionText: string
  options: OnlineAssignmentQuestionOptionDto[] | null
  maxScore: number
  selectedOption: MultipleChoiceOptionLabel | null
  answerText: string | null
  answerKey?: string | null
  scoringRubric?: string | null
  awardedScore?: number | null
  teacherNotes?: string | null
}

export interface StudentAssignmentWorkspaceDto {
  id: string
  title: string
  instructions: string | null
  className: string
  subjectName: string
  subjectCode: string
  teacherName: string
  openAt: string | null
  dueAt: string | null
  serverNow: string
  availability: StudentAssignmentAvailability
  attemptStatus: import('@/shared/constants/assignment').StudentAttemptStatus
  startedAt: string | null
  submittedAt: string | null
  lastSavedAt: string | null
  canEdit: boolean
  questionCount: number
  answeredCount: number
  totalMaxScore: number
  resultPublished: boolean
  resultPublishedAt: string | null
  totalScore: number | null
  earnedPoints: number | null
  passingGrade: number | null
  questions: StudentAssignmentQuestionDto[]
}

export interface StudentAssignmentDraftResponse {
  assignmentId: string
  attemptStatus: import('@/shared/constants/assignment').StudentAttemptStatus
  startedAt: string
  lastSavedAt: string
  answeredCount: number
  serverNow: string
}

export interface StudentAssignmentSubmitResponse {
  assignmentId: string
  attemptStatus: 'dikumpulkan' | 'sudah_dinilai'
  submittedAt: string
  answeredCount: number
  questionCount: number
  serverNow: string
}

// ============================================================================
// TIPE DATA PENILAIAN TUGAS ONLINE (TAHAP C — /tugas/$tugasId/pengerjaan)
// ============================================================================

export interface AssignmentGradingRuleDto {
  configured: boolean
  minScore: number | null
  maxScore: number | null
  passingGrade: number | null
}

export interface AssignmentSubmissionRowDto {
  studentId: string
  nisn: string
  studentName: string
  attemptId: string | null
  status: import('@/shared/constants/assignment').StudentAttemptStatus
  startedAt: string | null
  submittedAt: string | null
  answeredCount: number
  gradedEssayCount: number
  totalEssayCount: number
  earnedPoints: number | null
  totalScore: number | null
  existingAssessmentInitialScore: number | null
  existingAssessmentFinalScore: number | null
  isSyncedToAssessment: boolean
  hasManualConflict: boolean
}

export interface AssignmentSubmissionsResponse {
  assignment: OnlineAssignmentListItemDto
  canManage: boolean
  isHomeroomReadOnly: boolean
  gradingRule: AssignmentGradingRuleDto
  summary: {
    totalStudents: number
    notStartedCount: number
    inProgressCount: number
    submittedWaitingGradeCount: number
    gradedCount: number
    syncedCount: number
    conflictCount: number
    averageScore: number | null
  }
  items: AssignmentSubmissionRowDto[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export interface AssignmentAttemptQuestionAnswerDto {
  questionId: string
  orderNumber: number
  questionType: QuestionType
  questionText: string
  options: OnlineAssignmentQuestionOptionDto[] | null
  answerKey: string
  scoringRubric: string | null
  maxScore: number
  selectedOption: MultipleChoiceOptionLabel | null
  answerText: string | null
  score: number | null
  teacherNotes: string | null
  isCorrect: boolean | null
}

export interface AssignmentAttemptDetailDto {
  assignmentId: string
  assignmentTitle: string
  className: string
  subjectName: string
  canManage: boolean
  gradingRule: AssignmentGradingRuleDto
  attemptId: string
  studentId: string
  studentName: string
  nisn: string
  status: import('@/shared/constants/assignment').StudentAttemptStatus
  startedAt: string | null
  submittedAt: string | null
  earnedPoints: number
  totalMaxScore: number
  totalScore: number | null
  questions: AssignmentAttemptQuestionAnswerDto[]
}

export interface SyncAssessmentScoreConflictDto {
  studentId: string
  studentName: string
  existingInitialScore: number
  taskScore: number
}

export interface SyncAssessmentScoresResponse {
  assessmentId: string
  assessmentTitle: string
  syncedCount: number
  skippedCount: number
  overwrittenCount: number
}


