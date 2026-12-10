import type { AttendanceStatus } from '../constants/academic'
import type { SchoolDaysPerWeek } from '../constants/calendar'
import type { CalendarHolidayMarkerDto } from './calendar'
import type { ActiveAcademicYearSummary, ClassOptionDto, TeacherOptionDto } from './master-data'
import type { JournalTeachingDocumentOptionDto } from './teaching-document'

// Tipe data bersama untuk fitur Jurnal Mengajar & Presensi per pertemuan

export interface JournalAssignmentOptionDto {
  id: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  label: string
}

export interface JournalScheduleSlotOptionDto {
  scheduleId: string
  subjectAssignmentId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  className: string
  subjectName: string
  label: string
}

export interface JournalOptionsResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  assignments: JournalAssignmentOptionDto[]
  teacherSchedules: JournalScheduleSlotOptionDto[]
  classes: ClassOptionDto[]
  teachers: TeacherOptionDto[]
}

export interface JournalAttendanceSummaryDto {
  present: number
  sick: number
  excused: number
  absent: number
  total: number
}

export interface TeachingJournalListItemDto {
  id: string
  subjectAssignmentId: string
  date: string
  meetingNumber: number
  topic: string
  incidentNotes: string | null
  reflection: string | null
  teachingDocumentId: string | null
  teachingDocumentTitle: string | null
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  attendanceSummary: JournalAttendanceSummaryDto
  createdAt: string
  updatedAt: string
}

export interface TeachingJournalListResponse {
  items: TeachingJournalListItemDto[]
  total: number
  activeAcademicYear: ActiveAcademicYearSummary | null
}

export interface StudentAttendanceRowDto {
  studentId: string
  nisn: string
  studentName: string
  gender: 'L' | 'P'
  status: AttendanceStatus
  notes: string
}

export interface JournalPreparationResponse {
  mode: 'create' | 'edit'
  activeAcademicYear: ActiveAcademicYearSummary
  assignment: JournalAssignmentOptionDto
  date: string
  journalId: string | null
  meetingNumber: number
  topic: string
  incidentNotes: string
  reflection: string
  teachingDocumentId: string | null
  availableModules: JournalTeachingDocumentOptionDto[]
  holidaysOnDate: CalendarHolidayMarkerDto[]
  schoolDaysPerWeek: SchoolDaysPerWeek
  attendances: StudentAttendanceRowDto[]
}

export interface TeachingJournalDetailDto extends TeachingJournalListItemDto {
  attendances: StudentAttendanceRowDto[]
}
