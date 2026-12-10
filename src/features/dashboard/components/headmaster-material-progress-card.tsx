import { AlertTriangle, CheckCircle2, RotateCcw, Target, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import type { DashboardSearchParams } from '@/shared/schemas/dashboard'
import type {
  HeadmasterMaterialProgressSummaryDto,
  HeadmasterTeacherMaterialProgressRowDto,
} from '@/shared/types/dashboard'

export interface HeadmasterMaterialProgressCardProps {
  summary: HeadmasterMaterialProgressSummaryDto
  rows: HeadmasterTeacherMaterialProgressRowDto[]
  progressFilter: DashboardSearchParams['progressFilter']
  isLoading?: boolean
  onProgressFilterChange: (nextFilter: DashboardSearchParams['progressFilter']) => void
}

// Kartu pemantauan progres ketercapaian materi semua guru untuk Kepala Sekolah (hanya membaca)
export function HeadmasterMaterialProgressCard({
  summary,
  rows,
  progressFilter,
  isLoading = false,
  onProgressFilterChange,
}: HeadmasterMaterialProgressCardProps) {
  return (
    <section className="rounded-box border border-base-300 bg-base-100 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-base-content">
            Progres Ketercapaian Materi Semua Guru
          </h2>
          <p className="mt-0.5 text-sm text-base-content/70">
            Pantauan semester aktif berjalan berdasarkan jurnal mengajar dibagi target pertemuan
            (otomatis dari Prosem disetujui, atau target manual guru sebagai cadangan; maksimal
            100%). Penanda <strong>Tertinggal</strong> muncul jika progres di bawah{' '}
            {summary.thresholdPercentage}%.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summary.averageProgressPercentage !== null ? (
            <Badge
              variant={
                summary.averageProgressPercentage >= 75
                  ? 'success'
                  : summary.averageProgressPercentage >= summary.thresholdPercentage
                    ? 'info'
                    : 'warning'
              }
              size="md"
              className="tabular-nums"
            >
              Rata-rata Sekolah {summary.averageProgressPercentage.toFixed(1)}%
            </Badge>
          ) : null}

          {summary.laggingTeachersCount > 0 ? (
            <Badge variant="warning" size="md" icon={AlertTriangle}>
              {summary.laggingTeachersCount} Guru Tertinggal
            </Badge>
          ) : null}
        </div>
      </div>

      {/* Ringkasan & filter URL progres materi */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/40 px-3.5 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-base-content/75 tabular-nums">
          <span>
            Target terisi:{' '}
            <strong className="text-base-content">
              {summary.configuredAssignments}/{summary.totalAssignments}
            </strong>{' '}
            kelas-mapel
          </span>
          {summary.laggingAssignmentsCount > 0 ? (
            <span className="text-warning">
              · <strong>{summary.laggingAssignmentsCount}</strong> kelas-mapel di bawah{' '}
              {summary.thresholdPercentage}%
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={progressFilter}
            onChange={(event) =>
              onProgressFilterChange(
                event.target.value as DashboardSearchParams['progressFilter'],
              )
            }
            aria-label="Filter status progres materi guru"
            className="select select-bordered select-sm min-h-9 bg-base-100"
          >
            <option value="all">Semua Guru</option>
            <option value="lagging">Tertinggal (&lt;{summary.thresholdPercentage}%)</option>
            <option value="on_track">Sesuai Target (&ge;{summary.thresholdPercentage}%)</option>
            <option value="unconfigured">Target Belum Lengkap</option>
          </select>

          {progressFilter !== 'all' ? (
            <Button
              variant="ghost"
              size="sm"
              icon={RotateCcw}
              onClick={() => onProgressFilterChange('all')}
              className="min-h-9! text-base-content/70"
            >
              Reset
            </Button>
          ) : null}
        </div>
      </div>

      {isLoading ? (
        <LoadingState variant="card" rows={3} label="Memuat progres materi seluruh guru..." />
      ) : summary.totalAssignments === 0 ? (
        <EmptyState
          icon={Users}
          title="Belum ada penugasan mengajar"
          description="Admin sekolah belum mengatur penugasan guru pada tahun ajaran aktif ini."
        />
      ) : summary.configuredAssignments === 0 && progressFilter === 'all' ? (
        <EmptyState
          icon={Target}
          title="Belum ada target pertemuan yang terisi"
          description="Target pertemuan akan terisi otomatis setelah Prosem guru Anda setujui, atau diisi manual oleh guru melalui dasbor masing-masing."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Target}
          title="Tidak ada guru yang cocok dengan filter"
          description="Ubah filter progres ketercapaian materi untuk menampilkan guru lainnya."
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RotateCcw}
              onClick={() => onProgressFilterChange('all')}
            >
              Tampilkan Semua Guru
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {rows.map((teacher) => (
            <div
              key={teacher.teacherId}
              className={`rounded-field border p-4 ${
                teacher.isLagging
                  ? 'border-warning/50 bg-warning/5'
                  : 'border-base-300 bg-base-100'
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-base-content">{teacher.teacherName}</h3>
                    {teacher.isLagging ? (
                      <Badge variant="warning" size="xs" icon={AlertTriangle}>
                        Tertinggal
                      </Badge>
                    ) : teacher.status === 'completed' ? (
                      <Badge variant="success" size="xs" icon={CheckCircle2}>
                        Tuntas 100%
                      </Badge>
                    ) : teacher.status === 'on_track' ? (
                      <Badge variant="info" size="xs">
                        Berjalan Baik
                      </Badge>
                    ) : teacher.status === 'unconfigured' ? (
                      <Badge variant="neutral" size="xs">
                        Target Belum Diisi
                      </Badge>
                    ) : (
                      <Badge variant="neutral" size="xs">
                        Belum Mengampu
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-base-content/65 tabular-nums">
                    {teacher.teacherNip ? `NIP ${teacher.teacherNip} · ` : ''}
                    {teacher.configuredTargetCount}/{teacher.assignmentCount} kelas-mapel memiliki
                    target
                    {teacher.laggingAssignmentCount > 0
                      ? ` · ${teacher.laggingAssignmentCount} kelas tertinggal`
                      : ''}
                  </p>
                </div>

                <div className="w-full shrink-0 sm:w-56">
                  {teacher.averageProgressPercentage !== null ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs tabular-nums">
                        <span className="text-base-content/70">Rata-rata progres</span>
                        <span
                          className={`font-semibold ${
                            teacher.isLagging ? 'text-warning' : 'text-base-content'
                          }`}
                        >
                          {teacher.averageProgressPercentage}%
                        </span>
                      </div>
                      <progress
                        className={`progress h-2 w-full ${
                          teacher.isLagging
                            ? 'progress-warning'
                            : teacher.status === 'completed'
                              ? 'progress-success'
                              : 'progress-info'
                        }`}
                        value={teacher.averageProgressPercentage}
                        max={100}
                        aria-label={`Rata-rata progres ${teacher.teacherName}`}
                      />
                    </div>
                  ) : (
                    <p className="text-right text-xs text-base-content/55">
                      {teacher.totalJournals} jurnal tercatat (target kosong)
                    </p>
                  )}
                </div>
              </div>

              {teacher.assignments.length > 0 ? (
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-base-300/80 pt-3 sm:grid-cols-2 lg:grid-cols-3">
                  {teacher.assignments.map((item) => (
                    <div
                      key={item.subjectAssignmentId}
                      className="flex items-center justify-between gap-2 rounded-field border border-base-300/80 bg-base-200/35 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="truncate font-semibold text-base-content">
                          Kelas {item.className}
                        </p>
                        <SubjectLabel
                          code={item.subjectCode}
                          name={item.subjectName}
                          truncate
                          nameClassName="font-medium text-base-content/85"
                        />
                        <p
                          title={
                            item.targetSource === 'prosem'
                              ? (item.approvedProsemTitle ?? 'Target dari Prosem disetujui')
                              : undefined
                          }
                          className="text-base-content/65 tabular-nums"
                        >
                          {item.targetMeetings !== null
                            ? `${item.journalCount}/${item.targetMeetings} pertemuan · ${
                                item.targetSource === 'prosem' ? 'Prosem' : 'Manual'
                              }`
                            : `${item.journalCount} jurnal · Target kosong`}
                        </p>
                      </div>

                      {item.progressPercentage !== null ? (
                        <Badge
                          variant={
                            item.status === 'completed'
                              ? 'success'
                              : item.isLagging
                                ? 'warning'
                                : 'info'
                          }
                          size="xs"
                          className="shrink-0 tabular-nums"
                        >
                          {item.isLagging ? `Tertinggal ${item.progressPercentage}%` : `${item.progressPercentage}%`}
                        </Badge>
                      ) : (
                        <Badge variant="neutral" size="xs" className="shrink-0">
                          -
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
