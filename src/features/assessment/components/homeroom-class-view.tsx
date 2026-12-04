import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  Eye,
  RefreshCw,
  RotateCcw,
  School,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react'
import { useMemo } from 'react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { useHomeroomClassQuery } from '@/features/assessment/queries/assessment-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  ATTENDANCE_PERIOD_TABS,
  HOMEROOM_VIEW_TABS,
} from '@/shared/constants/academic'
import type { HomeroomClassSearchParams } from '@/shared/schemas/assessment'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import type { GradeRecapRowDto } from '@/shared/types/assessment'
import type { AttendanceRecapRowDto } from '@/shared/types/attendance'
import { formatScoreValue } from '../utils/assessment-format'

export interface HomeroomClassViewProps {
  searchState: HomeroomClassSearchParams
  onSearchStateChange: (next: HomeroomClassSearchParams) => void
}

function getAttendanceBadgeVariant(percentage: number, totalMeetings: number): BadgeVariant {
  if (totalMeetings === 0) return 'neutral'
  if (percentage >= 90) return 'success'
  if (percentage >= 75) return 'warning'
  return 'error'
}

function formatMonthLabel(yearMonth: string): string {
  const parts = yearMonth.split('-')
  if (parts.length !== 2) return yearMonth
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1)
  if (Number.isNaN(date.getTime())) return yearMonth
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date)
}

// Halaman Kelas Perwalian (/kelas-perwalian) — khusus Wali Kelas, hanya membaca
// Menampilkan rekap nilai & presensi lintas semua mata pelajaran di kelas perwaliannya
export function HomeroomClassView({
  searchState,
  onSearchStateChange,
}: HomeroomClassViewProps) {
  const homeroomQuery = useHomeroomClassQuery(searchState)

  const data = homeroomQuery.data
  const activeAcademicYear = data?.activeAcademicYear ?? null
  const homeroomClasses = data?.homeroomClasses ?? []
  const selectedClass = data?.selectedClass ?? null
  const assignments = data?.assignments ?? []
  const activeMonth = searchState.month || data?.month || getCurrentYearMonth()

  const hasSubjectFilter = searchState.subjectAssignmentId !== 'all'

  const mainTabs = useMemo(
    () =>
      HOMEROOM_VIEW_TABS.map((item) => ({
        value: item.value,
        label: item.label,
        icon: item.value === 'grades' ? Award : ClipboardCheck,
      })),
    [],
  )

  const periodTabs = useMemo(
    () =>
      ATTENDANCE_PERIOD_TABS.map((item) => ({
        value: item.value,
        label: item.label,
        icon: item.value === 'semester' ? CalendarRange : CalendarDays,
      })),
    [],
  )

  const gradeColumns = useMemo<DataTableColumnDef<GradeRecapRowDto>[]>(
    () => [
      {
        id: 'studentName',
        accessorKey: 'studentName',
        header: 'Siswa',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <p className="font-medium text-base-content">{row.original.studentName}</p>
            <p className="text-xs text-base-content/60 tabular-nums">NISN {row.original.nisn}</p>
          </div>
        ),
      },
      {
        id: 'subjectName',
        accessorKey: 'subjectName',
        header: 'Mata Pelajaran',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <p className="font-medium text-base-content">{row.original.subjectName}</p>
            <p className="text-xs text-base-content/60">
              {row.original.subjectCode} · {row.original.teacherName}
            </p>
          </div>
        ),
      },
      {
        id: 'components',
        header: 'Rincian Komponen & Bobot',
        enableSorting: false,
        cell: ({ row }) => {
          const cats = row.original.categoryScores
          if (cats.length === 0) {
            return <span className="text-xs text-base-content/50">Kategori belum diatur</span>
          }
          return (
            <div className="flex flex-wrap gap-1.5">
              {cats.map((cat) => (
                <Badge
                  key={cat.categoryId}
                  variant={cat.averageScore !== null ? 'neutral' : 'warning'}
                  size="xs"
                  className="tabular-nums"
                >
                  {cat.categoryName} ({cat.weight}%): {formatScoreValue(cat.averageScore)}
                </Badge>
              ))}
            </div>
          )
        },
      },
      {
        id: 'finalScore',
        accessorKey: 'finalScore',
        header: 'Nilai Akhir',
        enableSorting: true,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => {
          const { finalScore, isPassed } = row.original
          if (finalScore === null) {
            return <Badge variant="neutral" size="sm">Belum ada nilai</Badge>
          }
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Badge variant={isPassed === false ? 'error' : 'success'} size="sm">
                {formatScoreValue(finalScore)}
              </Badge>
              {isPassed !== null ? (
                <span
                  className={`text-xs font-medium ${isPassed ? 'text-success' : 'text-error'}`}
                >
                  {isPassed ? 'Tuntas' : 'Belum Tuntas'}
                </span>
              ) : null}
            </div>
          )
        },
      },
    ],
    [],
  )

  const attendanceColumns = useMemo<DataTableColumnDef<AttendanceRecapRowDto>[]>(
    () => [
      {
        id: 'studentName',
        accessorKey: 'studentName',
        header: 'Siswa',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <p className="font-medium text-base-content">{row.original.studentName}</p>
            <p className="text-xs text-base-content/60 tabular-nums">NISN {row.original.nisn}</p>
          </div>
        ),
      },
      {
        id: 'subjectName',
        accessorKey: 'subjectName',
        header: 'Mata Pelajaran',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <p className="font-medium text-base-content">{row.original.subjectName}</p>
            {row.original.teacherName ? (
              <p className="text-xs text-base-content/60">{row.original.teacherName}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'presentCount',
        accessorKey: 'presentCount',
        header: 'Hadir',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <span className="font-medium text-success">{row.original.presentCount}</span>
        ),
      },
      {
        id: 'sickCount',
        accessorKey: 'sickCount',
        header: 'Sakit',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <span className="font-medium text-warning">{row.original.sickCount}</span>
        ),
      },
      {
        id: 'excusedCount',
        accessorKey: 'excusedCount',
        header: 'Izin',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => <span className="font-medium text-info">{row.original.excusedCount}</span>,
      },
      {
        id: 'absentCount',
        accessorKey: 'absentCount',
        header: 'Alpa',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <span className="font-medium text-error">{row.original.absentCount}</span>
        ),
      },
      {
        id: 'totalMeetings',
        accessorKey: 'totalMeetings',
        header: 'Total',
        enableSorting: true,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <span className="font-medium text-base-content">{row.original.totalMeetings}</span>
        ),
      },
      {
        id: 'attendancePercentage',
        accessorKey: 'attendancePercentage',
        header: 'Kehadiran',
        enableSorting: true,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => {
          const pct = row.original.attendancePercentage
          return (
            <Badge
              variant={getAttendanceBadgeVariant(pct, row.original.totalMeetings)}
              size="sm"
              className="tabular-nums"
            >
              {row.original.totalMeetings > 0 ? `${pct.toFixed(1)}%` : '—'}
            </Badge>
          )
        },
      },
    ],
    [],
  )

  const resetSubjectFilter = () => {
    onSearchStateChange({
      ...searchState,
      subjectAssignmentId: 'all',
      page: 1,
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelas Perwalian"
        description="Pantau rekap nilai dan rekap presensi seluruh mata pelajaran untuk kelas perwalian Anda (hanya membaca)."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {activeAcademicYear ? (
              <Badge variant="primary" size="md" icon={Calendar}>
                {activeAcademicYear.name} · Semester{' '}
                {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
              </Badge>
            ) : null}
            <Badge variant="info" size="md" icon={Eye}>
              Hanya Membaca
            </Badge>
          </div>
        }
      />

      {homeroomQuery.isLoading && !data ? (
        <LoadingState variant="table" rows={6} columns={6} label="Memuat data kelas perwalian..." />
      ) : homeroomQuery.isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat kelas perwalian"
          description={getErrorMessage(
            homeroomQuery.error,
            'Data kelas perwalian belum dapat diambil.',
          )}
          action={
            <button
              type="button"
              onClick={() => void homeroomQuery.refetch()}
              className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Muat Ulang</span>
            </button>
          }
        />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran aktif belum diatur"
          description="Admin sekolah belum mengaktifkan tahun ajaran pada sistem."
        />
      ) : !selectedClass ? (
        <EmptyState
          icon={School}
          title="Belum ada kelas perwalian"
          description="Anda belum ditugaskan sebagai Wali Kelas pada tahun ajaran aktif."
        />
      ) : (
        <div className="space-y-5">
          {/* Kartu ringkasan kelas perwalian */}
          <div className="flex flex-col gap-4 rounded-box border border-base-300 bg-base-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                <UserCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-base-content">
                    Kelas {selectedClass.name}
                  </h2>
                  <Badge variant="neutral" size="xs">
                    Tingkat {selectedClass.gradeLevel}
                  </Badge>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-base-content/65">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Users className="h-3.5 w-3.5" aria-hidden="true" />
                    {selectedClass.studentCount} siswa aktif
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                    {selectedClass.subjectCount} mata pelajaran
                  </span>
                </div>
              </div>
            </div>

            {homeroomClasses.length > 1 ? (
              <div className="w-full sm:w-56">
                <label
                  htmlFor="homeroom-class-select"
                  className="mb-1 block text-xs font-medium text-base-content/70"
                >
                  Pilih Kelas Perwalian
                </label>
                <select
                  id="homeroom-class-select"
                  value={selectedClass.id}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      classId: event.target.value,
                      subjectAssignmentId: 'all',
                      page: 1,
                    })
                  }
                  className="select select-sm min-h-10 w-full border-base-300 bg-base-100 text-base-content"
                >
                  {homeroomClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      Kelas {cls.name} ({cls.studentCount} siswa)
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
          </div>

          {/* Baris tab utama (Rekap Nilai / Rekap Presensi) */}
          <div className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              items={mainTabs}
              value={searchState.tab}
              onChange={(nextTab) =>
                onSearchStateChange({
                  ...searchState,
                  tab: nextTab,
                  sortBy: 'studentName',
                  sortDir: 'asc',
                  page: 1,
                })
              }
              ariaLabel="Pilih tampilan rekap kelas perwalian"
            />

            {searchState.tab === 'grades' && data.gradingRule.configured ? (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <Badge variant="neutral" size="sm" className="tabular-nums">
                  Rentang: {data.gradingRule.minScore}–{data.gradingRule.maxScore}
                </Badge>
                <Badge variant="info" size="sm" className="tabular-nums">
                  Ketuntasan: {data.gradingRule.passingGrade}
                </Badge>
              </div>
            ) : searchState.tab === 'attendance' && data.attendanceRule.configured ? (
              <div className="flex flex-wrap items-center gap-2">
                <Tabs
                  items={periodTabs}
                  value={searchState.period}
                  onChange={(nextPeriod) =>
                    onSearchStateChange({
                      ...searchState,
                      period: nextPeriod,
                      month: nextPeriod === 'month' ? activeMonth : searchState.month,
                      page: 1,
                    })
                  }
                  size="xs"
                  ariaLabel="Pilih periode presensi kelas perwalian"
                />
                {searchState.period === 'month' ? (
                  <input
                    type="month"
                    value={activeMonth}
                    onChange={(event) =>
                      onSearchStateChange({
                        ...searchState,
                        month: event.target.value,
                        page: 1,
                      })
                    }
                    aria-label="Pilih bulan rekap presensi"
                    className="input input-sm min-h-9 w-40 border-base-300 bg-base-100 tabular-nums text-base-content"
                  />
                ) : null}
              </div>
            ) : null}
          </div>

          {/* Konten Tab Rekap Nilai */}
          {searchState.tab === 'grades' ? (
            !data.gradingRule.configured ? (
              <EmptyState
                icon={Settings}
                title="Pengaturan penilaian belum diisi"
                description="Rekap nilai lintas mata pelajaran belum dapat dihitung karena Admin sekolah belum mengisi Pengaturan Penilaian."
              />
            ) : (
              <DataTable
                data={data.gradeRecap.items}
                columns={gradeColumns}
                manualMode
                totalRows={data.gradeRecap.total}
                isLoading={homeroomQuery.isFetching && !homeroomQuery.isLoading}
                searchState={{
                  search: searchState.search,
                  sortBy: searchState.sortBy,
                  sortDir: searchState.sortDir,
                  page: searchState.page,
                  pageSize: searchState.pageSize,
                }}
                onSearchStateChange={(nextTableState) =>
                  onSearchStateChange({
                    ...searchState,
                    ...nextTableState,
                  })
                }
                searchPlaceholder="Cari nama siswa, NISN, mata pelajaran, atau guru..."
                emptyTitle={
                  hasSubjectFilter ? 'Tidak ada nilai untuk mapel ini' : 'Belum ada data nilai'
                }
                emptyDescription={
                  hasSubjectFilter
                    ? 'Coba pilih mata pelajaran lain atau tampilkan semua mata pelajaran.'
                    : 'Rekap nilai lintas mata pelajaran akan muncul setelah guru mata pelajaran menginput nilai siswa.'
                }
                emptyAction={
                  hasSubjectFilter ? (
                    <button
                      type="button"
                      onClick={resetSubjectFilter}
                      className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tampilkan Semua Mapel</span>
                    </button>
                  ) : undefined
                }
                toolbarExtra={
                  assignments.length > 0 ? (
                    <>
                      <select
                        value={searchState.subjectAssignmentId}
                        onChange={(event) =>
                          onSearchStateChange({
                            ...searchState,
                            subjectAssignmentId: event.target.value,
                            page: 1,
                          })
                        }
                        aria-label="Filter mata pelajaran"
                        className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                      >
                        <option value="all">Semua Mata Pelajaran</option>
                        {assignments.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.subjectName} ({item.teacherName})
                          </option>
                        ))}
                      </select>
                      {hasSubjectFilter ? (
                        <button
                          type="button"
                          onClick={resetSubjectFilter}
                          className="btn btn-ghost btn-sm min-h-10 gap-1 text-base-content/75"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reset</span>
                        </button>
                      ) : null}
                    </>
                  ) : undefined
                }
              />
            )
          ) : !data.attendanceRule.configured ? (
            <EmptyState
              icon={Settings}
              title="Pengaturan presensi belum diisi"
              description="Persentase kehadiran kelas perwalian belum dapat dihitung karena Admin sekolah belum mengisi Pengaturan Presensi."
            />
          ) : (
            <div className="space-y-4">
              {/* Ringkasan metrik kehadiran kelas perwalian */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">
                    {searchState.period === 'month'
                      ? formatMonthLabel(activeMonth)
                      : 'Total Pertemuan'}
                  </p>
                  <p className="mt-1 text-xl font-bold text-base-content tabular-nums">
                    {data.attendanceRecap.totals.totalMeetings}
                  </p>
                </div>
                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Hadir</p>
                  <p className="mt-1 text-xl font-bold text-success tabular-nums">
                    {data.attendanceRecap.totals.presentCount}
                  </p>
                </div>
                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Sakit</p>
                  <p className="mt-1 text-xl font-bold text-warning tabular-nums">
                    {data.attendanceRecap.totals.sickCount}
                  </p>
                </div>
                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Izin</p>
                  <p className="mt-1 text-xl font-bold text-info tabular-nums">
                    {data.attendanceRecap.totals.excusedCount}
                  </p>
                </div>
                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Alpa</p>
                  <p className="mt-1 text-xl font-bold text-error tabular-nums">
                    {data.attendanceRecap.totals.absentCount}
                  </p>
                </div>
                <div className="rounded-box border border-primary/30 bg-primary/5 p-3.5">
                  <p className="text-xs font-medium text-primary">Kehadiran Kelas</p>
                  <p className="mt-1 text-xl font-bold text-primary tabular-nums">
                    {data.attendanceRecap.totals.totalMeetings > 0
                      ? `${data.attendanceRecap.totals.attendancePercentage.toFixed(1)}%`
                      : '—'}
                  </p>
                </div>
              </div>

              <DataTable
                data={data.attendanceRecap.items}
                columns={attendanceColumns}
                manualMode
                totalRows={data.attendanceRecap.total}
                isLoading={homeroomQuery.isFetching && !homeroomQuery.isLoading}
                searchState={{
                  search: searchState.search,
                  sortBy: searchState.sortBy,
                  sortDir: searchState.sortDir,
                  page: searchState.page,
                  pageSize: searchState.pageSize,
                }}
                onSearchStateChange={(nextTableState) =>
                  onSearchStateChange({
                    ...searchState,
                    ...nextTableState,
                  })
                }
                searchPlaceholder="Cari nama siswa, NISN, mata pelajaran, atau guru..."
                emptyTitle={
                  hasSubjectFilter
                    ? 'Tidak ada data presensi untuk mapel ini'
                    : 'Belum ada data presensi pada periode ini'
                }
                emptyDescription={
                  hasSubjectFilter
                    ? 'Coba pilih mata pelajaran lain atau tampilkan semua mata pelajaran.'
                    : 'Rekap kehadiran lintas mata pelajaran akan tampil otomatis setelah guru mencatat jurnal dan presensi.'
                }
                emptyAction={
                  hasSubjectFilter ? (
                    <button
                      type="button"
                      onClick={resetSubjectFilter}
                      className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Tampilkan Semua Mapel</span>
                    </button>
                  ) : undefined
                }
                toolbarExtra={
                  assignments.length > 0 ? (
                    <>
                      <select
                        value={searchState.subjectAssignmentId}
                        onChange={(event) =>
                          onSearchStateChange({
                            ...searchState,
                            subjectAssignmentId: event.target.value,
                            page: 1,
                          })
                        }
                        aria-label="Filter mata pelajaran"
                        className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                      >
                        <option value="all">Semua Mata Pelajaran</option>
                        {assignments.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.subjectName} ({item.teacherName})
                          </option>
                        ))}
                      </select>
                      {hasSubjectFilter ? (
                        <button
                          type="button"
                          onClick={resetSubjectFilter}
                          className="btn btn-ghost btn-sm min-h-10 gap-1 text-base-content/75"
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Reset</span>
                        </button>
                      ) : null}
                    </>
                  ) : undefined
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
