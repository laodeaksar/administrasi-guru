import { AlertTriangle, CalendarCheck2, CalendarDays, CalendarOff, CalendarRange } from 'lucide-react'
import { LinkButton } from '@/components/ui/link-button'
import { StatCard } from '@/components/ui/stat-card'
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
        <StatCard
          label="Hari Efektif Semester"
          value={summary.effectiveDays !== null ? `${summary.effectiveDays} hari` : '—'}
          valueTone="primary"
          tone="primary-outline"
          icon={CalendarCheck2}
          iconTone="primary"
          description={
            summary.hasDateRange && summary.startDate && summary.endDate
              ? `${formatDate(summary.startDate, 'medium')} – ${formatDate(summary.endDate, 'medium')}`
              : 'Menunggu rentang tanggal semester'
          }
        />

        <StatCard
          label={`Hari Sekolah (${summary.schoolDaysPerWeek} Hari/Minggu)`}
          value={summary.totalSchoolDays !== null ? `${summary.totalSchoolDays} hari` : '—'}
          icon={CalendarDays}
          iconTone="success"
          description={`${getSchoolDaysFullRangeLabel(summary.schoolDaysPerWeek)} dalam semester`}
        />

        <StatCard
          label="Pengurang Hari Libur"
          value={`${summary.holidayDaysCount} hari`}
          icon={CalendarOff}
          iconTone="error"
          description={
            <span className="tabular-nums">
              {summary.nationalHolidayDaysCount} libur nasional · {summary.schoolHolidayDaysCount}{' '}
              libur sekolah
            </span>
          }
        />

        <StatCard
          label="Kegiatan Non-Belajar"
          value={`${summary.nonLearningDaysCount} hari`}
          icon={CalendarRange}
          iconTone="info"
          description={`Tidak mengurangi hari efektif (${summary.totalEvents} total agenda)`}
        />
      </div>
    </div>
  )
}
