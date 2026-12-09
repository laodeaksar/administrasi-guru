import { AlertTriangle, CalendarCheck2, CalendarDays, CalendarOff, CalendarRange } from 'lucide-react'
import { LinkButton } from '@/components/ui/link-button'
import { formatDate } from '@/lib/format'
import { getSchoolDaysFullRangeLabel } from '@/shared/constants/calendar'
import type { EffectiveDaysSummaryDto } from '@/shared/types/calendar'

export interface EffectiveDaysSummaryCardsProps {
  summary: EffectiveDaysSummaryDto | null
  isAdmin?: boolean
}

// Ringkasan perhitungan Hari Efektif Semester dari server (5 hari sekolah/minggu; libur mengurangi hari efektif)
export function EffectiveDaysSummaryCards({
  summary,
  isAdmin = false,
}: EffectiveDaysSummaryCardsProps) {
  if (!summary) {
    return null
  }

  return (
    <div className="space-y-3">
      {!summary.hasDateRange ? (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-field border border-warning/40 bg-warning/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <p className="font-semibold text-base-content">
                Rentang tanggal semester belum diisi pada Tahun Ajaran {summary.academicYearLabel}
              </p>
              <p className="mt-0.5 text-xs text-base-content/75">
                Jumlah hari efektif semester baru dapat dihitung otomatis setelah Admin mengisi
                Tanggal Mulai dan Tanggal Selesai pada tahun ajaran tersebut.
              </p>
            </div>
          </div>
          {isAdmin ? (
            <LinkButton
              to="/pengaturan/tahun-ajaran"
              variant="outline"
              size="xs"
              icon={CalendarRange}
              className="shrink-0"
            >
              Atur Tanggal Semester
            </LinkButton>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-box border border-primary/35 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Hari Efektif Semester</span>
            <CalendarCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-primary">
            {summary.effectiveDays !== null ? `${summary.effectiveDays} hari` : '—'}
          </p>
          <p className="mt-1 text-xs text-base-content/60">
            {summary.hasDateRange && summary.startDate && summary.endDate
              ? `${formatDate(summary.startDate, 'medium')} – ${formatDate(summary.endDate, 'medium')}`
              : 'Menunggu rentang tanggal semester'}
          </p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Hari Sekolah ({summary.schoolDaysPerWeek} Hari/Minggu)</span>
            <CalendarDays className="h-4 w-4 text-success" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {summary.totalSchoolDays !== null ? `${summary.totalSchoolDays} hari` : '—'}
          </p>
          <p className="mt-1 text-xs text-base-content/60">
            {getSchoolDaysFullRangeLabel(summary.schoolDaysPerWeek)} dalam semester
          </p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Pengurang Hari Libur</span>
            <CalendarOff className="h-4 w-4 text-error" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {summary.holidayDaysCount} hari
          </p>
          <p className="mt-1 text-xs text-base-content/60 tabular-nums">
            {summary.nationalHolidayDaysCount} libur nasional · {summary.schoolHolidayDaysCount}{' '}
            libur sekolah
          </p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Kegiatan Non-Belajar</span>
            <CalendarRange className="h-4 w-4 text-info" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {summary.nonLearningDaysCount} hari
          </p>
          <p className="mt-1 text-xs text-base-content/60">
            Tidak mengurangi hari efektif ({summary.totalEvents} total agenda)
          </p>
        </div>
      </div>
    </div>
  )
}
