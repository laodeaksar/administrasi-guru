import {
  AlertCircle,
  Calendar,
  HeartHandshake,
  Plus,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createAttitudeColumns } from '@/features/attitude/columns/attitude-columns'
import {
  useAttitudeNotesQuery,
  useAttitudeOptionsQuery,
  useDeleteAttitudeNoteMutation,
} from '@/features/attitude/queries/attitude-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { formatDate } from '@/lib/format'
import {
  ATTITUDE_CATEGORY_LABELS,
  ATTITUDE_CATEGORY_OPTIONS,
} from '@/shared/constants/attitude'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { AttitudeNoteSearchParams } from '@/shared/schemas/attitude'
import type { AttitudeNoteDto } from '@/shared/types/attitude'
import { AttitudeNoteDetailModal } from './attitude-note-detail-modal'
import { AttitudeNoteModal } from './attitude-note-modal'

export interface AttitudeNotesViewProps {
  role: UserRole
  isHomeroomTeacher: boolean
  searchState: AttitudeNoteSearchParams
  onSearchStateChange: (next: AttitudeNoteSearchParams) => void
}

// Halaman daftar Catatan Sikap & Konseling (/catatan-sikap) dengan filter kategori, rentang tanggal, pencarian, dan paginasi di URL
export function AttitudeNotesView({
  role,
  isHomeroomTeacher,
  searchState,
  onSearchStateChange,
}: AttitudeNotesViewProps) {
  const confirm = useConfirm()
  const toast = useToast()

  const isTeacher = role === USER_ROLES.TEACHER
  const isHeadmaster = role === USER_ROLES.HEADMASTER

  const optionsQuery = useAttitudeOptionsQuery()
  const listQuery = useAttitudeNotesQuery(searchState)
  const deleteMutation = useDeleteAttitudeNoteMutation()

  const [formModal, setFormModal] = useState<{
    open: boolean
    row: AttitudeNoteDto | null
  }>({ open: false, row: null })
  const [detailNote, setDetailNote] = useState<AttitudeNoteDto | null>(null)

  const activeAcademicYear =
    listQuery.data?.activeAcademicYear ?? optionsQuery.data?.activeAcademicYear ?? null
  const classes = optionsQuery.data?.classes ?? []
  const recordableStudents = optionsQuery.data?.recordableStudents ?? []
  const hasRecordableStudents = recordableStudents.length > 0

  const hasExtraFilters =
    searchState.category !== 'all' ||
    searchState.classId !== 'all' ||
    searchState.dateFrom !== '' ||
    searchState.dateTo !== ''

  const handleOpenCreate = useCallback(() => {
    setFormModal({ open: true, row: null })
  }, [])

  const handleOpenEdit = useCallback((item: AttitudeNoteDto) => {
    setFormModal({ open: true, row: item })
  }, [])

  const handleDelete = useCallback(
    async (item: AttitudeNoteDto) => {
      const confirmed = await confirm({
        variant: 'danger',
        title: 'Hapus Catatan Sikap?',
        description: `Catatan kategori ${ATTITUDE_CATEGORY_LABELS[item.category]} untuk ${item.studentName} pada ${formatDate(item.date, 'medium')} akan dihapus permanen.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
      })
      if (!confirmed) return

      try {
        const result = await deleteMutation.mutateAsync(item.id)
        toast.success(result.message, 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus catatan sikap.'), 'Gagal')
      }
    },
    [confirm, deleteMutation, toast],
  )

  const resetFilters = () => {
    onSearchStateChange({
      ...searchState,
      category: 'all',
      classId: 'all',
      dateFrom: '',
      dateTo: '',
      page: 1,
    })
  }

  const columns = useMemo(
    () =>
      createAttitudeColumns({
        showTeacherColumnInfo: isHeadmaster,
        isDeleting: deleteMutation.isPending,
        onViewDetail: setDetailNote,
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [deleteMutation.isPending, handleDelete, handleOpenEdit, isHeadmaster],
  )

  const pageDescription = isHeadmaster
    ? 'Pantau catatan karakter positif, pelanggaran tata tertib, dan konseling seluruh siswa (hanya baca).'
    : isHomeroomTeacher
      ? 'Catat sikap & konseling siswa di kelas yang Anda ampu, serta pantau seluruh catatan siswa kelas perwalian Anda.'
      : 'Catat perkembangan karakter positif, pelanggaran tata tertib, prestasi non-akademik, atau konseling siswa yang Anda ampu.'

  const noAssignedClassesAndNoHomeroom =
    isTeacher &&
    optionsQuery.isSuccess &&
    Boolean(activeAcademicYear) &&
    classes.length === 0 &&
    !hasRecordableStudents

  return (
    <div className="space-y-6">
      <PageHeader
        title="Catatan Sikap & Konseling"
        description={pageDescription}
        actions={
          activeAcademicYear ? (
            <>
              <Badge variant="primary" size="md" icon={Calendar}>
                {activeAcademicYear.name} · Semester{' '}
                {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
              </Badge>
              {isTeacher ? (
                <HeaderButton
                  variant="primary"
                  icon={Plus}
                  onClick={handleOpenCreate}
                  disabled={!hasRecordableStudents}
                >
                  Tambah Catatan
                </HeaderButton>
              ) : null}
            </>
          ) : undefined
        }
      />

      {optionsQuery.isLoading && !listQuery.data ? (
        <LoadingState
          variant="table"
          rows={5}
          columns={5}
          label="Memuat catatan sikap & konseling..."
        />
      ) : listQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat catatan sikap"
          description={getErrorMessage(
            listQuery.error,
            'Daftar catatan sikap dan konseling belum dapat dimuat.',
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void listQuery.refetch()}
            >
              Coba Muat Ulang
            </Button>
          }
        />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran aktif belum diatur"
          description="Admin sekolah belum mengaktifkan tahun ajaran berjalan. Hubungi Admin sekolah untuk mengaktifkannya."
        />
      ) : noAssignedClassesAndNoHomeroom ? (
        <EmptyState
          icon={Users}
          title="Belum ada kelas yang diampu"
          description="Anda belum memiliki penugasan mengajar pada tahun ajaran aktif. Hubungi Admin sekolah agar Anda dapat mencatat sikap siswa."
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
          searchPlaceholder="Cari nama siswa, NISN, atau isi catatan..."
          emptyTitle={
            hasExtraFilters || searchState.search.trim()
              ? 'Tidak ada catatan yang cocok'
              : 'Belum ada catatan sikap'
          }
          emptyDescription={
            hasExtraFilters || searchState.search.trim()
              ? 'Coba ubah filter kategori, rentang tanggal, kelas, atau kata kunci pencarian.'
              : isTeacher && hasRecordableStudents
                ? 'Mulai catat karakter positif, pelanggaran tata tertib, atau sesi konseling siswa melalui tombol di atas.'
                : 'Belum ada catatan sikap atau konseling yang tercatat pada tahun ajaran aktif.'
          }
          emptyAction={
            hasExtraFilters ? (
              <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
                Reset Filter
              </Button>
            ) : isTeacher && hasRecordableStudents ? (
              <Button variant="primary" size="sm" icon={HeartHandshake} onClick={handleOpenCreate}>
                Tambah Catatan Pertama
              </Button>
            ) : undefined
          }
          toolbarExtra={
            <>
              {/* Filter kategori sikap */}
              <select
                value={searchState.category}
                onChange={(event) =>
                  onSearchStateChange({
                    ...searchState,
                    category: event.target.value as AttitudeNoteSearchParams['category'],
                    page: 1,
                  })
                }
                aria-label="Filter kategori catatan sikap"
                className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
              >
                <option value="all">Semua Kategori</option>
                {ATTITUDE_CATEGORY_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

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

              {/* Filter kelas bila terdapat lebih dari satu kelas dalam cakupan pengguna */}
              {classes.length > 1 ? (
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
                      Kelas {cls.name}
                      {cls.isHomeroomClass ? ' (Perwalian)' : ''}
                    </option>
                  ))}
                </select>
              ) : null}

              {hasExtraFilters ? (
                <Button
                  variant="ghost"
                  size="sm"
                  icon={RotateCcw}
                  onClick={resetFilters}
                  className="text-base-content/75"
                >
                  Reset
                </Button>
              ) : null}
            </>
          }
        />
      )}

      {isTeacher ? (
        <AttitudeNoteModal
          open={formModal.open}
          initialData={formModal.row}
          students={recordableStudents}
          defaultClassFilter={searchState.classId !== 'all' ? searchState.classId : undefined}
          onClose={() => setFormModal({ open: false, row: null })}
        />
      ) : null}

      <AttitudeNoteDetailModal
        note={detailNote}
        open={Boolean(detailNote)}
        onClose={() => setDetailNote(null)}
        onEdit={handleOpenEdit}
      />
    </div>
  )
}
