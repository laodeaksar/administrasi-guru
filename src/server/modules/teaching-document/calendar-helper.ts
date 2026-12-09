import { calculateEffectiveSchoolDays } from '@/server/modules/calendar/service'
import {
  type AcademicCalendarEventType,
  DEFAULT_SCHOOL_DAYS_PER_WEEK,
  isHolidayCalendarType,
  normalizeSchoolDaysPerWeek,
  type SchoolDaysPerWeek,
} from '@/shared/constants/calendar'
import { PROSEM_WEEK_SLOTS, type ProsemWeekSlot } from '@/shared/constants/teaching-document'
import type {
  ProsemMonthCalendarDto,
  ProsemWeekCalendarSlotDto,
  TeachingDocumentScheduleHintDto,
  TeachingDocumentSemesterCalendarDto,
} from '@/shared/types/teaching-document'

// Nama bulan ringkas & lengkap Bahasa Indonesia untuk tampilan kisi kalender Prosem
const INDONESIAN_MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const

const INDONESIAN_WEEKDAY_LABELS: Record<number, string> = {
  1: 'Senin',
  2: 'Selasa',
  3: 'Rabu',
  4: 'Kamis',
  5: 'Jumat',
  6: 'Sabtu',
  7: 'Minggu',
}

function parseIsoDateUtc(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function formatUtcDateIso(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getIsoWeekdayFromUtcDate(date: Date): number {
  const jsDay = date.getUTCDay()
  return jsDay === 0 ? 7 : jsDay
}

function parseTimeToMinutes(rawTime: string): number | null {
  const parts = rawTime.trim().split(':')
  if (parts.length < 2) return null
  const hours = Number(parts[0])
  const minutes = Number(parts[1])
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null
  return hours * 60 + minutes
}

function collectHolidayDatesInRange(params: {
  startDate: string
  endDate: string
  events: ReadonlyArray<{
    startDate: string
    endDate: string
    type: AcademicCalendarEventType
  }>
  schoolDaysPerWeek?: SchoolDaysPerWeek
}): Set<string> {
  const holidayDates = new Set<string>()
  const { startDate, endDate, events } = params
  const schoolDaysPerWeek = normalizeSchoolDaysPerWeek(params.schoolDaysPerWeek)

  for (const event of events) {
    if (!isHolidayCalendarType(event.type)) {
      continue
    }
    const effectiveStart = event.startDate < startDate ? startDate : event.startDate
    const effectiveEnd = event.endDate > endDate ? endDate : event.endDate
    if (effectiveEnd < effectiveStart) {
      continue
    }

    const cursor = parseIsoDateUtc(effectiveStart)
    const endMs = parseIsoDateUtc(effectiveEnd).getTime()
    while (cursor.getTime() <= endMs) {
      const weekday = getIsoWeekdayFromUtcDate(cursor)
      if (weekday >= 1 && weekday <= schoolDaysPerWeek) {
        holidayDates.add(formatUtcDateIso(cursor))
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }
  }

  return holidayDates
}

// Menghitung rincian hari & minggu efektif per semester dan per bulan dari Kalender Akademik (100% di server)
export function buildSemesterCalendarBreakdown(params: {
  academicYear: {
    id: string
    name: string
    semester: 'ganjil' | 'genap'
    startDate: string | null
    endDate: string | null
    isActive: boolean
  }
  events: ReadonlyArray<{
    startDate: string
    endDate: string
    type: AcademicCalendarEventType
  }>
  schoolDaysPerWeek?: SchoolDaysPerWeek
}): TeachingDocumentSemesterCalendarDto {
  const { academicYear, events } = params
  const schoolDaysPerWeek = normalizeSchoolDaysPerWeek(params.schoolDaysPerWeek)
  const semesterLabel = academicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'
  const fullLabel = `${academicYear.name} — Semester ${semesterLabel}`

  const summary = calculateEffectiveSchoolDays({
    academicYear: {
      id: academicYear.id,
      name: academicYear.name,
      semester: academicYear.semester,
      label: fullLabel,
      startDate: academicYear.startDate,
      endDate: academicYear.endDate,
      isActive: academicYear.isActive,
    },
    events,
    schoolDaysPerWeek,
  })

  const effectiveWeeks =
    summary.effectiveDays !== null
      ? Math.round((summary.effectiveDays / schoolDaysPerWeek) * 10) / 10
      : null

  if (!summary.hasDateRange || !academicYear.startDate || !academicYear.endDate) {
    return {
      academicYearId: academicYear.id,
      academicYearName: academicYear.name,
      semester: academicYear.semester,
      label: fullLabel,
      startDate: academicYear.startDate,
      endDate: academicYear.endDate,
      hasDateRange: false,
      schoolDaysPerWeek,
      totalSchoolDays: null,
      holidayDaysCount: summary.holidayDaysCount,
      nonLearningDaysCount: summary.nonLearningDaysCount,
      effectiveDays: null,
      effectiveWeeks: null,
      months: [],
    }
  }

  const holidayDates = collectHolidayDatesInRange({
    startDate: academicYear.startDate,
    endDate: academicYear.endDate,
    events,
    schoolDaysPerWeek,
  })

  const monthAccumulator = new Map<
    string,
    {
      year: number
      monthIndex: number
      totalSchoolDays: number
      holidayDays: number
      weeks: Map<ProsemWeekSlot, { schoolDays: number; holidayDays: number }>
    }
  >()

  const cursor = parseIsoDateUtc(academicYear.startDate)
  const endMs = parseIsoDateUtc(academicYear.endDate).getTime()

  while (cursor.getTime() <= endMs) {
    const year = cursor.getUTCFullYear()
    const monthIndex = cursor.getUTCMonth()
    const dayOfMonth = cursor.getUTCDate()
    const yearMonth = `${year}-${String(monthIndex + 1).padStart(2, '0')}`

    let monthBucket = monthAccumulator.get(yearMonth)
    if (!monthBucket) {
      const weekMap = new Map<ProsemWeekSlot, { schoolDays: number; holidayDays: number }>()
      for (const slot of PROSEM_WEEK_SLOTS) {
        weekMap.set(slot, { schoolDays: 0, holidayDays: 0 })
      }
      monthBucket = {
        year,
        monthIndex,
        totalSchoolDays: 0,
        holidayDays: 0,
        weeks: weekMap,
      }
      monthAccumulator.set(yearMonth, monthBucket)
    }

    const weekday = getIsoWeekdayFromUtcDate(cursor)
    if (weekday >= 1 && weekday <= schoolDaysPerWeek) {
      const isoDate = formatUtcDateIso(cursor)
      const isHoliday = holidayDates.has(isoDate)
      const weekNumber = Math.min(5, Math.floor((dayOfMonth - 1) / 7) + 1) as ProsemWeekSlot
      const weekBucket = monthBucket.weeks.get(weekNumber)

      monthBucket.totalSchoolDays += 1
      if (weekBucket) {
        weekBucket.schoolDays += 1
      }
      if (isHoliday) {
        monthBucket.holidayDays += 1
        if (weekBucket) {
          weekBucket.holidayDays += 1
        }
      }
    }

    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  const months: ProsemMonthCalendarDto[] = Array.from(monthAccumulator.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([yearMonth, bucket]) => {
      const effectiveDays = Math.max(0, bucket.totalSchoolDays - bucket.holidayDays)
      const monthEffectiveWeeks = Math.round((effectiveDays / schoolDaysPerWeek) * 10) / 10
      const shortName = INDONESIAN_MONTH_SHORT[bucket.monthIndex] ?? yearMonth.slice(5)

      const weeks: ProsemWeekCalendarSlotDto[] = PROSEM_WEEK_SLOTS.map((weekNumber) => {
        const stats = bucket.weeks.get(weekNumber) ?? { schoolDays: 0, holidayDays: 0 }
        const weekEffectiveDays = Math.max(0, stats.schoolDays - stats.holidayDays)
        return {
          weekNumber,
          key: `${yearMonth}:W${weekNumber}`,
          schoolDays: stats.schoolDays,
          holidayDays: stats.holidayDays,
          effectiveDays: weekEffectiveDays,
          hasSchoolDays: stats.schoolDays > 0,
          isFullHoliday: stats.schoolDays > 0 && weekEffectiveDays === 0,
        }
      })

      return {
        yearMonth,
        label: `${shortName} ${bucket.year}`,
        shortLabel: shortName,
        totalSchoolDays: bucket.totalSchoolDays,
        holidayDays: bucket.holidayDays,
        effectiveDays,
        effectiveWeeks: monthEffectiveWeeks,
        weeks,
      }
    })

  return {
    academicYearId: academicYear.id,
    academicYearName: academicYear.name,
    semester: academicYear.semester,
    label: fullLabel,
    startDate: academicYear.startDate,
    endDate: academicYear.endDate,
    hasDateRange: true,
    schoolDaysPerWeek,
    totalSchoolDays: summary.totalSchoolDays,
    holidayDaysCount: summary.holidayDaysCount,
    nonLearningDaysCount: summary.nonLearningDaysCount,
    effectiveDays: summary.effectiveDays,
    effectiveWeeks,
    months,
  }
}

// Menghitung jumlah pertemuan efektif sesuai hari Jadwal Mengajar guru dalam 1 semester (dikurangi libur kalender)
export function countEffectiveScheduledMeetings(params: {
  startDate: string | null
  endDate: string | null
  events: ReadonlyArray<{
    startDate: string
    endDate: string
    type: AcademicCalendarEventType
  }>
  slotWeekdays: ReadonlyArray<number>
  schoolDaysPerWeek?: SchoolDaysPerWeek
}): number | null {
  const { startDate, endDate, events, slotWeekdays } = params
  const schoolDaysPerWeek = normalizeSchoolDaysPerWeek(
    params.schoolDaysPerWeek ?? DEFAULT_SCHOOL_DAYS_PER_WEEK,
  )
  if (!startDate || !endDate || endDate < startDate || slotWeekdays.length === 0) {
    return null
  }

  const slotsPerWeekday = new Map<number, number>()
  for (const weekday of slotWeekdays) {
    if (weekday >= 1 && weekday <= schoolDaysPerWeek) {
      slotsPerWeekday.set(weekday, (slotsPerWeekday.get(weekday) ?? 0) + 1)
    }
  }
  if (slotsPerWeekday.size === 0) {
    return null
  }

  const holidayDates = collectHolidayDatesInRange({
    startDate,
    endDate,
    events,
    schoolDaysPerWeek,
  })
  const cursor = parseIsoDateUtc(startDate)
  const endMs = parseIsoDateUtc(endDate).getTime()
  let effectiveSessions = 0

  while (cursor.getTime() <= endMs) {
    const weekday = getIsoWeekdayFromUtcDate(cursor)
    const sessionsOnDay = slotsPerWeekday.get(weekday) ?? 0
    if (sessionsOnDay > 0) {
      const isoDate = formatUtcDateIso(cursor)
      if (!holidayDates.has(isoDate)) {
        effectiveSessions += sessionsOnDay
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return effectiveSessions
}

// Menghitung saran JP/minggu & pertemuan/minggu otomatis dari Jadwal Mengajar yang sudah ada
export function computeAssignmentScheduleHint(params: {
  slots: ReadonlyArray<{
    dayOfWeek: number
    startTime: string
    endTime: string
  }>
  jpDurationMinutes: number
  activeSemesterRange: {
    startDate: string | null
    endDate: string | null
    events: ReadonlyArray<{
      startDate: string
      endDate: string
      type: AcademicCalendarEventType
    }>
  } | null
  schoolDaysPerWeek?: SchoolDaysPerWeek
}): TeachingDocumentScheduleHintDto {
  const { slots, jpDurationMinutes, activeSemesterRange } = params
  const schoolDaysPerWeek = normalizeSchoolDaysPerWeek(params.schoolDaysPerWeek)
  if (slots.length === 0) {
    return {
      hasSchedule: false,
      meetingsPerWeek: 0,
      totalWeeklyMinutes: 0,
      suggestedJpPerWeek: 0,
      dayNumbers: [],
      dayLabels: [],
      effectiveMeetingsInActiveSemester: null,
    }
  }

  let totalWeeklyMinutes = 0
  const weekdaySet = new Set<number>()
  const slotWeekdays: number[] = []

  for (const slot of slots) {
    slotWeekdays.push(slot.dayOfWeek)
    weekdaySet.add(slot.dayOfWeek)
    const startMin = parseTimeToMinutes(slot.startTime)
    const endMin = parseTimeToMinutes(slot.endTime)
    if (startMin !== null && endMin !== null && endMin > startMin) {
      totalWeeklyMinutes += endMin - startMin
    }
  }

  const dayNumbers = Array.from(weekdaySet).sort((a, b) => a - b)
  const dayLabels = dayNumbers.map((day) => INDONESIAN_WEEKDAY_LABELS[day] ?? `Hari ${day}`)
  const safeJpMinutes = jpDurationMinutes > 0 ? jpDurationMinutes : 40
  const suggestedJpPerWeek =
    totalWeeklyMinutes > 0
      ? Math.max(1, Math.min(40, Math.round(totalWeeklyMinutes / safeJpMinutes)))
      : Math.max(1, slots.length * 2)

  const effectiveMeetingsInActiveSemester = activeSemesterRange
    ? countEffectiveScheduledMeetings({
        startDate: activeSemesterRange.startDate,
        endDate: activeSemesterRange.endDate,
        events: activeSemesterRange.events,
        slotWeekdays,
        schoolDaysPerWeek,
      })
    : null

  return {
    hasSchedule: true,
    meetingsPerWeek: slots.length,
    totalWeeklyMinutes,
    suggestedJpPerWeek,
    dayNumbers,
    dayLabels,
    effectiveMeetingsInActiveSemester,
  }
}

// Mengekstrak total rencana pertemuan dari dokumen Prosem yang sudah disetujui untuk target Dasbor Progres
export function extractProsemPlannedMeetings(content: unknown): number | null {
  if (!content || typeof content !== 'object') {
    return null
  }
  const items = (content as { items?: unknown }).items
  if (!Array.isArray(items) || items.length === 0) {
    return null
  }

  let total = 0
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const planned = Number((item as { plannedMeetings?: unknown }).plannedMeetings)
    if (Number.isInteger(planned) && planned > 0) {
      total += planned
    }
  }

  return total > 0 ? total : null
}
