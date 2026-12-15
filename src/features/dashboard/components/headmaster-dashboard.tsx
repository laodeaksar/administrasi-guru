import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  RotateCcw,
  Users,
} from 'lucide-react'
import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LinkButton } from '@/components/ui/link-button'
import { Select } from '@/components/ui/select'
import { StatCard } from '@/components/ui/stat-card'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { Tabs } from '@/components/ui/tabs'
import { createHeadmasterCompletenessColumns } from '@/features/dashboard/columns/headmaster-columns'
import { ATTENDANCE_PERIOD_TABS } from '@/shared/constants/academic'
import { ITEM_ANALYSIS_SOURCES } from '@/shared/constants/item-analysis'
import { TEACHING_DOCUMENT_TYPE_LABELS } from '@/shared/constants/teaching-document'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import type { DashboardSearchParams } from '@/shared/schemas/dashboard'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { HeadmasterDashboardDataDto } from '@/shared/types/dashboard'
import {
  formatDashboardDateTimeShort,
  formatDashboardMonthLabel,
  formatMetricNumber,
} from '../utils/dashboard-format'
import { AttendanceChartCard } from './attendance-chart-card'
import { HeadmasterMaterialProgressCard } from './headmaster-material-progress-card'

export interface HeadmasterDashboardProps {
  data: HeadmasterDashboardDataDto
  searchState: DashboardSearchParams
  onSearchStateChange: (next: DashboardSearchParams) => void
  activeMonth: string
  attendanceRule: AttendanceRuleSummaryDto
}

// Tampilan Dasbor khusus Kepala Sekolah: status kelengkapan per guru + grafik kehadiran sekolah
export function HeadmasterDashboard({
  data,
  searchState,
  onSearchStateChange,
  activeMonth,
  attendanceRule,
}: HeadmasterDashboardProps) {
  const periodTabs = useMemo(
    () =>
      ATTENDANCE_PERIOD_TABS.map((tab) => ({
        value: tab.value,
        label: tab.label,
        icon: tab.value === 'semester' ? CalendarRange : CalendarDays,
      })),
    [],
  )

  const periodDescription =
    searchState.period === 'month'
      ? `Bulan ${formatDashboardMonthLabel(activeMonth)}`
      : 'Semester aktif berjalan'

  const columns = useMemo(() => createHeadmasterCompletenessColumns(), [])

  return (
    <div className="space-y-6">
      {/* Pemilih Periode Pantauan (tersimpan di URL) */}
      <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            items={periodTabs}
            value={searchState.period}
            onChange={(value) => {
              const nextPeriod = value as 'semester' | 'month'
              onSearchStateChange({
                ...searchState,
                period: nextPeriod,
                month:
                  nextPeriod === 'month' ? searchState.month || getCurrentYearMonth() : '',
                page: 1,
              })
            }}
          />

          {searchState.period === 'month' ? (
            <label className="flex items-center gap-2 text-sm text-base-content/80">
              <span className="font-medium">Bulan:</span>
              <Input
                type="month"
                fullWidth={false}
                value={activeMonth}
                onChange={(nextMonth) =>
                  onSearchStateChange({
                    ...searchState,
                    month: nextMonth,
                    page: 1,
                  })
                }
                ariaLabel="Pilih bulan pemantauan"
                inputClassName="w-44"
              />
            </label>
          ) : null}
        </div>

        <p className="text-xs text-base-content/70">
          Periode aktif: <strong className="text-base-content">{periodDescription}</strong>
        </p>
      </Card>

      {/* Ringkasan Pantauan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Guru Aktif"
          value={data.totalTeachers}
          description="guru terpantau di sistem"
          icon={Users}
          iconTone="primary"
        />

        <StatCard
          label="Administrasi Lengkap"
          value={data.completeTeacherCount}
          valueTone="success"
          description="jurnal, presensi, & nilai terisi"
          icon={CheckCircle2}
          iconTone="success"
        />

        <StatCard
          label="Belum Lengkap"
          value={data.incompleteTeacherCount}
          valueTone="warning"
          description="perlu tindak lanjut periode ini"
          icon={AlertTriangle}
          iconTone="warning"
        />

        <StatCard
          label="Rata-rata Kehadiran"
          value={formatMetricNumber(data.averageAttendancePercentage, '%')}
          description={`seluruh kelas (${periodDescription})`}
          icon={ClipboardCheck}
          iconTone="info"
        />
      </div>

      {/* Ringkasan Dokumen Perangkat Ajar Menunggu Review (Supervisi Digital) */}
      <Card as="section" padding="md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-base-content">
                <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Supervisi Perangkat Ajar
              </h2>
              <Badge
                variant={data.pendingReviewSummary.waitingReviewCount > 0 ? 'warning' : 'success'}
                size="sm"
                icon={data.pendingReviewSummary.waitingReviewCount > 0 ? Clock : CheckCircle2}
              >
                {data.pendingReviewSummary.waitingReviewCount} Menunggu Review
              </Badge>
            </div>
            <p className="text-xs text-base-content/70 sm:text-sm">
              Disetujui: <strong className="text-base-content">{data.pendingReviewSummary.approvedCount}</strong>
              {' · '}Draft: <strong className="text-base-content">{data.pendingReviewSummary.draftCount}</strong>
              {' · '}Pantau kelengkapan &amp; tinjau perangkat ajar guru melalui halaman Supervisi Digital.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/supervisi"
              search={{ tab: 'antrean', documentStatus: 'menunggu_review' }}
              className="btn btn-primary btn-sm gap-1.5"
            >
              <span>Buka Antrean Review</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <Link to="/supervisi" className="btn btn-outline btn-sm">
              Halaman Supervisi
            </Link>
          </div>
        </div>

        {data.pendingReviewSummary.recentPendingDocuments.length > 0 ? (
          <ul className="mt-4 divide-y divide-base-300 rounded-field border border-base-300 bg-base-200/30">
            {data.pendingReviewSummary.recentPendingDocuments.map((doc) => (
              <li
                key={doc.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="info" size="xs">
                      {TEACHING_DOCUMENT_TYPE_LABELS[doc.type]}
                    </Badge>
                    <span className="truncate font-medium text-base-content">{doc.title}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/70">
                    <span>
                      {doc.teacherName} · Kelas {doc.className}
                    </span>
                    <span aria-hidden="true">·</span>
                    <SubjectLabel
                      code={doc.subjectCode}
                      name={doc.subjectName}
                      truncate
                      nameClassName="font-medium text-base-content/80"
                    />
                  </div>
                </div>
                <Link
                  to="/supervisi"
                  search={{
                    tab: 'antrean',
                    documentStatus: 'menunggu_review',
                    search: doc.title,
                  }}
                  className="btn btn-ghost btn-xs text-primary"
                >
                  Tinjau
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-field border border-base-300/70 bg-base-200/30 px-3.5 py-2.5 text-xs text-base-content/70">
            Tidak ada perangkat ajar yang sedang menunggu review saat ini.
          </p>
        )}
      </Card>

      {/* Ringkasan Tugas Online Seluruh Sekolah (Mode Pantau Baca-Saja) */}
      <Card as="section" padding="md">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-base-content">
                <FileCheck2 className="h-4 w-4 text-primary" aria-hidden="true" />
                Ringkasan Tugas Online
              </h2>
              <Badge variant="primary" size="sm">
                {data.onlineAssignmentsSummary.totalPublished} Terbit
              </Badge>
              <Badge variant="info" size="xs">
                Hanya Baca
              </Badge>
            </div>
            <p className="text-xs text-base-content/70 sm:text-sm tabular-nums">
              Guru menerbitkan:{' '}
              <strong className="text-base-content">
                {data.onlineAssignmentsSummary.teachersWithPublishedCount}
              </strong>
              {' · '}Terkumpul:{' '}
              <strong className="text-base-content">
                {data.onlineAssignmentsSummary.totalSubmittedAttempts}
              </strong>
              {' · '}Sudah dinilai:{' '}
              <strong className="text-base-content">
                {data.onlineAssignmentsSummary.totalGradedAttempts}
              </strong>
              {' · '}Draft:{' '}
              <strong className="text-base-content">
                {data.onlineAssignmentsSummary.totalDraft}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <LinkButton to="/tugas" variant="outline" size="xs" icon={FileCheck2}>
              Pantau Daftar Tugas
            </LinkButton>
            <LinkButton
              to="/analisis-soal"
              search={{ source: ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT }}
              variant="ghost"
              size="xs"
              icon={BarChart3}
              className="text-primary"
            >
              Analisis Soal Tugas
            </LinkButton>
          </div>
        </div>

        {data.onlineAssignmentsSummary.recentPublishedAssignments.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={FileCheck2}
              title="Belum ada tugas online terbit"
              description="Belum ada guru yang menerbitkan tugas online pada tahun ajaran aktif."
            />
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-base-300 rounded-field border border-base-300 bg-base-200/30">
            {data.onlineAssignmentsSummary.recentPublishedAssignments.map((task) => (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral" size="xs">
                      Kelas {task.className}
                    </Badge>
                    <span className="truncate font-medium text-base-content">{task.title}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-base-content/70">
                    <span>{task.teacherName}</span>
                    <span aria-hidden="true">·</span>
                    <SubjectLabel
                      code={task.subjectCode}
                      name={task.subjectName}
                      truncate
                      nameClassName="font-medium text-base-content/80"
                    />
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      Mengumpulkan:{' '}
                      <strong className="text-base-content">
                        {task.submittedCount}/{task.totalStudents}
                      </strong>{' '}
                      ({task.gradedCount} dinilai)
                    </span>
                    {task.dueAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Tenggat: {formatDashboardDateTimeShort(task.dueAt)}
                        </span>
                      </>
                    ) : null}
                  </div>
                </div>

                <Link
                  to="/tugas/$tugasId/pengerjaan"
                  params={{ tugasId: task.id }}
                  className="btn btn-ghost btn-xs text-primary"
                >
                  Lihat
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Grafik Kehadiran Seluruh Sekolah */}
      <AttendanceChartCard
        title="Grafik Kehadiran Siswa per Kelas"
        description={`Perbandingan persentase kehadiran seluruh kelas pada ${periodDescription.toLowerCase()}.`}
        points={data.attendanceChart}
        averagePercentage={data.averageAttendancePercentage}
        attendanceRule={attendanceRule}
        emptyDescription="Belum ada catatan presensi siswa pada periode yang dipilih."
      />

      {/* Pantauan Progres Ketercapaian Materi Seluruh Guru (hanya baca) */}
      <HeadmasterMaterialProgressCard
        summary={data.materialProgressSummary}
        rows={data.teacherMaterialProgress}
        progressFilter={searchState.progressFilter}
        onProgressFilterChange={(nextFilter) =>
          onSearchStateChange({
            ...searchState,
            progressFilter: nextFilter,
          })
        }
      />

      {/* Tabel Status Kelengkapan per Guru */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-base-content">
            Status Kelengkapan Administrasi per Guru
          </h2>
          <p className="text-sm text-base-content/70">
            Pantau guru yang sudah atau belum mengisi jurnal mengajar, presensi, dan nilai pada{' '}
            {periodDescription.toLowerCase()}.
          </p>
        </div>

        <DataTable
          data={data.teacherCompleteness.items}
          columns={columns}
          manualMode
          totalRows={data.teacherCompleteness.total}
          searchState={{
            search: searchState.search,
            sortBy: searchState.sortBy,
            sortDir: searchState.sortDir,
            page: searchState.page,
            pageSize: searchState.pageSize,
          }}
          onSearchStateChange={(tableNext) =>
            onSearchStateChange({
              ...searchState,
              ...tableNext,
            })
          }
          searchPlaceholder="Cari nama guru, email, atau NIP..."
          emptyTitle="Belum ada data guru yang sesuai"
          emptyDescription="Ubah kata kunci pencarian atau filter status untuk melihat daftar guru."
          toolbarExtra={
            <div className="flex flex-wrap items-center gap-2">
              <Select
                fullWidth={false}
                value={searchState.status}
                onChange={(nextStatus) =>
                  onSearchStateChange({
                    ...searchState,
                    status: nextStatus,
                    page: 1,
                  })
                }
                ariaLabel="Filter status kelengkapan guru"
                options={[
                  { value: 'all', label: 'Semua Status' },
                  { value: 'complete', label: 'Lengkap' },
                  { value: 'incomplete', label: 'Belum Lengkap' },
                ]}
              />

              {searchState.status !== 'all' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={RotateCcw}
                  onClick={() =>
                    onSearchStateChange({
                      ...searchState,
                      status: 'all',
                      page: 1,
                    })
                  }
                  className="min-h-9! text-base-content/70"
                >
                  Reset Filter
                </Button>
              ) : null}
            </div>
          }
        />
      </section>
    </div>
  )
}
