import { Link } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowRight,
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
import { DataTable } from '@/components/ui/data-table'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { Tabs } from '@/components/ui/tabs'
import { createHeadmasterCompletenessColumns } from '@/features/dashboard/columns/headmaster-columns'
import { ATTENDANCE_PERIOD_TABS } from '@/shared/constants/academic'
import { TEACHING_DOCUMENT_TYPE_LABELS } from '@/shared/constants/teaching-document'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import type { DashboardSearchParams } from '@/shared/schemas/dashboard'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { HeadmasterDashboardDataDto } from '@/shared/types/dashboard'
import { formatDashboardMonthLabel, formatMetricNumber } from '../utils/dashboard-format'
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-box border border-base-300 bg-base-100 p-4">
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
      </div>

      {/* Ringkasan Pantauan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Total Guru Aktif</span>
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {data.totalTeachers}
          </p>
          <p className="mt-1 text-xs text-base-content/60">guru terpantau di sistem</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Administrasi Lengkap</span>
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-success">
            {data.completeTeacherCount}
          </p>
          <p className="mt-1 text-xs text-base-content/60">jurnal, presensi, &amp; nilai terisi</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Belum Lengkap</span>
            <AlertTriangle className="h-4 w-4 text-warning" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-warning">
            {data.incompleteTeacherCount}
          </p>
          <p className="mt-1 text-xs text-base-content/60">perlu tindak lanjut periode ini</p>
        </div>

        <div className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
            <span>Rata-rata Kehadiran</span>
            <ClipboardCheck className="h-4 w-4 text-info" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
            {formatMetricNumber(data.averageAttendancePercentage, '%')}
          </p>
          <p className="mt-1 text-xs text-base-content/60">seluruh kelas ({periodDescription})</p>
        </div>
      </div>

      {/* Ringkasan Dokumen Perangkat Ajar Menunggu Review (Supervisi Digital) */}
      <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-5">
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
      </section>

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
