import type { AssessmentType, StudentGender } from '../constants/academic'
import type {
  AttendanceRecapRowDto,
  AttendanceRecapTotalsDto,
  AttendanceRuleSummaryDto,
} from './attendance'
import type { ActiveAcademicYearSummary, ClassOptionDto } from './master-data'
import type { RemedialRule } from './settings'

// Tipe data bersama untuk fitur Penilaian (Kategori, Asesmen, Nilai, Rekap) dan Kelas Perwalian

export interface GradingRuleSummaryDto {
  configured: boolean
  minScore: number | null
  maxScore: number | null
  passingGrade: number | null
  remedialRule: RemedialRule | null
  remedialMaxScore: number | null
}

export interface AssessmentAssignmentOptionDto {
  id: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  label: string
  categoryCount: number
  totalWeight: number
  isWeightComplete: boolean
}

export interface AssessmentCategoryDto {
  id: string
  subjectAssignmentId: string
  name: string
  type: AssessmentType
  weight: number
  assessmentCount: number
}

export interface AssessmentCategoriesResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  assignments: AssessmentAssignmentOptionDto[]
  selectedAssignment: AssessmentAssignmentOptionDto | null
  categories: AssessmentCategoryDto[]
  totalWeight: number
}

export interface AssessmentListItemDto {
  id: string
  subjectAssignmentId: string
  categoryId: string
  categoryName: string
  categoryType: AssessmentType
  categoryWeight: number
  classId: string
  className: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  title: string
  date: string
  passingThreshold: number | null
  scoredCount: number
  totalStudents: number
  averageScore: number | null
  // Nilai khusus saat dilihat oleh Siswa (diisi hanya untuk siswa yang sedang masuk)
  studentInitialScore: number | null
  studentRemedialScore: number | null
  studentFinalScore: number | null
  studentIsPassed: boolean | null
  studentNotes: string | null
}

export interface StudentScoreRowDto {
  studentId: string
  nisn: string
  studentName: string
  gender: StudentGender
  initialScore: number | null
  remedialScore: number | null
  finalScore: number | null
  isPassed: boolean | null
  notes: string
}

export interface AssessmentDetailResponse {
  activeAcademicYear: ActiveAcademicYearSummary
  gradingRule: GradingRuleSummaryDto
  canEdit: boolean
  assessment: AssessmentListItemDto
  scores: StudentScoreRowDto[]
}

export interface GradeRecapCategoryScoreDto {
  categoryId: string
  categoryName: string
  categoryType: AssessmentType
  weight: number
  averageScore: number | null
  gradedAssessments: number
}

export interface GradeRecapRowDto {
  rowKey: string
  studentId: string
  nisn: string
  studentName: string
  classId: string
  className: string
  subjectAssignmentId: string
  subjectCode: string
  subjectName: string
  teacherName: string
  categoryScores: GradeRecapCategoryScoreDto[]
  finalScore: number | null
  isPassed: boolean | null
  gradedCategoryCount: number
  totalCategoryCount: number
  totalWeight: number
  isWeightComplete: boolean
}

export interface GradeOverviewResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  gradingRule: GradingRuleSummaryDto
  tab: 'assessments' | 'recap'
  isStudentView: boolean
  studentProfile: {
    id: string
    nisn: string
    name: string
    className: string | null
  } | null
  classes: ClassOptionDto[]
  assignments: AssessmentAssignmentOptionDto[]
  categories: AssessmentCategoryDto[]
  assessments: {
    items: AssessmentListItemDto[]
    total: number
  }
  recap: {
    items: GradeRecapRowDto[]
    total: number
  }
}

export interface HomeroomClassSummaryDto {
  id: string
  name: string
  gradeLevel: string
  studentCount: number
  subjectCount: number
}

export interface HomeroomClassResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  homeroomClasses: HomeroomClassSummaryDto[]
  selectedClass: HomeroomClassSummaryDto | null
  tab: 'grades' | 'attendance'
  period: 'semester' | 'month'
  month: string
  gradingRule: GradingRuleSummaryDto
  attendanceRule: AttendanceRuleSummaryDto
  assignments: AssessmentAssignmentOptionDto[]
  gradeRecap: {
    items: GradeRecapRowDto[]
    total: number
  }
  attendanceRecap: {
    items: AttendanceRecapRowDto[]
    total: number
    totals: AttendanceRecapTotalsDto
  }
}
