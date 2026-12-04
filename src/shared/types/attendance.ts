import type { ActiveAcademicYearSummary, ClassOptionDto } from './master-data'

// Tipe data bersama untuk halaman Rekap Presensi (/presensi)

export interface AttendanceRuleSummaryDto {
  configured: boolean
  sickCountsAsPresent: boolean | null
  excusedCountsAsPresent: boolean | null
}

export interface AttendanceAssignmentOptionDto {
  id: string
  classId: string
  className: string
  subjectCode: string
  subjectName: string
  teacherName: string
  label: string
}

export interface AttendanceRecapRowDto {
  rowKey: string
  studentId: string
  nisn: string
  studentName: string
  classId: string
  className: string
  subjectAssignmentId: string | null
  subjectCode: string | null
  subjectName: string
  teacherName: string | null
  presentCount: number
  sickCount: number
  excusedCount: number
  absentCount: number
  effectivePresentCount: number
  totalMeetings: number
  attendancePercentage: number
}

export interface AttendanceRecapTotalsDto {
  presentCount: number
  sickCount: number
  excusedCount: number
  absentCount: number
  effectivePresentCount: number
  totalMeetings: number
  attendancePercentage: number
}

export interface AttendanceRecapResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  attendanceRule: AttendanceRuleSummaryDto
  period: 'semester' | 'month'
  month: string
  isStudentView: boolean
  isHomeroomTeacher: boolean
  studentProfile: {
    id: string
    nisn: string
    name: string
    className: string | null
  } | null
  totals: AttendanceRecapTotalsDto
  items: AttendanceRecapRowDto[]
  total: number
  classes: ClassOptionDto[]
  assignments: AttendanceAssignmentOptionDto[]
}
