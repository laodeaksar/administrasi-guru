import { barY, defineChart } from '@tanstack/charts'
import { Chart } from '@tanstack/charts/react'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { BarChart3, Settings } from 'lucide-react'
import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { DashboardAttendanceChartPointDto } from '@/shared/types/dashboard'

export interface AttendanceChartCardProps {
  title: string
  description: string
  points: DashboardAttendanceChartPointDto[]
  averagePercentage: number | null
  attendanceRule: AttendanceRuleSummaryDto
  emptyDescription: string
  onOpenAttendanceSettings?: () => void
}

// Kartu grafik batang kehadiran memakai TanStack Charts dengan token warna tema
export function AttendanceChartCard({
  title,
  description,
  points,
  averagePercentage,
  attendanceRule,
  emptyDescription,
  onOpenAttendanceSettings,
}: AttendanceChartCardProps) {
  const chartDefinition = useMemo(() => {
    return defineChart({
      marks: [
        barY(points, {
          x: 'label',
          y: 'attendancePercentage',
          key: 'id',
          fill: 'var(--color-primary)',
          radius: 6,
          maxThickness: 48,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().padding(0.28),
          axis:
            points.length > 6
              ? {
                  tickLabels: {
                    rotate: -25,
                  },
                }
              : undefined,
        },
        y: {
          scale: scaleLinear().domain([0, 100]),
          grid: true,
          axis: {
            label: 'Kehadiran (%)',
            ticks: {
              format: (value: number) => `${value}%`,
            },
          },
        },
      },
      svgAnimation: true,
      tooltip,
    })
  }, [points])

  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-base-content">{title}</h2>
          <p className="mt-0.5 text-sm text-base-content/70">{description}</p>
        </div>

        {averagePercentage !== null ? (
          <Badge
            variant={
              averagePercentage >= 90
                ? 'success'
                : averagePercentage >= 75
                  ? 'warning'
                  : 'error'
            }
            size="md"
            className="tabular-nums"
          >
            Rata-rata {averagePercentage.toFixed(1)}%
          </Badge>
        ) : null}
      </div>

      {!attendanceRule.configured ? (
        <EmptyState
          icon={Settings}
          title="Pengaturan presensi belum diisi"
          description="Grafik persentase kehadiran membutuhkan aturan perhitungan Sakit dan Izin dari Admin sekolah."
          action={
            onOpenAttendanceSettings ? (
              <button
                type="button"
                onClick={onOpenAttendanceSettings}
                className="btn btn-primary btn-sm min-h-10"
              >
                Atur Presensi
              </button>
            ) : undefined
          }
        />
      ) : points.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Belum ada data kehadiran"
          description={emptyDescription}
        />
      ) : (
        <div className="space-y-4">
          <div className="w-full overflow-x-auto">
            <div className="min-w-[320px]">
              <Chart
                definition={chartDefinition}
                height={280}
                ariaLabel={title}
                className="w-full text-base-content"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-300 pt-3 text-xs text-base-content/70">
            <span>
              Aturan aktif: Sakit{' '}
              <strong className="text-base-content">
                {attendanceRule.sickCountsAsPresent ? 'dihitung hadir' : 'tidak dihitung hadir'}
              </strong>
              , Izin{' '}
              <strong className="text-base-content">
                {attendanceRule.excusedCountsAsPresent ? 'dihitung hadir' : 'tidak dihitung hadir'}
              </strong>
              .
            </span>
            <span className="tabular-nums">{points.length} kelompok ditampilkan</span>
          </div>
        </div>
      )}
    </section>
  )
}
