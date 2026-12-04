import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  BookOpenText,
  Calendar,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useDeleteJournalMutation,
  useJournalOptionsQuery,
  useTeachingJournalsQuery,
} from '@/features/journal/queries/journal-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { JournalSearchParams } from '@/shared/schemas/journal'
import type { TeachingJournalDetailDto, TeachingJournalListItemDto } from '@/shared/types/journal'
import { formatIndonesianDate, formatShortIndonesianDate } from '../utils/date-format'
import { JournalDetailModal } from './journal-detail-modal'

export interface JournalsViewProps {
  role: UserRole
  searchState: JournalSearchParams
  onSearchStateChange: (next: JournalSearchParams) => void
  exportActions?: ReactNode
}

// Halaman daftar Jurnal Mengajar (/jurnal-mengajar) dengan pencarian, rentang tanggal, dan filter di URL
export function JournalsView({
  role,
  searchState,
  onSearchStateChange,
  exportActions,
}: JournalsViewProps) {
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const confirm = useConfirm()
  const toast = useToast()

  const isTeacher = role === USER_ROLES.TEACHER
  const isAdmin = role === USER_ROLES.ADMIN
  const canFilterTeacher = role === USER_ROLES.ADMIN || role === USER_ROLES.HEADMASTER

  const [detailJournalId, setDetailJournalId] = useState<string | null>(null)

  const optionsQuery = useJournalOptionsQuery()
  const listQuery = useTeachingJournalsQuery(searchState)
  const deleteMutation = useDeleteJournalMutation()

  const activeAcademicYear =
    listQuery.data?.activeAcademicYear ?? optionsQuery.data?.activeAcademicYear ?? null
  const classes = optionsQuery.data?.classes ?? []
  const teachers = optionsQuery.data?.teachers ?? []
  const assignments = optionsQuery.data?.assignments ?? []

  const hasExtraFilters =
    searchState.classId !== 'all' ||
    searchState.subjectAssignmentId !== 'all' ||
    searchState.teacherId !== 'all' ||
    searchState.dateFrom !== '' ||
    searchState.dateTo !== ''

  const openCreateForm = () => {
    void navigate({
      to: '/jurnal-mengajar/catat',
      search: {
        assignmentId:
          isTeacher && searchState.subjectAssignmentId !== 'all'
            ? searchState.subjectAssignmentId
            : '',
        date: '',
        journalId: '',
        redirect: currentHref,
      },
    })
  }

  const openEditForm = useCallback(
    (item: Pick<TeachingJournalListItemDto, 'id' | 'subjectAssignmentId' | 'date'>) => {
      setDetailJournalId(null)
      void navigate({
        to: '/jurnal-mengajar/catat',
        search: {
          assignmentId: item.subjectAssignmentId,
          date: item.date,
          journalId: item.id,
          redirect: currentHref,
        },
      })
    },
    [currentHref, navigate],
  )

  const handleDelete = useCallback(
    async (item: TeachingJournalListItemDto) => {
      const confirmed = await confirm({
        title: 'Hapus Jurnal Mengajar?',
        description: `Jurnal pertemuan ke-${item.meetingNumber} (${item.className} · ${item.subjectName}) pada ${formatIndonesianDate(item.date)} beserta seluruh catatan presensinya akan dihapus permanen.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
        variant: 'danger',
      })
      if (!confirmed) return

      try {
        const result = await deleteMutation.mutateAsync(item.id)
        toast.success(result.message, 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus jurnal mengajar.'), 'Gagal')
      }
    },
    [confirm, deleteMutation, toast],
  )

  const handleEditFromModal = (journal: TeachingJournalDetailDto) => {
    openEditForm(journal)
  }

  const columns = useMemo<DataTableColumnDef<TeachingJournalListItemDto>[]>(() => {
    const baseColumns: DataTableColumnDef<TeachingJournalListItemDto>[] = [
      {
        id: 'date',
        accessorKey: 'date',
        header: 'Tanggal',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="whitespace-nowrap">
            <p className="font-medium text-base-content tabular-nums">
              {formatShortIndonesianDate(row.original.date)}
            </p>
            <p className="text-xs text-base-content/60">Pertemuan ke-{row.original.meetingNumber}</p>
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
            <p className="mt-0.5 text-xs text-base-content/60">
              {canFilterTeacher ? `${row.original.teacherName} · ` : ''}
              Kode {row.original.subjectCode}
            </p>
          </div>
        ),
      },
      {
        id: 'topic',
        accessorKey: 'topic',
        header: 'Materi',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="max-w-xs">
            <p className="line-clamp-2 text-sm text-base-content">{row.original.topic}</p>
            {row.original.incidentNotes ? (
              <p className="mt-0.5 line-clamp-1 text-xs text-warning">
                Catatan: {row.original.incidentNotes}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'attendanceSummary',
        header: 'Presensi (H/S/I/A)',
        enableSorting: false,
        cell: ({ row }) => {
          const sum = row.original.attendanceSummary
          return (
            <div className="flex flex-wrap items-center gap-1 whitespace-nowrap tabular-nums">
              <Badge variant="success" size="xs" title="Hadir">
                H:{sum.present}
              </Badge>
              <Badge variant="warning" size="xs" title="Sakit">
                S:{sum.sick}
              </Badge>
              <Badge variant="info" size="xs" title="Izin">
                I:{sum.excused}
              </Badge>
              <Badge variant="error" size="xs" title="Alpa">
                A:{sum.absent}
              </Badge>
            </div>
          )
        },
      },
      {
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => setDetailJournalId(item.id)}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-primary"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Detail</span>
              </button>

              {isTeacher ? (
                <>
                  <button
                    type="button"
                    onClick={() => openEditForm(item)}
                    className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ubah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(item)}
                    disabled={deleteMutation.isPending}
                    className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </>
              ) : null}
            </div>
          )
        },
      },
    ]

    return baseColumns
  }, [canFilterTeacher, isTeacher, deleteMutation.isPending, openEditForm, handleDelete])

  const resetFilters = () => {
    onSearchStateChange({
      ...searchState,
      classId: 'all',
      subjectAssignmentId: 'all',
      teacherId: 'all',
      dateFrom: '',
      dateTo: '',
      page: 1,
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jurnal Mengajar"
        description={
          isTeacher
            ? 'Catat materi pembelajaran, kejadian kelas, refleksi, dan presensi siswa tiap pertemuan.'
            : 'Pantau catatan jurnal mengajar dan ringkasan presensi seluruh guru pada tahun ajaran aktif.'
        }
        actions={
          activeAcademicYear ? (
            <>
              <Badge variant="primary" size="md" icon={Calendar}>
                {activeAcademicYear.name} · Semester{' '}
                {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
              </Badge>
              {exportActions}
              {isTeacher ? (
                <HeaderButton icon={Plus} onClick={openCreateForm}>
                  Catat Jurnal &amp; Presensi
                </HeaderButton>
              ) : null}
            </>
          ) : undefined
        }
      />

      {optionsQuery.isLoading && !listQuery.data ? (
        <LoadingState variant="table" rows={5} columns={5} label="Memuat data jurnal mengajar..." />
      ) : listQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat jurnal mengajar"
          description={getErrorMessage(listQuery.error, 'Daftar jurnal mengajar belum dapat dimuat.')}
          action={
            <button
              type="button"
              onClick={() => void listQuery.refetch()}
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
              ? 'Aktifkan satu tahun ajaran terlebih dahulu sebelum jurnal mengajar dapat dicatat.'
              : 'Admin sekolah belum mengaktifkan tahun ajaran. Hubungi Admin untuk mengaktifkannya.'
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
      ) : (
        <DataTable
          data={listQuery.data?.items ?? []}
          columns={columns}
          manualMode
          totalRows={listQuery.data?.total ?? 0}
          isLoading={listQuery.isLoading || listQuery.isFetching}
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
          searchPlaceholder="Cari materi, kelas, atau mata pelajaran..."
          emptyTitle={hasExtraFilters ? 'Tidak ada jurnal yang cocok' : 'Belum ada jurnal mengajar'}
          emptyDescription={
            hasExtraFilters
              ? 'Coba ubah filter tanggal, kelas, atau penugasan untuk melihat jurnal lainnya.'
              : isTeacher
                ? 'Mulai catat pertemuan pertama Anda beserta presensi siswa pada tombol di atas.'
                : 'Belum ada guru yang mencatat jurnal mengajar pada tahun ajaran aktif.'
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
                onClick={openCreateForm}
                className="btn btn-primary btn-sm min-h-10 gap-1.5"
              >
                <BookOpenText className="h-4 w-4" aria-hidden="true" />
                <span>Catat Jurnal Pertama</span>
              </button>
            ) : undefined
          }
          toolbarExtra={
            <>
              {/* Filter rentang tanggal */}
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="date"
                  value={searchState.dateFrom}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      dateFrom: event.target.value,
                      page: 1,
                    })
                  }
                  aria-label="Dari tanggal"
                  title="Dari tanggal"
                  className="input input-sm min-h-10 w-36 border-base-300 bg-base-100 tabular-nums text-base-content"
                />
                <span className="text-xs text-base-content/50">s/d</span>
                <input
                  type="date"
                  value={searchState.dateTo}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      dateTo: event.target.value,
                      page: 1,
                    })
                  }
                  aria-label="Sampai tanggal"
                  title="Sampai tanggal"
                  className="input input-sm min-h-10 w-36 border-base-300 bg-base-100 tabular-nums text-base-content"
                />
              </div>

              {/* Filter penugasan khusus Guru */}
              {isTeacher && assignments.length > 0 ? (
                <select
                  value={searchState.subjectAssignmentId}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      subjectAssignmentId: event.target.value,
                      page: 1,
                    })
                  }
                  aria-label="Filter penugasan mengajar"
                  className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                >
                  <option value="all">Semua Kelas &amp; Mapel</option>
                  {assignments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label}
                    </option>
                  ))}
                </select>
              ) : null}

              {/* Filter kelas & guru untuk Admin / Kepala Sekolah */}
              {canFilterTeacher && classes.length > 0 ? (
                <select
                  value={searchState.classId}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      classId: event.target.value,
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

              {canFilterTeacher && teachers.length > 0 ? (
                <select
                  value={searchState.teacherId}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      teacherId: event.target.value,
                      page: 1,
                    })
                  }
                  aria-label="Filter guru"
                  className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                >
                  <option value="all">Semua Guru</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.id}>
                      {teacher.name}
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
          }
        />
      )}

      <JournalDetailModal
        journalId={detailJournalId}
        open={Boolean(detailJournalId)}
        onClose={() => setDetailJournalId(null)}
        canEdit={isTeacher}
        onEdit={handleEditFromModal}
      />
    </div>
  )
}
