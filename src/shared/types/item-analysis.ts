import type {
  AnalysisDifficultyCategory,
  AnalysisDiscriminationCategory,
} from '@/shared/constants/item-analysis'
import type { FullAssignmentOptionDto } from './common'
import type { ActiveAcademicYearSummary } from './master-data'

// Tipe data bersama (DTO) untuk fitur Analisis Butir Soal, Remedial, dan Pengayaan (Tahap 3 — Tahap D)

export type AnalysisAssignmentOptionDto = FullAssignmentOptionDto

export interface AnalysisAssessmentOptionDto {
  id: string
  title: string
  date: string
  categoryName: string
  categoryType: string
  subjectAssignmentId: string
  classId: string
  className: string
  subjectName: string
  subjectCode: string
  teacherId: string
  teacherName: string
  passingThreshold: number | null
  analysisItemCount: number
  scoredStudentCount: number
}

export interface AnalysisBlueprintOptionDto {
  id: string
  subjectAssignmentId: string
  title: string
  assessmentLabel: string | null
  questionCount: number
}

export interface AnalysisOnlineAssignmentOptionDto {
  id: string
  title: string
  publishedAt: string | null
  dueAt: string | null
  subjectAssignmentId: string
  classId: string
  className: string
  subjectName: string
  subjectCode: string
  teacherId: string
  teacherName: string
  linkedAssessmentId: string | null
  linkedAssessmentTitle: string | null
  questionCount: number
  submittedStudentCount: number
  gradedStudentCount: number
}

export interface ItemAnalysisOptionsResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  canManage: boolean
  assignments: AnalysisAssignmentOptionDto[]
  assessments: AnalysisAssessmentOptionDto[]
  onlineAssignments: AnalysisOnlineAssignmentOptionDto[]
  settingsStatus: {
    gradingConfigured: boolean
    passingGrade: number | null
    enrichmentThreshold: number | null
    minScore: number | null
    maxScore: number | null
  }
}

export interface AnalysisItemDefinitionDto {
  id: string
  questionItemId: string | null
  questionNumber: number
  label: string
  maxScore: number
  learningObjective: string | null
  questionType: string | null
}

// Satu baris hasil perhitungan analisis untuk satu butir soal
export interface AnalyzedItemRowDto {
  id: string
  questionItemId: string | null
  questionNumber: number
  label: string
  learningObjective: string | null
  questionType: string | null
  maxScore: number
  respondentCount: number
  averageScore: number | null
  difficultyIndex: number | null
  difficultyCategory: AnalysisDifficultyCategory
  upperGroupAverage: number | null
  lowerGroupAverage: number | null
  discriminationIndex: number | null
  discriminationCategory: AnalysisDiscriminationCategory
}

export interface AnalysisMatrixStudentDto {
  studentId: string
  nisn: string
  studentName: string
  // Peta analysisItemId -> skor diperoleh (null jika belum diisi)
  scoresByItemId: Record<string, number | null>
  totalItemScore: number
  filledCount: number
}

export interface RemedialStudentRowDto {
  studentId: string
  nisn: string
  studentName: string
  initialScore: number
  remedialScore: number | null
  finalScore: number
  effectivePassingGrade: number
  gapToPassing: number
  status: 'perlu_remedial' | 'masih_belum_tuntas' | 'tuntas_setelah_remedial'
}

export interface EnrichmentStudentRowDto {
  studentId: string
  nisn: string
  studentName: string
  initialScore: number
  finalScore: number
  enrichmentThreshold: number
  marginAboveThreshold: number
}

export interface ItemAnalysisSummaryDto {
  totalItems: number
  totalStudentsInClass: number
  analyzedStudentCount: number
  upperGroupSize: number
  lowerGroupSize: number
  difficultyCounts: Record<AnalysisDifficultyCategory, number>
  discriminationCounts: Record<AnalysisDiscriminationCategory, number>
  remedialCount: number
  completedRemedialCount: number
  enrichmentCount: number
}

export interface AssessmentItemAnalysisResponse {
  assessment: AnalysisAssessmentOptionDto
  canManage: boolean
  effectivePassingGrade: number | null
  enrichmentThreshold: number | null
  gradingConfigured: boolean
  availableBlueprints: AnalysisBlueprintOptionDto[]
  items: AnalysisItemDefinitionDto[]
  analyzedItems: AnalyzedItemRowDto[]
  matrixStudents: AnalysisMatrixStudentDto[]
  remedialStudents: RemedialStudentRowDto[]
  enrichmentStudents: EnrichmentStudentRowDto[]
  summary: ItemAnalysisSummaryDto
}

export interface OnlineAssignmentItemAnalysisSummaryDto extends ItemAnalysisSummaryDto {
  submittedCount: number
  gradedCount: number
  pendingEssayCount: number
}

export interface OnlineAssignmentItemAnalysisResponse {
  onlineAssignment: AnalysisOnlineAssignmentOptionDto
  canManage: boolean
  effectivePassingGrade: number | null
  enrichmentThreshold: number | null
  gradingConfigured: boolean
  items: AnalysisItemDefinitionDto[]
  analyzedItems: AnalyzedItemRowDto[]
  remedialStudents: RemedialStudentRowDto[]
  enrichmentStudents: EnrichmentStudentRowDto[]
  summary: OnlineAssignmentItemAnalysisSummaryDto
}
