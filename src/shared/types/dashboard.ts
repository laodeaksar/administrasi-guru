import type { UserRole } from '@/shared/constants/roles'
import type { TeachingDocumentType } from '@/shared/constants/teaching-document'
import type { GradingRuleSummaryDto } from '@/shared/types/assessment'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { CalendarHolidayMarkerDto } from '@/shared/types/calendar'
import type { ActiveAcademicYearSummary } from '@/shared/types/master-data'

// Satu titik data pada grafik batang kehadiran (@tanstack/charts)
export interface DashboardAttendanceChartPointDto {
  id: string
  label: string
  subLabel: string
  attendancePercentage: number
  presentCount: number
  sickCount: number
  excusedCount: number
  absentCount: number
  totalMeetings: number
}

// Status ketercapaian materi satu penugasan mengajar (dihitung di server)
export type MaterialProgressStatus = 'unconfigured' | 'lagging' | 'on_track' | 'completed'

// Sumber target pertemuan yang dipakai menghitung progres ketercapaian materi
export type MaterialProgressTargetSource = 'prosem' | 'manual' | 'none'

// Satu baris & titik grafik progres ketercapaian materi per kelas-mapel
export interface MaterialProgressItemDto {
  subjectAssignmentId: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  label: string
  subLabel: string
  journalCount: number
  targetMeetings: number | null
  targetSource: MaterialProgressTargetSource
  manualTargetMeetings: number | null
  approvedProsemId: string | null
  approvedProsemTitle: string | null
  progressPercentage: number | null
  status: MaterialProgressStatus
  isLagging: boolean
}

// Satu baris jadwal mengajar hari ini untuk Dasbor Guru & Wali Kelas
export interface DashboardTodayScheduleItemDto {
  scheduleId: string
  subjectAssignmentId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  classId: string
  className: string
  subjectCode: string
  subjectName: string
  journalFilledToday: boolean
  todayJournalId: string | null
}

// Ringkasan satu Tugas Online terbit pada Dasbor Guru
export interface TeacherDashboardPublishedAssignmentDto {
  id: string
  title: string
  classId: string
  className: string
  subjectCode: string
  subjectName: string
  publishedAt: string | null
  dueAt: string | null
  totalStudents: number
  submittedCount: number
  gradedCount: number
  pendingGradingCount: number
  resultPublished: boolean
}

export interface TeacherDashboardOnlineAssignmentsDto {
  totalPublished: number
  totalDraft: number
  totalSubmittedAttempts: number
  totalPendingGradingAttempts: number
  publishedAssignments: TeacherDashboardPublishedAssignmentDto[]
}

// Ringkasan data Dasbor khusus Guru & Wali Kelas
export interface TeacherDashboardDataDto {
  totalAssignments: number
  todaySchedules: DashboardTodayScheduleItemDto[]
  homeroomClasses: Array<{ id: string; name: string }>
  attendanceChart: DashboardAttendanceChartPointDto[]
  averageAttendancePercentage: number | null
  materialProgress: MaterialProgressItemDto[]
  configuredTargetCount: number
  laggingAssignmentCount: number
  averageMaterialProgressPercentage: number | null
  onlineAssignments: TeacherDashboardOnlineAssignmentsDto
}

// Satu baris status kelengkapan administrasi per guru untuk Dasbor Kepala Sekolah
export interface TeacherCompletenessRowDto {
  teacherId: string
  teacherName: string
  teacherEmail: string
  teacherNip: string | null
  assignmentCount: number
  journalCount: number
  attendanceEntryCount: number
  assessmentCount: number
  scoreEntryCount: number
  hasJournal: boolean
  hasAttendance: boolean
  hasGrades: boolean
  isComplete: boolean
}

// Satu baris progres ketercapaian materi per guru pada Dasbor Kepala Sekolah (hanya baca)
export interface HeadmasterTeacherMaterialProgressRowDto {
  teacherId: string
  teacherName: string
  teacherEmail: string
  teacherNip: string | null
  assignmentCount: number
  configuredTargetCount: number
  totalJournals: number
  totalTargets: number
  averageProgressPercentage: number | null
  laggingAssignmentCount: number
  status: 'no_assignment' | 'unconfigured' | 'lagging' | 'on_track' | 'completed'
  isLagging: boolean
  assignments: MaterialProgressItemDto[]
}

export interface HeadmasterMaterialProgressSummaryDto {
  totalAssignments: number
  configuredAssignments: number
  laggingTeachersCount: number
  laggingAssignmentsCount: number
  averageProgressPercentage: number | null
  thresholdPercentage: number
}

// Ringkasan dokumen perangkat ajar yang menunggu review pada Dasbor Kepala Sekolah (Tahap E)
export interface HeadmasterPendingReviewDocumentDto {
  id: string
  title: string
  type: TeachingDocumentType
  teacherName: string
  className: string
  subjectCode: string
  subjectName: string
  submittedAt: string | null
}

export interface HeadmasterPendingReviewSummaryDto {
  waitingReviewCount: number
  draftCount: number
  approvedCount: number
  recentPendingDocuments: HeadmasterPendingReviewDocumentDto[]
}

// Ringkasan Tugas Online seluruh sekolah pada Dasbor Kepala Sekolah (hanya baca)
export interface HeadmasterDashboardAssignmentItemDto {
  id: string
  title: string
  teacherName: string
  className: string
  subjectCode: string
  subjectName: string
  dueAt: string | null
  publishedAt: string | null
  totalStudents: number
  submittedCount: number
  gradedCount: number
}

export interface HeadmasterOnlineAssignmentsSummaryDto {
  totalPublished: number
  totalDraft: number
  teachersWithPublishedCount: number
  totalSubmittedAttempts: number
  totalGradedAttempts: number
  recentPublishedAssignments: HeadmasterDashboardAssignmentItemDto[]
}

// Ringkasan data Dasbor khusus Kepala Sekolah
export interface HeadmasterDashboardDataDto {
  totalTeachers: number
  completeTeacherCount: number
  incompleteTeacherCount: number
  teacherCompleteness: {
    items: TeacherCompletenessRowDto[]
    total: number
  }
  attendanceChart: DashboardAttendanceChartPointDto[]
  averageAttendancePercentage: number | null
  materialProgressSummary: HeadmasterMaterialProgressSummaryDto
  teacherMaterialProgress: HeadmasterTeacherMaterialProgressRowDto[]
  pendingReviewSummary: HeadmasterPendingReviewSummaryDto
  onlineAssignmentsSummary: HeadmasterOnlineAssignmentsSummaryDto
}

// Ringkasan data Dasbor khusus Admin
export interface AdminDashboardDataDto {
  totalClasses: number
  activeStudents: number
  activeTeachers: number
  totalAssignments: number
  schoolProfileConfigured: boolean
  attendanceRuleConfigured: boolean
  gradingRuleConfigured: boolean
}

// Satu item tugas yang belum selesai dikerjakan pada Dasbor Siswa
export interface StudentDashboardPendingAssignmentDto {
  id: string
  title: string
  subjectCode: string
  subjectName: string
  teacherName: string
  attemptStatus: 'belum_mulai' | 'sedang_dikerjakan'
  openAt: string | null
  dueAt: string | null
  isNotOpenYet: boolean
  isNearDeadline: boolean
}

export interface StudentDashboardOnlineAssignmentsDto {
  totalPublished: number
  pendingCount: number
  nearDeadlineCount: number
  submittedCount: number
  gradedCount: number
  upcomingAssignments: StudentDashboardPendingAssignmentDto[]
}

// Ringkasan data Dasbor khusus Siswa (hanya data milik siswa tersebut)
export interface StudentDashboardDataDto {
  studentId: string
  nisn: string
  studentName: string
  className: string | null
  attendancePercentage: number | null
  totalAttendanceMeetings: number
  presentCount: number
  sickCount: number
  excusedCount: number
  absentCount: number
  gradedSubjectCount: number
  totalSubjectCount: number
  averageFinalScore: number | null
  onlineAssignments: StudentDashboardOnlineAssignmentsDto
}

// Respons utama endpoint GET /api/dasbor (berisi data sesuai peran pengguna yang sedang login)
export interface DashboardResponse {
  role: UserRole
  isHomeroomTeacher: boolean
  activeAcademicYear: ActiveAcademicYearSummary | null
  schoolName: string | null
  educationLevel: string | null
  period: 'semester' | 'month'
  month: string
  todayDate: string
  todayWeekday: number
  todayHolidays: CalendarHolidayMarkerDto[]
  attendanceRule: AttendanceRuleSummaryDto
  gradingRule: GradingRuleSummaryDto
  teacher?: TeacherDashboardDataDto
  headmaster?: HeadmasterDashboardDataDto
  admin?: AdminDashboardDataDto
  student?: StudentDashboardDataDto
}
