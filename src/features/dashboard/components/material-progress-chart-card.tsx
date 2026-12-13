import { barY, defineChart } from '@tanstack/charts'
import { Chart } from '@tanstack/charts/react'
import { scaleBand } from '@tanstack/charts/scales/band'
import { scaleLinear } from '@tanstack/charts/scales/linear'
import { tooltip } from '@tanstack/charts/tooltip'
import { AlertTriangle, CheckCircle2, FileCheck2, SlidersHorizontal, Target } from 'lucide-react'
import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { LAGGING_MATERIAL_PROGRESS_THRESHOLD } from '@/shared/schemas/dashboard'
import type { MaterialProgressItemDto } from '@/shared/types/dashboard'

export interface MaterialProgressChartCardProps {
  items: MaterialProgressItemDto[]
  averagePercentage: number | null
  configuredTargetCount: number
  laggingAssignmentCount: number
  isLoading?: boolean
  onOpenTargetModal: () => void
}

// Kartu grafik batang & ringkasan progres ketercapaian materi Guru memakai TanStack Charts
export function MaterialProgressChartCard({
  items,
  averagePercentage,
  configuredTargetCount,
  laggingAssignmentCount,
  isLoading = false,
  onOpenTargetModal,
}: MaterialProgressChartCardProps) {
  const configuredItems = useMemo(
    () =>
      items.filter(
        (item): item is MaterialProgressItemDto & { progressPercentage: number } =>
          item.progressPercentage !== null,
      ),
    [items],
  )

  const chartDefinition = useMemo(() => {
    return defineChart({
      marks: [
        barY(configuredItems, {
          x: 'label',
          y: 'progressPercentage',
          key: 'subjectAssignmentId',
          fill: 'var(--color-info)',
          radius: 6,
          maxThickness: 48,
        }),
      ],
      scales: {
        x: {
          scale: () => scaleBand<string>().padding(0.28),
          axis:
            configuredItems.length > 6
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
            label: 'Ketercapaian (%)',
            ticks: {
              format: (value: number) => `${value}%`,
            },
          },
        },
      },
      svgAnimation: true,
      tooltip,
    })
  }, [configuredItems])

  return (
    <Card as="section" padding="md">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-base-content">
            Progres Ketercapaian Materi Semester Ini
          </h2>
          <p className="mt-0.5 text-sm text-base-content/70">
            Perbandingan jurnal mengajar yang sudah dicatat terhadap target pertemuan (otomatis dari
            Prosem disetujui, atau target manual sebagai cadangan, maksimal 100%).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {averagePercentage !== null ? (
            <Badge
              variant={
                averagePercentage >= 75
                  ? 'success'
                  : averagePercentage >= LAGGING_MATERIAL_PROGRESS_THRESHOLD
                    ? 'info'
                    : 'warning'
              }
              size="md"
              className="tabular-nums"
            >
              Rata-rata {averagePercentage.toFixed(1)}%
            </Badge>
          ) : null}

          {laggingAssignmentCount > 0 ? (
            <Badge variant="warning" size="md" icon={AlertTriangle}>
              {laggingAssignmentCount} Tertinggal (&lt;{LAGGING_MATERIAL_PROGRESS_THRESHOLD}%)
            </Badge>
          ) : null}

          {items.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              icon={SlidersHorizontal}
              onClick={onOpenTargetModal}
            >
              Atur Target
            </Button>
          ) : null}
        </div>
      </div>

      {isLoading ? (
        <LoadingState variant="card" rows={2} label="Memuat progres ketercapaian materi..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Belum ada penugasan mengajar"
          description="Admin sekolah belum menugaskan kelas dan mata pelajaran kepada Anda pada semester aktif ini."
        />
      ) : configuredTargetCount === 0 ? (
        <EmptyState
          icon={Target}
          title="Target jumlah pertemuan belum diisi"
          description="Target pertemuan akan terisi otomatis setelah Prosem Anda disetujui Kepala Sekolah, atau Anda dapat mengisi target manual sementara lewat tombol di bawah."
          action={
            <Button variant="primary" size="sm" icon={SlidersHorizontal} onClick={onOpenTargetModal}>
              Atur Target Pertemuan
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          <div className="w-full overflow-x-auto">
            <div className="min-w-[320px]">
              <Chart
                definition={chartDefinition}
                height={260}
                ariaLabel="Grafik progres ketercapaian materi per kelas dan mata pelajaran"
                className="w-full text-base-content"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 border-t border-base-300 pt-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const pct = item.progressPercentage ?? 0
              return (
                <div
                  key={item.subjectAssignmentId}
                  className="flex flex-col justify-between gap-2 rounded-field border border-base-300 bg-base-200/35 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-base-content">
                        Kelas {item.className}
                      </p>
                      <SubjectLabel
                        code={item.subjectCode}
                        name={item.subjectName}
                        truncate
                        nameClassName="text-xs font-medium text-base-content/80"
                      />
                    </div>

                    {item.status === 'unconfigured' ? (
                      <Badge variant="neutral" size="xs">
                        Target Kosong
                      </Badge>
                    ) : item.status === 'completed' ? (
                      <Badge variant="success" size="xs" icon={CheckCircle2}>
                        100%
                      </Badge>
                    ) : item.isLagging ? (
                      <Badge variant="warning" size="xs" icon={AlertTriangle}>
                        Tertinggal · {item.progressPercentage}%
                      </Badge>
                    ) : (
                      <Badge variant="info" size="xs">
                        {item.progressPercentage}%
                      </Badge>
                    )}
                  </div>

                  {item.targetMeetings !== null ? (
                    <div className="space-y-1.5">
                      <progress
                        className={`progress h-2 w-full ${
                          item.status === 'completed'
                            ? 'progress-success'
                            : item.isLagging
                              ? 'progress-warning'
                              : 'progress-info'
                        }`}
                        value={pct}
                        max={100}
                        aria-label={`Progres ${item.subLabel}`}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-1.5 text-xs text-base-content/70 tabular-nums">
                        <span>
                          {item.journalCount} dari {item.targetMeetings} pertemuan tercatat
                        </span>
                        {item.targetSource === 'prosem' ? (
                          <span
                            title={item.approvedProsemTitle ?? 'Target otomatis dari Prosem disetujui'}
                            className="inline-flex items-center gap-1 font-medium text-success"
                          >
                            <FileCheck2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Prosem
                          </span>
                        ) : (
                          <span className="text-base-content/55">Manual</span>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 pt-1 text-xs text-base-content/65">
                      <span className="tabular-nums">{item.journalCount} jurnal tercatat</span>
                      <button
                        type="button"
                        onClick={onOpenTargetModal}
                        className="cursor-pointer font-medium text-primary hover:underline"
                      >
                        Isi target
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Card>
  )
}
