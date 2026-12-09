import type {
  MultipleChoiceOptionLabel,
  QuestionDifficulty,
  QuestionType,
} from '../constants/question-bank'
import type { ActiveAcademicYearSummary, TeacherOptionDto } from './master-data'

// Tipe data bersama (DTO) untuk fitur Bank Soal dan Kisi-Kisi (Tahap 3 — Tahap C)

export interface QuestionOptionDto {
  label: MultipleChoiceOptionLabel
  text: string
}

// Opsi Tujuan Pembelajaran yang diambil dari dokumen CP/ATP guru pada penugasan terkait
export interface CpAtpObjectiveOptionDto {
  teachingDocumentId: string
  documentTitle: string
  code: string
  objective: string
  topicScope: string
}

export interface QuestionBankAssignmentOptionDto {
  id: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  label: string
  cpAtpObjectives: CpAtpObjectiveOptionDto[]
}

export interface QuestionBankSubjectOptionDto {
  id: string
  code: string
  name: string
}

export interface QuestionBankOptionsResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  canManage: boolean
  assignments: QuestionBankAssignmentOptionDto[]
  subjects: QuestionBankSubjectOptionDto[]
  teachers: TeacherOptionDto[]
  learningObjectives: string[]
}

// Satu baris butir soal di Bank Soal
export interface QuestionItemDto {
  id: string
  subjectAssignmentId: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  teachingDocumentId: string | null
  teachingDocumentTitle: string | null
  learningObjectiveCode: string | null
  learningObjective: string
  questionType: QuestionType
  difficulty: QuestionDifficulty
  questionText: string
  options: QuestionOptionDto[] | null
  answerKey: string
  scoringRubric: string | null
  blueprintUsageCount: number
  createdAt: string
  updatedAt: string
}

export interface QuestionItemListResponse {
  items: QuestionItemDto[]
  total: number
  page: number
  pageSize: number
  activeAcademicYear: ActiveAcademicYearSummary | null
}

// Ringkasan sebaran Tujuan Pembelajaran pada satu Kisi-Kisi
export interface BlueprintObjectiveSummaryDto {
  learningObjectiveCode: string | null
  learningObjective: string
  totalQuestions: number
  totalScoreWeight: number
  easyCount: number
  mediumCount: number
  hardCount: number
  questionNumbers: number[]
}

// Ringkasan sebaran tingkat kesulitan pada satu Kisi-Kisi
export interface BlueprintDifficultySummaryDto {
  difficulty: QuestionDifficulty
  count: number
  percentage: number
}

// Ringkasan sebaran jenis soal pada satu Kisi-Kisi
export interface BlueprintTypeSummaryDto {
  questionType: QuestionType
  count: number
  percentage: number
}

export interface BlueprintSummaryDto {
  totalQuestions: number
  totalScoreWeight: number
  byDifficulty: BlueprintDifficultySummaryDto[]
  byType: BlueprintTypeSummaryDto[]
  byObjective: BlueprintObjectiveSummaryDto[]
}

// Satu baris soal di dalam detail Kisi-Kisi
export interface BlueprintItemDetailDto {
  id: string
  questionItemId: string
  questionNumber: number
  indicator: string | null
  scoreWeight: number
  learningObjectiveCode: string | null
  learningObjective: string
  questionType: QuestionType
  difficulty: QuestionDifficulty
  questionText: string
  options: QuestionOptionDto[] | null
  answerKey: string
}

// Satu baris daftar Kisi-Kisi
export interface QuestionBlueprintListItemDto {
  id: string
  subjectAssignmentId: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  title: string
  assessmentLabel: string | null
  notes: string | null
  questionCount: number
  totalScoreWeight: number
  easyCount: number
  mediumCount: number
  hardCount: number
  objectiveCount: number
  createdAt: string
  updatedAt: string
}

// Detail lengkap satu Kisi-Kisi beserta daftar soal dan ringkasan per TP & tingkat kesulitan
export interface QuestionBlueprintDetailDto extends QuestionBlueprintListItemDto {
  items: BlueprintItemDetailDto[]
  summary: BlueprintSummaryDto
}

export interface QuestionBlueprintListResponse {
  items: QuestionBlueprintListItemDto[]
  total: number
  page: number
  pageSize: number
  activeAcademicYear: ActiveAcademicYearSummary | null
}
