import { useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  CalendarOff,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Settings,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LinkButton } from '@/components/ui/link-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { getCalendarBadgeVariant } from '@/features/calendar/columns/admin-calendar-columns'
import { useCalendarOverviewQuery } from '@/features/calendar/queries/calendar-queries'
import { getErrorMessage } from '@/lib/api-error'
import { formatDate } from '@/lib/format'
import {
  type AcademicCalendarEventType,
  CALENDAR_EVENT_FILTER_OPTIONS,
  CALENDAR_EVENT_LABELS,
  CALENDAR_EVENT_SHORT_LABELS,
  CALENDAR_EVENT_TYPES,
  DEFAULT_SCHOOL_DAYS_PER_WEEK,
  getSchoolDaysRangeLabel,
  type SchoolDaysPerWeek,
} from '@/shared/constants/calendar'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import {
  type CalendarViewSearchParams,
  getCurrentCalendarYearMonth,
} from '@/shared/schemas/calendar'
import type { AcademicCalendarEventDto } from '@/shared/types/calendar'
import { CalendarDatePopover } from './calendar-date-popover'
import { EffectiveDaysSummaryCards } from './effective-days-summary-cards'

export interface AcademicCalendarViewProps {
  role: UserRole
  searchState: CalendarViewSearchParams
  onSearchStateChange: (next: CalendarViewSearchParams) => void
}

const WEEKDAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

interface MonthCell {
  isoDate: string
  dayNumber: number
  isCurrentMonth: boolean
  isWeekend: boolean
  isToday: boolean
  events: AcademicCalendarEventDto[]
}

function formatYearMonthLabel(yearMonth: string): string {
  const [year, month] = yearMonth.split('-').map(Number)
  if (!year || !month) return yearMonth
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)))
}

function shiftYearMonth(yearMonth: string, deltaMonths: number): string {
  const [year, month] = yearMonth.split('-').map(Number)
  const d = new Date(Date.UTC(year, month - 1 + deltaMonths, 1))
  const nextYear = d.getUTCFullYear()
  const nextMonth = String(d.getUTCMonth() + 1).padStart(2, '0')
  return `${nextYear}-${nextMonth}`
}

function toUtcIso(date: Date): string {
  const y = date.getUTCFullYear()
  const m = String(date.getUTCMonth() + 1).padStart(2, '0')
  const d = String(date.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function buildMonthCells(
  yearMonth: string,
  todayDate: string,
  events: AcademicCalendarEventDto[],
  schoolDaysPerWeek: SchoolDaysPerWeek,
): MonthCell[] {
  const [year, month] = yearMonth.split('-').map(Number)
  const firstDay = new Date(Date.UTC(year, month - 1, 1))
  const jsDay = firstDay.getUTCDay() // 0=Min..6=Sab
  const isoDay = jsDay === 0 ? 7 : jsDay // 1=Sen..7=Min

  const gridStart = new Date(firstDay.getTime())
  gridStart.setUTCDate(firstDay.getUTCDate() - (isoDay - 1))

  const lastDayOfMonth = new Date(Date.UTC(year, month, 0))
  const lastJsDay = lastDayOfMonth.getUTCDay()
  const lastIsoDay = lastJsDay === 0 ? 7 : lastJsDay
  const totalDaysInMonth = lastDayOfMonth.getUTCDate()
  const trailingDays = 7 - lastIsoDay
  const totalCells = isoDay - 1 + totalDaysInMonth + trailingDays

  const cells: MonthCell[] = []
  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(gridStart.getTime())
    cellDate.setUTCDate(gridStart.getUTCDate() + i)
    const isoDate = toUtcIso(cellDate)
    const cellMonth = cellDate.getUTCMonth() + 1
    const weekdayJs = cellDate.getUTCDay()
    const cellIsoDay = weekdayJs === 0 ? 7 : weekdayJs
    const isWeekend = cellIsoDay > schoolDaysPerWeek

    const dayEvents = events.filter(
      (event) => event.startDate <= isoDate && event.endDate >= isoDate,
    )

    cells.push({
      isoDate,
      dayNumber: cellDate.getUTCDate(),
      isCurrentMonth: cellMonth === month,
      isWeekend,
      isToday: isoDate === todayDate,
      events: dayEvents,
    })
  }

  return cells
}

function getEventPillClasses(type: AcademicCalendarEventType): string {
  if (type === CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY) {
    return 'bg-error/15 text-error border border-error/30'
  }
  if (type === CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY) {
    return 'bg-warning/15 text-base-content border border-warning/40'
  }
  return 'bg-info/15 text-info border border-info/30'
}

function getEventDotClass(type: AcademicCalendarEventType): string {
  if (type === CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY) return 'bg-error'
  if (type === CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY) return 'bg-warning'
  return 'bg-info'
}

// Halaman tampilan Kalender Akademik (/kalender-akademik) — dapat dibaca oleh seluruh peran
export function AcademicCalendarView({
  role,
  searchState,
  onSearchStateChange,
}: AcademicCalendarViewProps) {
  const isAdmin = role === USER_ROLES.ADMIN
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const overviewQuery = useCalendarOverviewQuery({
    academicYearId: searchState.academicYearId,
    type: searchState.type,
  })

  const data = overviewQuery.data
  const academicYears = data?.academicYears ?? []
  const selectedAcademicYear = data?.selectedAcademicYear ?? null
  const summary = data?.effectiveDaysSummary ?? null
  const schoolDaysPerWeek =
    data?.schoolDaysPerWeek ?? summary?.schoolDaysPerWeek ?? DEFAULT_SCHOOL_DAYS_PER_WEEK
  const events = data?.events ?? []
  const todayDate = data?.todayDate ?? ''
  const todayHolidays = data?.todayHolidays ?? []

  const activeMonth = useMemo(() => {
    if (searchState.month) {
      return searchState.month
    }
    if (todayDate) {
      return todayDate.slice(0, 7)
    }
    return getCurrentCalendarYearMonth()
  }, [searchState.month, todayDate])

  const monthCells = useMemo(
    () => buildMonthCells(activeMonth, todayDate, events, schoolDaysPerWeek),
    [activeMonth, events, schoolDaysPerWeek, todayDate],
  )

  const [selectedDate, setSelectedDate] = useState<{
    isoDate: string
    anchorEl: HTMLButtonElement
  } | null>(null)

  const handleClosePopover = useCallback(() => {
    setSelectedDate(null)
  }, [])

  const handleSearchChange = useCallback(
    (next: CalendarViewSearchParams) => {
      setSelectedDate(null)
      onSearchStateChange(next)
    },
    [onSearchStateChange],
  )

  const handleDateCellClick = useCallback(
    (isoDate: string, anchorEl: HTMLButtonElement) => {
      setSelectedDate((prev) =>
        prev && prev.isoDate === isoDate ? null : { isoDate, anchorEl },
      )
    },
    [],
  )

  const selectedCell = useMemo(() => {
    if (!selectedDate) return null
    const found = monthCells.find((cell) => cell.isoDate === selectedDate.isoDate)
    return found && found.events.length > 0 ? found : null
  }, [monthCells, selectedDate])

  const monthEvents = useMemo(() => {
    const monthStart = `${activeMonth}-01`
    const [y, m] = activeMonth.split('-').map(Number)
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
    const monthEnd = `${activeMonth}-${String(lastDay).padStart(2, '0')}`
    return events.filter((event) => event.startDate <= monthEnd && event.endDate >= monthStart)
  }, [activeMonth, events])

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kalender Akademik"
        description={`Informasi hari efektif sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}), hari libur nasional, libur sekolah, dan agenda kegiatan non-belajar.`}
        actions={
          <>
            {selectedAcademicYear ? (
              <Badge variant="primary" size="md" icon={Calendar}>
                {selectedAcademicYear.label}
              </Badge>
            ) : null}
            {isAdmin ? (
              <>
                <LinkButton
                  to="/pengaturan/sekolah"
                  search={{ redirect: currentHref }}
                  variant="outline"
                  size="sm"
                  icon={Settings}
                  title={`Ubah pola hari masuk sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)})`}
                >
                  Pola: {schoolDaysPerWeek} Hari
                </LinkButton>
                <LinkButton
                  to="/pengaturan/kalender-akademik"
                  variant="primary"
                  size="sm"
                  icon={Settings}
                >
                  Kelola Kalender
                </LinkButton>
              </>
            ) : null}
          </>
        }
      />

      {overviewQuery.isLoading && !data ? (
        <LoadingState variant="card" rows={4} label="Memuat kalender akademik..." />
      ) : overviewQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat kalender akademik"
          description={getErrorMessage(
            overviewQuery.error,
            'Data kalender akademik belum dapat dimuat dari server.',
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void overviewQuery.refetch()}
            >
              Coba Muat Ulang
            </Button>
          }
        />
      ) : !selectedAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran belum tersedia"
          description={
            isAdmin
              ? 'Tambahkan dan aktifkan satu tahun ajaran terlebih dahulu di menu Pengaturan.'
              : 'Admin sekolah belum menambahkan tahun ajaran berjalan.'
          }
          action={
            isAdmin ? (
              <LinkButton
                to="/pengaturan/tahun-ajaran"
                variant="primary"
                size="sm"
                icon={Calendar}
              >
                Buka Pengaturan Tahun Ajaran
              </LinkButton>
            ) : undefined
          }
        />
      ) : (
        <>
          {/* Penanda jika hari ini termasuk hari libur */}
          {todayHolidays.length > 0 ? (
            <div
              role="status"
              className="flex items-start gap-3 rounded-field border border-warning/45 bg-warning/10 px-4 py-3 text-sm"
            >
              <CalendarOff className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-base-content">
                  Hari Ini Hari Libur ({formatDate(todayDate, 'full')})
                </p>
                <p className="text-xs text-base-content/80">
                  {todayHolidays
                    .map((h) => `${CALENDAR_EVENT_LABELS[h.type]}: ${h.description}`)
                    .join(' · ')}
                </p>
              </div>
            </div>
          ) : null}

          {/* Ringkasan hari efektif hasil perhitungan server */}
          <EffectiveDaysSummaryCards summary={summary} isAdmin={isAdmin} />

          {/* Filter Tahun Ajaran & Jenis Agenda */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-box border border-base-300 bg-base-100 p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {academicYears.length > 0 ? (
                <Select
                  fullWidth={false}
                  ariaLabel="Pilih tahun ajaran kalender"
                  value={selectedAcademicYear.id}
                  onChange={(nextAcademicYearId) =>
                    handleSearchChange({
                      ...searchState,
                      academicYearId: nextAcademicYearId,
                    })
                  }
                  options={academicYears.map((year) => ({
                    value: year.id,
                    label: year.isActive ? `${year.label} (Aktif)` : year.label,
                  }))}
                />
              ) : null}

              <Select
                fullWidth={false}
                ariaLabel="Filter jenis agenda kalender"
                value={searchState.type}
                onChange={(nextType) =>
                  handleSearchChange({
                    ...searchState,
                    type: nextType as CalendarViewSearchParams['type'],
                  })
                }
                options={CALENDAR_EVENT_FILTER_OPTIONS}
              />
            </div>

            {/* Legenda warna kalender */}
            <div className="flex flex-wrap items-center gap-3 text-xs text-base-content/75">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-error" aria-hidden="true" />
                Libur Nasional
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-warning" aria-hidden="true" />
                Libur Sekolah
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-info" aria-hidden="true" />
                Kegiatan Non-Belajar
              </span>
            </div>
          </div>

          {/* Grid Kalender Bulanan */}
          <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold capitalize text-base-content">
                  {formatYearMonthLabel(activeMonth)}
                </h2>
                <p className="text-xs text-base-content/65">
                  {schoolDaysPerWeek === 6
                    ? 'Minggu ditandai sebagai akhir pekan (bukan hari sekolah).'
                    : 'Sabtu & Minggu ditandai sebagai akhir pekan (bukan hari sekolah).'}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="outline"
                  size="xs"
                  icon={ChevronLeft}
                  onClick={() =>
                    handleSearchChange({
                      ...searchState,
                      month: shiftYearMonth(activeMonth, -1),
                    })
                  }
                  aria-label="Bulan sebelumnya"
                >
                  <span className="hidden sm:inline">Sebelumnya</span>
                </Button>
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() =>
                    handleSearchChange({
                      ...searchState,
                      month: todayDate ? todayDate.slice(0, 7) : getCurrentCalendarYearMonth(),
                    })
                  }
                >
                  Bulan Ini
                </Button>
                <Button
                  variant="outline"
                  size="xs"
                  trailingIcon={ChevronRight}
                  onClick={() =>
                    handleSearchChange({
                      ...searchState,
                      month: shiftYearMonth(activeMonth, 1),
                    })
                  }
                  aria-label="Bulan berikutnya"
                >
                  <span className="hidden sm:inline">Berikutnya</span>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {WEEKDAY_HEADERS.map((label, idx) => (
                <div
                  key={label}
                  className={`py-1.5 text-center text-xs font-semibold ${
                    idx >= schoolDaysPerWeek ? 'text-base-content/50' : 'text-base-content/80'
                  }`}
                >
                  {label}
                </div>
              ))}

              {monthCells.map((cell) => {
                const hasEvents = cell.events.length > 0
                const isSelected = selectedCell?.isoDate === cell.isoDate
                const hasHoliday = cell.events.some(
                  (e) =>
                    e.type === CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY ||
                    e.type === CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY,
                )

                const cellClasses = `flex min-h-14 min-w-0 flex-col items-center rounded-field border p-1.5 transition-colors sm:min-h-24 sm:p-2 ${
                  hasEvents ? 'justify-start' : 'justify-center'
                } ${
                  isSelected
                    ? 'border-primary ring-2 ring-primary/50'
                    : cell.isToday
                      ? 'border-primary ring-1 ring-primary/40'
                      : hasHoliday && cell.isCurrentMonth
                        ? 'border-error/30'
                        : 'border-base-300'
                } ${
                  !cell.isCurrentMonth
                    ? 'bg-base-200/35 opacity-45'
                    : cell.isWeekend
                      ? 'bg-base-200/70'
                      : 'bg-base-100'
                }`

                const dayNumberElement = (
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${
                      cell.isToday
                        ? 'bg-primary text-primary-content'
                        : cell.isWeekend
                          ? 'text-base-content/55'
                          : hasHoliday
                            ? 'text-error'
                            : 'text-base-content'
                    }`}
                  >
                    {cell.dayNumber}
                  </span>
                )

                if (!hasEvents) {
                  return (
                    <div key={cell.isoDate} className={cellClasses}>
                      {dayNumberElement}
                    </div>
                  )
                }

                return (
                  <button
                    key={cell.isoDate}
                    type="button"
                    data-calendar-date-trigger="true"
                    aria-haspopup="dialog"
                    aria-expanded={isSelected}
                    aria-label={`Lihat ${cell.events.length} agenda pada ${formatDate(cell.isoDate, 'full')}`}
                    onClick={(event) => handleDateCellClick(cell.isoDate, event.currentTarget)}
                    className={`${cellClasses} w-full cursor-pointer text-left hover:border-primary/60 hover:bg-base-200/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none`}
                  >
                    {dayNumberElement}

                    {/* Indikator titik agenda di bawah tanggal untuk layar HP */}
                    <span className="mt-1 flex items-center justify-center gap-0.5 sm:hidden">
                      {cell.events.slice(0, 3).map((ev) => (
                        <span
                          key={ev.id}
                          className={`h-1.5 w-1.5 rounded-full ${getEventDotClass(ev.type)}`}
                        />
                      ))}
                    </span>

                    {/* Label agenda di bawah tanggal untuk layar desktop */}
                    <div className="mt-1 hidden w-full space-y-1 sm:block">
                      {cell.events.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`truncate rounded px-1.5 py-0.5 text-center text-[11px] font-medium ${getEventPillClasses(
                            ev.type,
                          )}`}
                        >
                          {ev.description}
                        </div>
                      ))}
                      {cell.events.length > 2 ? (
                        <p className="px-1 text-center text-[10px] font-medium text-base-content/60">
                          +{cell.events.length - 2} agenda lagi
                        </p>
                      ) : null}
                    </div>
                  </button>
                )
              })}
            </div>

            {selectedCell && selectedDate ? (
              <CalendarDatePopover
                isoDate={selectedCell.isoDate}
                events={selectedCell.events}
                anchorEl={selectedDate.anchorEl}
                onClose={handleClosePopover}
              />
            ) : null}

            {monthEvents.length > 0 ? (
              <div className="mt-4 border-t border-base-300 pt-4">
                <h3 className="text-xs font-semibold tracking-wider text-base-content/65 uppercase">
                  Agenda Bulan {formatYearMonthLabel(activeMonth)}
                </h3>
                <ul className="mt-2.5 space-y-2">
                  {monthEvents.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-base-300 bg-base-200/35 px-3 py-2 text-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={getCalendarBadgeVariant(item.type)} size="xs">
                          {CALENDAR_EVENT_SHORT_LABELS[item.type]}
                        </Badge>
                        <span className="font-medium text-base-content">{item.description}</span>
                      </div>
                      <span className="text-xs font-medium tabular-nums text-base-content/70">
                        {item.startDate === item.endDate
                          ? formatDate(item.startDate, 'medium')
                          : `${formatDate(item.startDate, 'medium')} – ${formatDate(item.endDate, 'medium')}`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          {/* Daftar lengkap seluruh agenda pada semester terpilih */}
          <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-base-content">
                  Daftar Agenda Semester ({events.length})
                </h2>
                <p className="text-xs text-base-content/65">
                  Seluruh catatan libur nasional, libur sekolah, dan kegiatan non-belajar pada{' '}
                  {selectedAcademicYear.label}.
                </p>
              </div>
            </div>

            {events.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="Belum ada agenda kalender tercatat"
                description={
                  isAdmin
                    ? 'Tambahkan hari libur nasional, libur sekolah, atau kegiatan non-belajar melalui halaman Kelola Kalender.'
                    : 'Admin sekolah belum mencatat hari libur atau agenda non-belajar pada tahun ajaran ini.'
                }
                action={
                  isAdmin ? (
                    <LinkButton
                      to="/pengaturan/kalender-akademik"
                      variant="primary"
                      size="sm"
                      icon={Settings}
                    >
                      Kelola Kalender Akademik
                    </LinkButton>
                  ) : undefined
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table w-full text-sm">
                  <thead>
                    <tr className="border-b border-base-300 text-xs font-semibold text-base-content/70">
                      <th>Tanggal / Rentang</th>
                      <th>Jenis</th>
                      <th>Keterangan</th>
                      <th className="text-right">Dampak Hari Efektif</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-base-300">
                    {events.map((item) => (
                      <tr key={item.id} className="hover:bg-base-200/40">
                        <td className="font-medium whitespace-nowrap tabular-nums text-base-content">
                          {item.startDate === item.endDate
                            ? formatDate(item.startDate, 'medium')
                            : `${formatDate(item.startDate, 'medium')} – ${formatDate(item.endDate, 'medium')}`}
                        </td>
                        <td>
                          <Badge variant={getCalendarBadgeVariant(item.type)} size="xs">
                            {CALENDAR_EVENT_LABELS[item.type]}
                          </Badge>
                        </td>
                        <td className="text-base-content">{item.description}</td>
                        <td className="text-right whitespace-nowrap tabular-nums">
                          {item.reducesEffectiveDays ? (
                            <span className="text-xs font-medium text-error">
                              -{item.weekdayCount} hari sekolah
                            </span>
                          ) : (
                            <span className="text-xs text-base-content/60">Tidak mengurangi</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
