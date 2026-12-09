import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import { academicCalendar, academicYears } from '@/server/db/schema'
import { getSchoolDaysPerWeek } from '@/server/modules/settings/service'
import {
  type AcademicCalendarEventType,
  CALENDAR_EVENT_TYPES,
  DEFAULT_SCHOOL_DAYS_PER_WEEK,
  isHolidayCalendarType,
  normalizeSchoolDaysPerWeek,
  type SchoolDaysPerWeek,
} from '@/shared/constants/calendar'
import type {
  AcademicCalendarPayload,
  AdminCalendarSearchParams,
  CalendarViewSearchParams,
} from '@/shared/schemas/calendar'
import type {
  AcademicCalendarEventDto,
  AcademicCalendarOverviewResponse,
  AdminCalendarListResponse,
  CalendarAcademicYearOptionDto,
  CalendarHolidayMarkerDto,
  EffectiveDaysSummaryDto,
  WeekDayHolidayDto,
} from '@/shared/types/calendar'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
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

// Mendapatkan tanggal hari ini (YYYY-MM-DD) dan nomor hari ISO (1=Senin..7=Minggu)
export function getTodayCalendarInfo(): { todayDate: string; todayWeekday: number } {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const jsDay = now.getDay()
  return {
    todayDate: `${year}-${month}-${day}`,
    todayWeekday: jsDay === 0 ? 7 : jsDay,
  }
}

// Menghitung jumlah hari sekolah (5 hari Senin–Jumat atau 6 hari Senin–Sabtu) dalam rentang tanggal inklusif [startDate, endDate]
export function countSchoolWeekdaysInRange(
  startDate: string,
  endDate: string,
  schoolDaysPerWeek: SchoolDaysPerWeek = DEFAULT_SCHOOL_DAYS_PER_WEEK,
): number {
  if (!startDate || !endDate || endDate < startDate) {
    return 0
  }
  const normalizedDays = normalizeSchoolDaysPerWeek(schoolDaysPerWeek)
  const cursor = parseIsoDateUtc(startDate)
  const endMs = parseIsoDateUtc(endDate).getTime()
  let count = 0

  while (cursor.getTime() <= endMs) {
    const weekday = getIsoWeekdayFromUtcDate(cursor)
    if (weekday >= 1 && weekday <= normalizedDays) {
      count += 1
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }

  return count
}

function collectSchoolWeekdaysInRange(
  startDate: string,
  endDate: string,
  targetSet: Set<string>,
  schoolDaysPerWeek: SchoolDaysPerWeek = DEFAULT_SCHOOL_DAYS_PER_WEEK,
): void {
  if (!startDate || !endDate || endDate < startDate) {
    return
  }
  const normalizedDays = normalizeSchoolDaysPerWeek(schoolDaysPerWeek)
  const cursor = parseIsoDateUtc(startDate)
  const endMs = parseIsoDateUtc(endDate).getTime()

  while (cursor.getTime() <= endMs) {
    const weekday = getIsoWeekdayFromUtcDate(cursor)
    if (weekday >= 1 && weekday <= normalizedDays) {
      targetSet.add(formatUtcDateIso(cursor))
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  }
}

// Menghitung hari efektif sekolah per semester secara deterministik di server:
// Mengikuti pengaturan hari masuk sekolah (5 atau 6 hari/minggu); hanya libur_nasional & libur_sekolah yang mengurangi hari efektif.
export function calculateEffectiveSchoolDays(params: {
  academicYear: CalendarAcademicYearOptionDto
  events: ReadonlyArray<{
    startDate: string
    endDate: string
    type: AcademicCalendarEventType
  }>
  schoolDaysPerWeek?: SchoolDaysPerWeek
}): EffectiveDaysSummaryDto {
  const { academicYear, events } = params
  const schoolDaysPerWeek = normalizeSchoolDaysPerWeek(params.schoolDaysPerWeek)
  const hasDateRange = Boolean(
    academicYear.startDate &&
      academicYear.endDate &&
      academicYear.endDate >= academicYear.startDate,
  )

  const rangeStart = hasDateRange ? academicYear.startDate : null
  const rangeEnd = hasDateRange ? academicYear.endDate : null

  const holidayDates = new Set<string>()
  const nationalHolidayDates = new Set<string>()
  const schoolHolidayDates = new Set<string>()
  const nonLearningDates = new Set<string>()

  for (const event of events) {
    const effectiveStart =
      rangeStart && event.startDate < rangeStart ? rangeStart : event.startDate
    const effectiveEnd = rangeEnd && event.endDate > rangeEnd ? rangeEnd : event.endDate

    if (effectiveEnd < effectiveStart) {
      continue
    }

    if (event.type === CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY) {
      collectSchoolWeekdaysInRange(
        effectiveStart,
        effectiveEnd,
        nationalHolidayDates,
        schoolDaysPerWeek,
      )
      collectSchoolWeekdaysInRange(effectiveStart, effectiveEnd, holidayDates, schoolDaysPerWeek)
    } else if (event.type === CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY) {
      collectSchoolWeekdaysInRange(
        effectiveStart,
        effectiveEnd,
        schoolHolidayDates,
        schoolDaysPerWeek,
      )
      collectSchoolWeekdaysInRange(effectiveStart, effectiveEnd, holidayDates, schoolDaysPerWeek)
    } else {
      collectSchoolWeekdaysInRange(
        effectiveStart,
        effectiveEnd,
        nonLearningDates,
        schoolDaysPerWeek,
      )
    }
  }

  const totalSchoolDays =
    rangeStart && rangeEnd
      ? countSchoolWeekdaysInRange(rangeStart, rangeEnd, schoolDaysPerWeek)
      : null
  const holidayDaysCount = holidayDates.size
  const effectiveDays =
    totalSchoolDays !== null ? Math.max(0, totalSchoolDays - holidayDaysCount) : null

  return {
    academicYearId: academicYear.id,
    academicYearLabel: academicYear.label,
    startDate: academicYear.startDate,
    endDate: academicYear.endDate,
    hasDateRange,
    schoolDaysPerWeek,
    totalSchoolDays,
    holidayDaysCount,
    effectiveDays,
    nationalHolidayDaysCount: nationalHolidayDates.size,
    schoolHolidayDaysCount: schoolHolidayDates.size,
    nonLearningDaysCount: nonLearningDates.size,
    totalEvents: events.length,
  }
}

function mapAcademicYearOption(
  row: typeof academicYears.$inferSelect,
): CalendarAcademicYearOptionDto {
  const semesterLabel = row.semester === 'ganjil' ? 'Ganjil' : 'Genap'
  return {
    id: row.id,
    name: row.name,
    semester: row.semester,
    label: `${row.name} · Semester ${semesterLabel}`,
    startDate: row.startDate ?? null,
    endDate: row.endDate ?? null,
    isActive: row.isActive,
  }
}

function mapCalendarEventDto(
  row: typeof academicCalendar.$inferSelect,
  academicYearLabel: string,
  schoolDaysPerWeek: SchoolDaysPerWeek = DEFAULT_SCHOOL_DAYS_PER_WEEK,
): AcademicCalendarEventDto {
  return {
    id: row.id,
    academicYearId: row.academicYearId,
    academicYearLabel,
    startDate: row.startDate,
    endDate: row.endDate,
    type: row.type,
    description: row.description,
    reducesEffectiveDays: isHolidayCalendarType(row.type),
    weekdayCount: countSchoolWeekdaysInRange(row.startDate, row.endDate, schoolDaysPerWeek),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function resolveSelectedAcademicYear(
  requestedId: string,
): Promise<{
  selected: CalendarAcademicYearOptionDto | null
  allOptions: CalendarAcademicYearOptionDto[]
}> {
  const db = getDb()
  const rows = await db
    .select()
    .from(academicYears)
    .orderBy(desc(academicYears.isActive), desc(academicYears.name), asc(academicYears.semester))

  const allOptions = rows.map(mapAcademicYearOption)
  if (allOptions.length === 0) {
    return { selected: null, allOptions }
  }

  if (requestedId && requestedId !== 'active' && isUuid(requestedId)) {
    const matched = allOptions.find((item) => item.id === requestedId)
    if (matched) {
      return { selected: matched, allOptions }
    }
  }

  const active = allOptions.find((item) => item.isActive) ?? allOptions[0] ?? null
  return { selected: active, allOptions }
}

// Mengambil daftar hari libur (libur_nasional & libur_sekolah) yang mencakup tanggal tertentu
export async function getHolidayMarkersForDate(
  academicYearId: string,
  isoDate: string,
): Promise<CalendarHolidayMarkerDto[]> {
  if (!academicYearId || !isoDate) {
    return []
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()
  const rows = await db
    .select({
      id: academicCalendar.id,
      startDate: academicCalendar.startDate,
      endDate: academicCalendar.endDate,
      type: academicCalendar.type,
      description: academicCalendar.description,
    })
    .from(academicCalendar)
    .where(
      and(
        eq(academicCalendar.academicYearId, academicYearId),
        inArray(academicCalendar.type, [
          CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY,
          CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY,
        ]),
        lte(academicCalendar.startDate, isoDate),
        gte(academicCalendar.endDate, isoDate),
      ),
    )
    .orderBy(asc(academicCalendar.startDate), asc(academicCalendar.type))

  return rows
}

// Mengambil penanda hari libur untuk minggu berjalan sesuai pola hari masuk sekolah pada halaman Jadwal Mengajar
export async function getCurrentWeekHolidayMarkers(
  academicYearId: string,
  referenceDateIso: string,
  schoolDaysPerWeek?: SchoolDaysPerWeek,
): Promise<{
  todayHolidays: CalendarHolidayMarkerDto[]
  weekHolidays: WeekDayHolidayDto[]
}> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeSchoolDays =
    schoolDaysPerWeek !== undefined
      ? normalizeSchoolDaysPerWeek(schoolDaysPerWeek)
      : await getSchoolDaysPerWeek()

  const refDate = parseIsoDateUtc(referenceDateIso)
  const refWeekday = getIsoWeekdayFromUtcDate(refDate)
  const mondayDate = new Date(refDate.getTime())
  mondayDate.setUTCDate(mondayDate.getUTCDate() - (refWeekday - 1))
  const sundayDate = new Date(mondayDate.getTime())
  sundayDate.setUTCDate(sundayDate.getUTCDate() + 6)

  const mondayIso = formatUtcDateIso(mondayDate)
  const sundayIso = formatUtcDateIso(sundayDate)

  const rows = await db
    .select({
      id: academicCalendar.id,
      startDate: academicCalendar.startDate,
      endDate: academicCalendar.endDate,
      type: academicCalendar.type,
      description: academicCalendar.description,
    })
    .from(academicCalendar)
    .where(
      and(
        eq(academicCalendar.academicYearId, academicYearId),
        inArray(academicCalendar.type, [
          CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY,
          CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY,
        ]),
        lte(academicCalendar.startDate, sundayIso),
        gte(academicCalendar.endDate, mondayIso),
      ),
    )
    .orderBy(asc(academicCalendar.startDate), asc(academicCalendar.type))

  const weekHolidays: WeekDayHolidayDto[] = []
  for (let offset = 0; offset < activeSchoolDays; offset += 1) {
    const dayDate = new Date(mondayDate.getTime())
    dayDate.setUTCDate(mondayDate.getUTCDate() + offset)
    const iso = formatUtcDateIso(dayDate)
    const dayHolidays = rows.filter((row) => row.startDate <= iso && row.endDate >= iso)
    if (dayHolidays.length > 0) {
      weekHolidays.push({
        dayOfWeek: offset + 1,
        date: iso,
        holidays: dayHolidays,
      })
    }
  }

  const todayHolidays = rows.filter(
    (row) => row.startDate <= referenceDateIso && row.endDate >= referenceDateIso,
  )

  return { todayHolidays, weekHolidays }
}

// Mengambil ringkasan Kalender Akademik (baca-saja untuk semua peran di /kalender-akademik)
export async function getAcademicCalendarOverview(
  params: CalendarViewSearchParams,
): Promise<AcademicCalendarOverviewResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const { todayDate } = getTodayCalendarInfo()
  const [{ selected, allOptions }, schoolDaysPerWeek] = await Promise.all([
    resolveSelectedAcademicYear(params.academicYearId),
    getSchoolDaysPerWeek(),
  ])

  if (!selected) {
    return {
      schoolDaysPerWeek,
      selectedAcademicYear: null,
      academicYears: allOptions,
      effectiveDaysSummary: null,
      events: [],
      todayDate,
      todayHolidays: [],
    }
  }

  const allEventsRows = await db
    .select()
    .from(academicCalendar)
    .where(eq(academicCalendar.academicYearId, selected.id))
    .orderBy(asc(academicCalendar.startDate), asc(academicCalendar.endDate))

  const allMapped = allEventsRows.map((row) =>
    mapCalendarEventDto(row, selected.label, schoolDaysPerWeek),
  )
  const effectiveDaysSummary = calculateEffectiveSchoolDays({
    academicYear: selected,
    events: allMapped,
    schoolDaysPerWeek,
  })

  const filteredEvents =
    params.type === 'all'
      ? allMapped
      : allMapped.filter((event) => event.type === params.type)

  const todayHolidays: CalendarHolidayMarkerDto[] = allMapped
    .filter(
      (event) =>
        isHolidayCalendarType(event.type) &&
        event.startDate <= todayDate &&
        event.endDate >= todayDate,
    )
    .map((event) => ({
      id: event.id,
      startDate: event.startDate,
      endDate: event.endDate,
      type: event.type,
      description: event.description,
    }))

  return {
    schoolDaysPerWeek,
    selectedAcademicYear: selected,
    academicYears: allOptions,
    effectiveDaysSummary,
    events: filteredEvents,
    todayDate,
    todayHolidays,
  }
}

// Mengambil daftar kalender akademik untuk halaman kelola Admin (/pengaturan/kalender-akademik)
export async function listAdminCalendarEvents(
  params: AdminCalendarSearchParams,
): Promise<AdminCalendarListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const [{ selected, allOptions }, schoolDaysPerWeek] = await Promise.all([
    resolveSelectedAcademicYear(params.academicYearId),
    getSchoolDaysPerWeek(),
  ])

  if (!selected) {
    return {
      schoolDaysPerWeek,
      items: [],
      total: 0,
      selectedAcademicYear: null,
      academicYears: allOptions,
      effectiveDaysSummary: null,
    }
  }

  const allEventsForYear = await db
    .select()
    .from(academicCalendar)
    .where(eq(academicCalendar.academicYearId, selected.id))

  const effectiveDaysSummary = calculateEffectiveSchoolDays({
    academicYear: selected,
    events: allEventsForYear.map((row) => ({
      startDate: row.startDate,
      endDate: row.endDate,
      type: row.type,
    })),
    schoolDaysPerWeek,
  })

  const conditions = [eq(academicCalendar.academicYearId, selected.id)]

  if (params.type !== 'all') {
    conditions.push(eq(academicCalendar.type, params.type))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchClause = or(
      ilike(academicCalendar.description, pattern),
      sql`CAST(${academicCalendar.type} AS TEXT) ILIKE ${pattern}`,
      sql`CAST(${academicCalendar.startDate} AS TEXT) ILIKE ${pattern}`,
    )
    if (searchClause) {
      conditions.push(searchClause)
    }
  }

  const whereClause = and(...conditions)
  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'endDate':
        return [sortOrder(academicCalendar.endDate), asc(academicCalendar.startDate)]
      case 'type':
        return [sortOrder(academicCalendar.type), asc(academicCalendar.startDate)]
      case 'description':
        return [sortOrder(academicCalendar.description), asc(academicCalendar.startDate)]
      case 'startDate':
      default:
        return [sortOrder(academicCalendar.startDate), asc(academicCalendar.endDate)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(academicCalendar)
      .where(whereClause),
    db
      .select()
      .from(academicCalendar)
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  return {
    schoolDaysPerWeek,
    items: rows.map((row) => mapCalendarEventDto(row, selected.label, schoolDaysPerWeek)),
    total: countRows[0]?.total ?? 0,
    selectedAcademicYear: selected,
    academicYears: allOptions,
    effectiveDaysSummary,
  }
}

export type CalendarMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 404 | 409; code: string; message: string }

// Menambah agenda kalender akademik baru (khusus Admin)
export async function createCalendarEvent(
  input: AcademicCalendarPayload,
): Promise<CalendarMutationResult<{ item: AcademicCalendarEventDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const yearRows = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.id, input.academicYearId))
    .limit(1)

  const targetYear = yearRows[0]
  if (!targetYear) {
    return {
      ok: false,
      status: 400,
      code: 'ACADEMIC_YEAR_NOT_FOUND',
      message: 'Tahun ajaran yang dipilih tidak ditemukan.',
    }
  }

  const [inserted, schoolDaysPerWeek] = await Promise.all([
    db
      .insert(academicCalendar)
      .values({
        academicYearId: input.academicYearId,
        startDate: input.startDate,
        endDate: input.endDate,
        type: input.type,
        description: input.description,
      })
      .returning(),
    getSchoolDaysPerWeek(),
  ])

  const yearOption = mapAcademicYearOption(targetYear)
  return {
    ok: true,
    data: {
      item: mapCalendarEventDto(inserted[0], yearOption.label, schoolDaysPerWeek),
      message: 'Agenda kalender akademik berhasil ditambahkan.',
    },
  }
}

// Mengubah agenda kalender akademik (khusus Admin)
export async function updateCalendarEvent(
  id: string,
  input: AcademicCalendarPayload,
): Promise<CalendarMutationResult<{ item: AcademicCalendarEventDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({ id: academicCalendar.id })
    .from(academicCalendar)
    .where(eq(academicCalendar.id, id))
    .limit(1)

  if (!existingRows[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Agenda kalender akademik tidak ditemukan.',
    }
  }

  const yearRows = await db
    .select()
    .from(academicYears)
    .where(eq(academicYears.id, input.academicYearId))
    .limit(1)

  const targetYear = yearRows[0]
  if (!targetYear) {
    return {
      ok: false,
      status: 400,
      code: 'ACADEMIC_YEAR_NOT_FOUND',
      message: 'Tahun ajaran yang dipilih tidak ditemukan.',
    }
  }

  const [updatedRows, schoolDaysPerWeek] = await Promise.all([
    db
      .update(academicCalendar)
      .set({
        academicYearId: input.academicYearId,
        startDate: input.startDate,
        endDate: input.endDate,
        type: input.type,
        description: input.description,
        updatedAt: new Date(),
      })
      .where(eq(academicCalendar.id, id))
      .returning(),
    getSchoolDaysPerWeek(),
  ])

  const yearOption = mapAcademicYearOption(targetYear)
  return {
    ok: true,
    data: {
      item: mapCalendarEventDto(updatedRows[0], yearOption.label, schoolDaysPerWeek),
      message: 'Agenda kalender akademik berhasil diperbarui.',
    },
  }
}

// Menghapus agenda kalender akademik (khusus Admin)
export async function deleteCalendarEvent(
  id: string,
): Promise<CalendarMutationResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({ id: academicCalendar.id })
    .from(academicCalendar)
    .where(eq(academicCalendar.id, id))
    .limit(1)

  if (!existingRows[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Agenda kalender akademik tidak ditemukan.',
    }
  }

  await db.delete(academicCalendar).where(eq(academicCalendar.id, id))

  return {
    ok: true,
    data: {
      id,
      message: 'Agenda kalender akademik berhasil dihapus.',
    },
  }
}
