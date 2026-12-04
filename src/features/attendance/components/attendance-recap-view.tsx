import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  Calendar,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  UserCheck,
} from 'lucide-react'
import { type ReactNode, useMemo } from 'react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { useAttendanceRecapQuery } from '@/features/attendance/queries/attendance-queries'
import { getErrorMessage } from '@/lib/api-error'
import { ATTENDANCE_PERIOD_TABS } from '@/shared/constants/academic'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import {
  type AttendanceRecapSearchParams,
  getCurrentYearMonth,
} from '@/shared/schemas/attendance'
import type { AttendanceRecapRowDto } from '@/shared/types/attendance'

export interface AttendanceRecapViewProps {
  role: UserRole
  searchState: AttendanceRecapSearchParams
  onSearchStateChange: (next: AttendanceRecapSearchParams) => void
  exportActions?: ReactNode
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

// Halaman Rekap Presensi (/presensi): persentase kehadiran per bulan dan per semester
// mengikuti pengaturan Sakit/Izin di /pengaturan/presensi
export function AttendanceRecapView({
  role,
  searchState,
  onSearchStateChange,
  exportActions,
}: AttendanceRecapViewProps) {
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const recapQuery = useAttendanceRecapQuery(searchState)

  const isAdmin = role === USER_ROLES.ADMIN
  const isTeacher = role === USER_ROLES.TEACHER
  const isStudent = role === USER_ROLES.STUDENT

  const data = recapQuery.data
  const activeAcademicYear = data?.activeAcademicYear ?? null
  const attendanceRule = data?.attendanceRule
  const activeMonth = searchState.month || data?.month || getCurrentYearMonth()

  const classes = data?.classes ?? []
  const rawAssignments = data?.assignments

  // Saring daftar penugasan sesuai kelas yang dipilih agar pilihan tetap relevan
  const filteredAssignments = useMemo(() => {
    if (!rawAssignments) return []
    if (searchState.classId === 'all') return rawAssignments
    return rawAssignments.filter((item) => item.classId === searchState.classId)
  }, [rawAssignments, searchState.classId])

  const hasExtraFilters =
    !isStudent && (searchState.classId !== 'all' || searchState.subjectAssignmentId !== 'all')

  const periodTabs = useMemo(
    () =>
      ATTENDANCE_PERIOD_TABS.map((tab) => ({
        value: tab.value,
        label: tab.label,
        icon: tab.value === 'semester' ? CalendarRange : CalendarDays,
      })),
    [],
  )

  const columns = useMemo<DataTableColumnDef<AttendanceRecapRowDto>[]>(() => {
    const numericCols: DataTableColumnDef<AttendanceRecapRowDto>[] = [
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
        cell: ({ row }) => (
          <span className="font-medium text-info">{row.original.excusedCount}</span>
        ),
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
    ]

    if (isStudent) {
      return [
        {
          id: 'subjectName',
          accessorKey: 'subjectName',
          header: 'Mata Pelajaran',
          enableSorting: true,
          cell: ({ row }) => (
            <div className="min-w-[160px]">
              <p className="font-medium text-base-content">{row.original.subjectName}</p>
              <p className="text-xs text-base-content/60">
                {row.original.subjectCode ? `${row.original.subjectCode} · ` : ''}
                {row.original.teacherName ?? 'Guru pengampu'}
              </p>
            </div>
          ),
        },
        ...numericCols,
      ]
    }

    return [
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
        id: 'className',
        accessorKey: 'className',
        header: 'Kelas & Mapel',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary" size="xs">
                {row.original.className}
              </Badge>
              <span className="font-medium text-base-content">{row.original.subjectName}</span>
            </div>
            {row.original.teacherName ? (
              <p className="mt-0.5 text-xs text-base-content/60">{row.original.teacherName}</p>
            ) : null}
          </div>
        ),
      },
      ...numericCols,
    ]
  }, [isStudent])

  const resetFilters = () => {
    onSearchStateChange({
      ...searchState,
      classId: 'all',
      subjectAssignmentId: 'all',
      page: 1,
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Rekap Presensi"
        description={
          isStudent
            ? 'Lihat ringkasan kehadiran Anda per bulan dan per semester berdasarkan catatan guru.'
            : 'Rekap otomatis persentase kehadiran siswa per bulan dan per semester sesuai aturan sekolah.'
        }
        actions={
          activeAcademicYear || (isAdmin && attendanceRule?.configured) ? (
            <>
              {activeAcademicYear ? (
                <Badge variant="primary" size="md" icon={Calendar}>
                  {activeAcademicYear.name} · Semester{' '}
                  {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
                </Badge>
              ) : null}
              {activeAcademicYear && attendanceRule?.configured ? exportActions : null}
              {isTeacher && activeAcademicYear && attendanceRule?.configured ? (
                <HeaderButton
                  icon={Plus}
                  onClick={() =>
                    void navigate({
                      to: '/jurnal-mengajar/catat',
                      search: {
                        assignmentId: '',
                        date: '',
                        journalId: '',
                        redirect: currentHref,
                      },
                    })
                  }
                >
                  Catat Jurnal &amp; Presensi
                </HeaderButton>
              ) : isAdmin && attendanceRule?.configured ? (
                <HeaderButton
                  variant="outline"
                  icon={Settings}
                  onClick={() =>
                    void navigate({
                      to: '/pengaturan/presensi',
                      search: { redirect: currentHref },
                    })
                  }
                >
                  Aturan Presensi
                </HeaderButton>
              ) : null}
            </>
          ) : undefined
        }
      />

      {recapQuery.isLoading && !data ? (
        <LoadingState variant="table" rows={6} columns={7} label="Menghitung rekap presensi..." />
      ) : recapQuery.isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat rekap presensi"
          description={getErrorMessage(recapQuery.error, 'Data rekap presensi belum dapat diambil.')}
          action={
            <button
              type="button"
              onClick={() => void recapQuery.refetch()}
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
          description={
            isAdmin
              ? 'Aktifkan satu tahun ajaran terlebih dahulu agar rekap presensi dapat ditampilkan.'
              : 'Admin sekolah belum mengaktifkan tahun ajaran. Hubungi Admin sekolah.'
          }
          action={
            isAdmin ? (
              <button
                type="button"
                onClick={() => void navigate({ to: '/pengaturan/tahun-ajaran' })}
                className="btn btn-primary btn-sm min-h-10"
              >
                Atur Tahun Ajaran
              </button>
            ) : undefined
          }
        />
      ) : !data.attendanceRule.configured ? (
        <EmptyState
          icon={Settings}
          title="Pengaturan presensi belum diisi"
          description={
            isAdmin
              ? 'Atur terlebih dahulu apakah status Sakit dan Izin dihitung hadir atau tidak agar persentase kehadiran dapat dihitung otomatis dengan tepat.'
              : 'Persentase kehadiran belum dapat dihitung karena Admin sekolah belum mengisi pengaturan Sakit dan Izin di Pengaturan Presensi.'
          }
          action={
            isAdmin ? (
              <button
                type="button"
                onClick={() =>
                  void navigate({
                    to: '/pengaturan/presensi',
                    search: { redirect: currentHref },
                  })
                }
                className="btn btn-primary btn-sm min-h-10 gap-1.5"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Buka Pengaturan Presensi</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Kartu profil pribadi khusus Siswa */}
          {isStudent && data.studentProfile ? (
            <div className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-semibold text-base-content">{data.studentProfile.name}</p>
                  <p className="text-xs text-base-content/65 tabular-nums">
                    NISN {data.studentProfile.nisn}
                    {data.studentProfile.className ? ` · Kelas ${data.studentProfile.className}` : ''}
                  </p>
                </div>
              </div>
              <Badge variant="info" size="sm">
                Data Pribadi Anda
              </Badge>
            </div>
          ) : null}

          {/* Baris pemilih periode (Per Semester / Per Bulan) & info aturan perhitungan */}
          <div className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-3">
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
                ariaLabel="Pilih periode rekap presensi"
              />

              {searchState.period === 'month' ? (
                <div className="flex items-center gap-2">
                  <label htmlFor="attendance-month-input" className="text-xs font-medium text-base-content/70">
                    Bulan:
                  </label>
                  <input
                    id="attendance-month-input"
                    type="month"
                    value={activeMonth}
                    onChange={(event) =>
                      onSearchStateChange({
                        ...searchState,
                        month: event.target.value,
                        page: 1,
                      })
                    }
                    className="input input-sm min-h-9 w-44 border-base-300 bg-base-100 tabular-nums text-base-content"
                  />
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-base-content/65">Aturan hitung:</span>
              <Badge variant={data.attendanceRule.sickCountsAsPresent ? 'success' : 'neutral'} size="sm">
                Sakit: {data.attendanceRule.sickCountsAsPresent ? 'Dihitung Hadir' : 'Tidak Hadir'}
              </Badge>
              <Badge variant={data.attendanceRule.excusedCountsAsPresent ? 'success' : 'neutral'} size="sm">
                Izin: {data.attendanceRule.excusedCountsAsPresent ? 'Dihitung Hadir' : 'Tidak Hadir'}
              </Badge>
              {isTeacher && data.isHomeroomTeacher ? (
                <Badge variant="info" size="sm" icon={UserCheck}>
                  Termasuk Kelas Perwalian
                </Badge>
              ) : null}
            </div>
          </div>

          {/* Ringkasan metrik kehadiran */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
              <p className="text-xs text-base-content/65">
                {searchState.period === 'month' ? `Periode ${formatMonthLabel(activeMonth)}` : 'Total Pertemuan'}
              </p>
              <p className="mt-1 text-xl font-bold text-base-content tabular-nums">
                {data.totals.totalMeetings}
              </p>
            </div>
            <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
              <p className="text-xs text-base-content/65">Hadir</p>
              <p className="mt-1 text-xl font-bold text-success tabular-nums">
                {data.totals.presentCount}
              </p>
            </div>
            <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
              <p className="text-xs text-base-content/65">Sakit</p>
              <p className="mt-1 text-xl font-bold text-warning tabular-nums">
                {data.totals.sickCount}
              </p>
            </div>
            <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
              <p className="text-xs text-base-content/65">Izin</p>
              <p className="mt-1 text-xl font-bold text-info tabular-nums">
                {data.totals.excusedCount}
              </p>
            </div>
            <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
              <p className="text-xs text-base-content/65">Alpa</p>
              <p className="mt-1 text-xl font-bold text-error tabular-nums">
                {data.totals.absentCount}
              </p>
            </div>
            <div className="rounded-box border border-primary/30 bg-primary/5 p-3.5">
              <p className="text-xs font-medium text-primary">Persentase Kehadiran</p>
              <p className="mt-1 text-xl font-bold text-primary tabular-nums">
                {data.totals.totalMeetings > 0
                  ? `${data.totals.attendancePercentage.toFixed(1)}%`
                  : '—'}
              </p>
            </div>
          </div>

          {/* Tabel rekap presensi */}
          <DataTable
            data={data.items}
            columns={columns}
            manualMode
            totalRows={data.total}
            isLoading={recapQuery.isFetching && !recapQuery.isLoading}
            searchState={{
              search: searchState.search,
              sortBy: searchState.sortBy,
              sortDir: searchState.sortDir,
              page: searchState.page,
              pageSize: searchState.pageSize,
            }}
            onSearchStateChange={(nextTableState) => {
              onSearchStateChange({
                ...searchState,
                ...nextTableState,
              })
            }}
            searchPlaceholder={
              isStudent
                ? 'Cari nama mata pelajaran...'
                : 'Cari nama siswa, NISN, kelas, atau mapel...'
            }
            emptyTitle={
              hasExtraFilters
                ? 'Tidak ada rekap yang cocok'
                : 'Belum ada data presensi pada periode ini'
            }
            emptyDescription={
              hasExtraFilters
                ? 'Coba ubah filter kelas atau mata pelajaran untuk melihat rekap lainnya.'
                : searchState.period === 'month'
                  ? `Belum ada catatan jurnal dan presensi pada ${formatMonthLabel(activeMonth)}.`
                  : 'Rekap kehadiran akan muncul otomatis setelah guru mencatat jurnal dan presensi siswa.'
            }
            emptyAction={
              hasExtraFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset Filter</span>
                </button>
              ) : isTeacher ? (
                <button
                  type="button"
                  onClick={() =>
                    void navigate({
                      to: '/jurnal-mengajar/catat',
                      search: {
                        assignmentId: '',
                        date: '',
                        journalId: '',
                        redirect: currentHref,
                      },
                    })
                  }
                  className="btn btn-primary btn-sm min-h-10 gap-1.5"
                >
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Catat Jurnal &amp; Presensi</span>
                </button>
              ) : undefined
            }
            toolbarExtra={
              !isStudent ? (
                <>
                  {classes.length > 0 ? (
                    <select
                      value={searchState.classId}
                      onChange={(event) =>
                        onSearchStateChange({
                          ...searchState,
                          classId: event.target.value,
                          subjectAssignmentId: 'all',
                          page: 1,
                        })
                      }
                      aria-label="Filter kelas"
                      className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                    >
                      <option value="all">Semua Kelas</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {filteredAssignments.length > 0 ? (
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
                      {filteredAssignments.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {hasExtraFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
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
  )
}
