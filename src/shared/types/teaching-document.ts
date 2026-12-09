import type {
  ActiveTeachingDocumentType,
  ProsemWeekSlot,
  TeachingDocumentStatus,
  TeachingDocumentType,
} from '../constants/teaching-document'
import type {
  CpAtpContent,
  ModulAjarContent,
  ProsemContent,
  ProtaContent,
} from '../schemas/teaching-document'
import type { SchoolDaysPerWeek } from '../constants/calendar'
import type { ActiveAcademicYearSummary, TeacherOptionDto } from './master-data'
import type { MaterialStorageInfoDto } from './material'

// Tipe data bersama untuk fitur Perangkat Ajar (Tahap A: CP/ATP & Modul Ajar; Tahap B: Prota & Prosem)

// Bantuan otomatis dari Jadwal Mengajar per penugasan (dapat disesuaikan guru di form Prota/Prosem)
export interface TeachingDocumentScheduleHintDto {
  hasSchedule: boolean
  meetingsPerWeek: number
  totalWeeklyMinutes: number
  suggestedJpPerWeek: number
  dayNumbers: number[]
  dayLabels: string[]
  effectiveMeetingsInActiveSemester: number | null
}

// Ringkasan satu slot minggu (W1–W5) pada bulan kalender akademik untuk kisi Prosem
export interface ProsemWeekCalendarSlotDto {
  weekNumber: ProsemWeekSlot
  key: string
  schoolDays: number
  holidayDays: number
  effectiveDays: number
  hasSchoolDays: boolean
  isFullHoliday: boolean
}

// Ringkasan hari efektif per bulan pada semester untuk acuan Prosem (dihitung otomatis di server)
export interface ProsemMonthCalendarDto {
  yearMonth: string
  label: string
  shortLabel: string
  totalSchoolDays: number
  holidayDays: number
  effectiveDays: number
  effectiveWeeks: number
  weeks: ProsemWeekCalendarSlotDto[]
}

// Ringkasan hari efektif satu semester dari Kalender Akademik + Tahun Ajaran (dihitung di server)
export interface TeachingDocumentSemesterCalendarDto {
  academicYearId: string
  academicYearName: string
  semester: 'ganjil' | 'genap'
  label: string
  startDate: string | null
  endDate: string | null
  hasDateRange: boolean
  schoolDaysPerWeek: SchoolDaysPerWeek
  totalSchoolDays: number | null
  holidayDaysCount: number
  nonLearningDaysCount: number
  effectiveDays: number | null
  effectiveWeeks: number | null
  months: ProsemMonthCalendarDto[]
}

export interface TeachingDocumentCalendarContextDto {
  schoolDaysPerWeek: SchoolDaysPerWeek
  activeSemester: TeachingDocumentSemesterCalendarDto | null
  schoolYearSemesters: TeachingDocumentSemesterCalendarDto[]
  defaultJpDurationMinutes: number
  educationLevel: string | null
}

export interface TeachingDocumentAssignmentOptionDto {
  id: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  label: string
  scheduleHint: TeachingDocumentScheduleHintDto
}

export interface TeachingDocumentOptionsResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  canManage: boolean
  canReview: boolean
  assignments: TeachingDocumentAssignmentOptionDto[]
  teachers: TeacherOptionDto[]
  storageInfo: MaterialStorageInfoDto
  calendarContext: TeachingDocumentCalendarContextDto
}

export interface TeachingDocumentAttachmentDto {
  fileName: string
  fileMimeType: string | null
  fileSizeBytes: number | null
  downloadUrl: string
}

export interface TeachingDocumentListItemDto {
  id: string
  subjectAssignmentId: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  type: TeachingDocumentType
  title: string
  status: TeachingDocumentStatus
  reviewNotes: string | null
  reviewedByName: string | null
  reviewedAt: string | null
  submittedAt: string | null
  attachment: TeachingDocumentAttachmentDto | null
  canEdit: boolean
  canDelete: boolean
  canSubmit: boolean
  canRecall: boolean
  canReview: boolean
  createdAt: string
  updatedAt: string
}

export interface TeachingDocumentListResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  items: TeachingDocumentListItemDto[]
  total: number
  summary: {
    draftCount: number
    waitingReviewCount: number
    approvedCount: number
  }
}

// Satu entri riwayat catatan supervisi / review Kepala Sekolah (dari tabel catatan_supervisi)
export type TeachingDocumentReviewAction = 'disetujui' | 'dikembalikan'

export interface TeachingDocumentReviewLogDto {
  id: string
  action: TeachingDocumentReviewAction
  notes: string | null
  reviewerName: string | null
  createdAt: string
}

export type TeachingDocumentDetailDto = TeachingDocumentListItemDto & {
  reviewHistory: TeachingDocumentReviewLogDto[]
} & (
    | {
        type: 'cp_atp'
        content: CpAtpContent
      }
    | {
        type: 'modul_ajar'
        content: ModulAjarContent
      }
    | {
        type: 'prota'
        content: ProtaContent
      }
    | {
        type: 'prosem'
        content: ProsemContent
      }
    | {
        type: Exclude<TeachingDocumentType, ActiveTeachingDocumentType>
        content: Record<string, unknown>
      }
  )

// Opsi Modul Ajar untuk tautan opsional di form Jurnal Mengajar
export interface JournalTeachingDocumentOptionDto {
  id: string
  title: string
  status: TeachingDocumentStatus
  phase: string | null
}
