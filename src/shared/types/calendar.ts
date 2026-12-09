import type {
  AcademicCalendarEventType,
  SchoolDaysPerWeek,
} from '@/shared/constants/calendar'
import type { AcademicSemester } from '@/shared/types/settings'

// Tipe data bersama untuk fitur Kalender Akademik

export interface CalendarAcademicYearOptionDto {
  id: string
  name: string
  semester: AcademicSemester
  label: string
  startDate: string | null
  endDate: string | null
  isActive: boolean
}

export interface AcademicCalendarEventDto {
  id: string
  academicYearId: string
  academicYearLabel: string
  startDate: string
  endDate: string
  type: AcademicCalendarEventType
  description: string
  reducesEffectiveDays: boolean
  weekdayCount: number
  createdAt: string
  updatedAt: string
}

// Penanda ringkas hari libur/agenda yang dipakai pada jadwal, dasbor, dan peringatan jurnal
export interface CalendarHolidayMarkerDto {
  id: string
  startDate: string
  endDate: string
  type: AcademicCalendarEventType
  description: string
}

// Penanda hari libur per hari dalam minggu berjalan untuk /jadwal-mengajar
export interface WeekDayHolidayDto {
  dayOfWeek: number
  date: string
  holidays: CalendarHolidayMarkerDto[]
}

// Ringkasan perhitungan hari efektif per semester (dihitung di server mengikuti pengaturan 5/6 hari sekolah)
export interface EffectiveDaysSummaryDto {
  academicYearId: string
  academicYearLabel: string
  startDate: string | null
  endDate: string | null
  hasDateRange: boolean
  schoolDaysPerWeek: SchoolDaysPerWeek
  totalSchoolDays: number | null
  holidayDaysCount: number
  effectiveDays: number | null
  nationalHolidayDaysCount: number
  schoolHolidayDaysCount: number
  nonLearningDaysCount: number
  totalEvents: number
}

// Respons halaman baca-saja (/kalender-akademik)
export interface AcademicCalendarOverviewResponse {
  schoolDaysPerWeek: SchoolDaysPerWeek
  selectedAcademicYear: CalendarAcademicYearOptionDto | null
  academicYears: CalendarAcademicYearOptionDto[]
  effectiveDaysSummary: EffectiveDaysSummaryDto | null
  events: AcademicCalendarEventDto[]
  todayDate: string
  todayHolidays: CalendarHolidayMarkerDto[]
}

// Respons halaman kelola Admin (/pengaturan/kalender-akademik)
export interface AdminCalendarListResponse {
  schoolDaysPerWeek: SchoolDaysPerWeek
  items: AcademicCalendarEventDto[]
  total: number
  selectedAcademicYear: CalendarAcademicYearOptionDto | null
  academicYears: CalendarAcademicYearOptionDto[]
  effectiveDaysSummary: EffectiveDaysSummaryDto | null
}
