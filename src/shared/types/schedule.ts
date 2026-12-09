import type { CalendarHolidayMarkerDto, WeekDayHolidayDto } from './calendar'
import type { ActiveAcademicYearSummary, ClassOptionDto, TeacherOptionDto } from './master-data'

// Tipe data bersama untuk modul Jadwal Mengajar

export interface TeachingScheduleDto {
  id: string
  subjectAssignmentId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  classId: string
  className: string
  classGradeLevel: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  createdAt: string
}

export interface TeachingScheduleListResponse {
  items: TeachingScheduleDto[]
  total: number
  activeAcademicYear: ActiveAcademicYearSummary | null
  todayDate: string
  todayWeekday: number
  todayHolidays: CalendarHolidayMarkerDto[]
  weekHolidays: WeekDayHolidayDto[]
}

export interface ScheduleAssignmentOptionDto {
  id: string
  classId: string
  className: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
  label: string
}

export interface ScheduleOptionsResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  assignments: ScheduleAssignmentOptionDto[]
  classes: ClassOptionDto[]
  teachers: TeacherOptionDto[]
}
