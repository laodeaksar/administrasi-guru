import type { SupervisionDocumentAggregateStatus } from '@/shared/constants/supervision'
import type {
  TeachingDocumentStatus,
  TeachingDocumentType,
} from '@/shared/constants/teaching-document'
import type { ActiveAcademicYearSummary, TeacherOptionDto } from './master-data'

// Tipe data bersama untuk fitur Supervisi Digital Kepala Sekolah (Tahap 3 — Tahap E)
// Tidak menyimpan skor atau nilai kinerja guru.

// Satu baris status kelengkapan administrasi per guru pada periode terpilih
export interface SupervisionTeacherRowDto {
  teacherId: string
  teacherName: string
  teacherEmail: string
  teacherNip: string | null
  assignmentCount: number
  // Ringkasan perangkat ajar (semester aktif): belum ada / draft / menunggu review / disetujui
  totalDocuments: number
  draftDocuments: number
  waitingReviewDocuments: number
  approvedDocuments: number
  documentStatus: SupervisionDocumentAggregateStatus
  // Aktivitas periode terpilih (semester aktif atau bulan)
  journalCount: number
  attendanceEntryCount: number
  assessmentCount: number
  scoreEntryCount: number
  hasJournal: boolean
  hasAttendance: boolean
  hasGrades: boolean
  hasApprovedDocument: boolean
  isComplete: boolean
}

// Satu baris dokumen perangkat ajar pada tab Antrean Review Supervisi
export interface SupervisionDocumentQueueItemDto {
  id: string
  subjectAssignmentId: string
  teacherId: string
  teacherName: string
  teacherNip: string | null
  classId: string
  className: string
  subjectCode: string
  subjectName: string
  type: TeachingDocumentType
  title: string
  status: TeachingDocumentStatus
  submittedAt: string | null
  reviewedAt: string | null
  reviewedByName: string | null
  reviewNotes: string | null
  reviewHistoryCount: number
  hasAttachment: boolean
  canReview: boolean
  updatedAt: string
}

export interface SupervisionSummaryDto {
  totalTeachers: number
  completeTeacherCount: number
  incompleteTeacherCount: number
  teachersWithoutDocumentsCount: number
  totalDocumentsCount: number
  draftDocumentsCount: number
  waitingReviewDocumentsCount: number
  approvedDocumentsCount: number
}

export interface SupervisionOverviewResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  period: 'semester' | 'month'
  month: string
  canReview: boolean
  isReadOnly: boolean
  summary: SupervisionSummaryDto
  teachers: {
    items: SupervisionTeacherRowDto[]
    total: number
  }
  documents: {
    items: SupervisionDocumentQueueItemDto[]
    total: number
  }
  teacherOptions: TeacherOptionDto[]
}
