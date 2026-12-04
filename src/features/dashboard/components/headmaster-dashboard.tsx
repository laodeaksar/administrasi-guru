import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  Users,
  XCircle,
} from 'lucide-react'
import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { Tabs } from '@/components/ui/tabs'
import { ATTENDANCE_PERIOD_TABS } from '@/shared/constants/academic'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import type { DashboardSearchParams } from '@/shared/schemas/dashboard'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type {
  HeadmasterDashboardDataDto,
  TeacherCompletenessRowDto,
} from '@/shared/types/dashboard'
import { formatDashboardMonthLabel, formatMetricNumber } from '../utils/dashboard-format'
import { AttendanceChartCard } from './attendance-chart-card'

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

  const columns = useMemo<DataTableColumnDef<TeacherCompletenessRowDto>[]>(
    () => [
      {
        id: 'teacherName',
        accessorKey: 'teacherName',
        header: 'Guru',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[170px]">
            <p className="font-medium text-base-content">{row.original.teacherName}</p>
            <p className="text-xs text-base-content/60">
              {row.original.teacherNip ? `NIP ${row.original.teacherNip} · ` : ''}
              {row.original.assignmentCount} penugasan
            </p>
          </div>
        ),
      },
      {
        id: 'journalCount',
        accessorKey: 'journalCount',
        header: 'Jurnal Mengajar',
        enableSorting: true,
        cell: ({ row }) =>
          row.original.hasJournal ? (
            <Badge variant="success" size="sm" icon={CheckCircle2} className="tabular-nums">
              Sudah ({row.original.journalCount})
            </Badge>
          ) : (
            <Badge variant="warning" size="sm" icon={XCircle}>
              Belum
            </Badge>
          ),
      },
      {
        id: 'attendanceEntryCount',
        accessorKey: 'attendanceEntryCount',
        header: 'Presensi',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.hasAttendance ? (
            <Badge variant="success" size="sm" icon={CheckCircle2}>
              Sudah
            </Badge>
          ) : (
            <Badge variant="warning" size="sm" icon={XCircle}>
              Belum
            </Badge>
          ),
      },
      {
        id: 'assessmentCount',
        accessorKey: 'assessmentCount',
        header: 'Nilai Siswa',
        enableSorting: true,
        cell: ({ row }) =>
          row.original.hasGrades ? (
            <Badge variant="success" size="sm" icon={CheckCircle2} className="tabular-nums">
              Sudah ({row.original.assessmentCount} asesmen)
            </Badge>
          ) : (
            <Badge variant="warning" size="sm" icon={XCircle}>
              Belum
            </Badge>
          ),
      },
      {
        id: 'isComplete',
        accessorKey: 'isComplete',
        header: 'Status Periode',
        enableSorting: true,
        cell: ({ row }) =>
          row.original.assignmentCount === 0 ? (
            <Badge variant="neutral" size="sm">
              Belum Ada Penugasan
            </Badge>
          ) : row.original.isComplete ? (
            <Badge variant="success" size="sm" icon={CheckCircle2}>
              Lengkap
            </Badge>
          ) : (
            <Badge variant="error" size="sm" icon={AlertTriangle}>
              Belum Lengkap
            </Badge>
          ),
      },
    ],
    [],
  )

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
              <input
                type="month"
                value={activeMonth}
                onChange={(e) =>
                  onSearchStateChange({
                    ...searchState,
                    month: e.target.value,
                    page: 1,
                  })
                }
                aria-label="Pilih bulan pemantauan"
                className="input input-bordered input-sm min-h-9 w-44 bg-base-100"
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

      {/* Grafik Kehadiran Seluruh Sekolah */}
      <AttendanceChartCard
        title="Grafik Kehadiran Siswa per Kelas"
        description={`Perbandingan persentase kehadiran seluruh kelas pada ${periodDescription.toLowerCase()}.`}
        points={data.attendanceChart}
        averagePercentage={data.averageAttendancePercentage}
        attendanceRule={attendanceRule}
        emptyDescription="Belum ada catatan presensi siswa pada periode yang dipilih."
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
              <select
                value={searchState.status}
                onChange={(e) =>
                  onSearchStateChange({
                    ...searchState,
                    status: e.target.value as 'all' | 'complete' | 'incomplete',
                    page: 1,
                  })
                }
                aria-label="Filter status kelengkapan guru"
                className="select select-bordered select-sm min-h-9 bg-base-100"
              >
                <option value="all">Semua Status</option>
                <option value="complete">Lengkap</option>
                <option value="incomplete">Belum Lengkap</option>
              </select>

              {searchState.status !== 'all' ? (
                <button
                  type="button"
                  onClick={() =>
                    onSearchStateChange({
                      ...searchState,
                      status: 'all',
                      page: 1,
                    })
                  }
                  className="btn btn-ghost btn-sm min-h-9 gap-1.5 text-base-content/70"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Filter</span>
                </button>
              ) : null}
            </div>
          }
        />
      </section>
    </div>
  )
}
