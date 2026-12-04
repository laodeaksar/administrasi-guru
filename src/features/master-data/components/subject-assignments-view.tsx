import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarRange, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useDeleteSubjectAssignmentMutation,
  useMasterDataOptionsQuery,
  useSubjectAssignmentsQuery,
} from '@/features/master-data/queries/master-data-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { SubjectAssignmentSearchParams } from '@/shared/schemas/master-data'
import type { TableSearchParams } from '@/shared/types/common'
import type { SubjectAssignmentDto } from '@/shared/types/master-data'
import { SubjectAssignmentModal } from './subject-assignment-modal'

export interface SubjectAssignmentsViewProps {
  role: UserRole
  searchState: SubjectAssignmentSearchParams
  onSearchStateChange: (next: SubjectAssignmentSearchParams) => void
}

// Halaman pengelolaan penugasan mengajar guru pada tahun ajaran aktif (/data-dasar/penugasan-mengajar)
export function SubjectAssignmentsView({
  role,
  searchState,
  onSearchStateChange,
}: SubjectAssignmentsViewProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const canEdit = role === USER_ROLES.ADMIN

  const { data, isLoading } = useSubjectAssignmentsQuery(searchState)
  const { data: options } = useMasterDataOptionsQuery()
  const deleteMutation = useDeleteSubjectAssignmentMutation()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<SubjectAssignmentDto | null>(null)
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const activeAcademicYear = data?.activeAcademicYear ?? options?.activeAcademicYear ?? null
  const teachers = options?.teachers ?? []
  const activeClasses = options?.activeClasses ?? []
  const subjects = options?.subjects ?? []

  const handleOpenCreate = () => {
    setEditingItem(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (item: SubjectAssignmentDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo<DataTableColumnDef<SubjectAssignmentDto>[]>(() => {
    const baseColumns: DataTableColumnDef<SubjectAssignmentDto>[] = [
      {
        accessorKey: 'className',
        header: 'Kelas',
        cell: ({ row }) => (
          <div className="min-w-0">
            <span className="font-semibold text-base-content">{row.original.className}</span>
            <p className="text-xs text-base-content/65 sm:hidden">
              {row.original.subjectName} · {row.original.teacherName}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'subjectName',
        header: 'Mata Pelajaran',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="primary" size="xs">
              {row.original.subjectCode}
            </Badge>
            <span className="font-medium text-base-content">{row.original.subjectName}</span>
          </div>
        ),
      },
      {
        accessorKey: 'teacherName',
        header: 'Guru Pengampu',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium text-base-content">{row.original.teacherName}</p>
            {row.original.teacherNip ? (
              <p className="text-xs tabular-nums text-base-content/65">
                NIP {row.original.teacherNip}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'scheduleCount',
        header: 'Slot Jadwal',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <Badge variant={row.original.scheduleCount > 0 ? 'success' : 'neutral'} size="xs">
            {row.original.scheduleCount} sesi/minggu
          </Badge>
        ),
      },
    ]

    if (canEdit) {
      baseColumns.push({
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => {
          const item = row.original
          const isRowBusy = busyRowId === item.id

          const handleDelete = async () => {
            const accepted = await confirm({
              variant: 'danger',
              title: `Hapus penugasan ${item.subjectName} di ${item.className}?`,
              description: `Guru ${item.teacherName} tidak lagi mengampu mata pelajaran ini di kelas ${item.className}. Penugasan yang masih memiliki jadwal, jurnal, atau kategori penilaian tidak bisa dihapus.`,
              confirmLabel: 'Ya, Hapus',
              cancelLabel: 'Batal',
            })
            if (!accepted) return

            setBusyRowId(item.id)
            try {
              const result = await deleteMutation.mutateAsync(item.id)
              toast.success(result.message, 'Terhapus')
            } catch (err) {
              toast.error(getErrorMessage(err, 'Gagal menghapus penugasan mengajar.'), 'Gagal')
            } finally {
              setBusyRowId(null)
            }
          }

          return (
            <div className="inline-flex items-center justify-end gap-1">
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => handleOpenEdit(item)}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
                aria-label={`Ubah penugasan ${item.subjectName}`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => void handleDelete()}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
                aria-label={`Hapus penugasan ${item.subjectName}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            </div>
          )
        },
      })
    }

    return baseColumns
  }, [busyRowId, canEdit, confirm, deleteMutation, toast])

  const noActiveAcademicYear = !isLoading && activeAcademicYear === null

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penugasan Mengajar"
        description={
          activeAcademicYear
            ? `Atur guru pengampu untuk setiap mata pelajaran dan kelas pada tahun ajaran aktif ${activeAcademicYear.label}.`
            : 'Atur guru pengampu untuk setiap mata pelajaran dan kelas pada tahun ajaran aktif.'
        }
        onBack={() => void navigate({ to: '/data-dasar' })}
        actions={
          canEdit ? (
            <HeaderButton
              variant="primary"
              icon={Plus}
              onClick={handleOpenCreate}
              disabled={noActiveAcademicYear}
            >
              Tambah Penugasan
            </HeaderButton>
          ) : undefined
        }
      />

      {noActiveAcademicYear ? (
        <EmptyState
          icon={CalendarRange}
          title="Belum ada tahun ajaran aktif"
          description={
            canEdit
              ? 'Penugasan mengajar selalu terikat pada tahun ajaran aktif. Aktifkan satu tahun ajaran terlebih dahulu di Pengaturan.'
              : 'Admin belum mengaktifkan tahun ajaran sehingga penugasan mengajar belum tersedia.'
          }
          action={
            canEdit ? (
              <Link to="/pengaturan/tahun-ajaran" className="btn btn-primary btn-sm min-h-10 gap-2">
                <CalendarRange className="h-4 w-4" aria-hidden="true" />
                <span>Aktifkan Tahun Ajaran</span>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <DataTable
          data={data?.items ?? []}
          columns={columns}
          searchState={searchState}
          onSearchStateChange={handleTableSearchChange}
          isLoading={isLoading}
          manualMode
          totalRows={data?.total ?? 0}
          searchPlaceholder="Cari guru, kelas, atau mata pelajaran..."
          emptyTitle="Belum ada penugasan mengajar"
          emptyDescription={
            canEdit
              ? 'Tambahkan penugasan guru ke kelas dan mata pelajaran sebelum menyusun jadwal mengajar.'
              : 'Belum ada penugasan mengajar pada tahun ajaran aktif.'
          }
          emptyAction={
            canEdit ? (
              <HeaderButton variant="primary" icon={Users} onClick={handleOpenCreate}>
                Tambah Penugasan
              </HeaderButton>
            ) : undefined
          }
          toolbarExtra={
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter kelas penugasan"
                value={searchState.classId}
                onChange={(event) => {
                  onSearchStateChange({
                    ...searchState,
                    classId: event.target.value,
                    page: 1,
                  })
                }}
                className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
              >
                <option value="all">Semua Kelas</option>
                {activeClasses.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    Kelas {cls.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter guru penugasan"
                value={searchState.teacherId}
                onChange={(event) => {
                  onSearchStateChange({
                    ...searchState,
                    teacherId: event.target.value,
                    page: 1,
                  })
                }}
                className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
              >
                <option value="all">Semua Guru</option>
                {teachers.map((teacher) => (
                  <option key={teacher.id} value={teacher.id}>
                    {teacher.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter mata pelajaran penugasan"
                value={searchState.subjectId}
                onChange={(event) => {
                  onSearchStateChange({
                    ...searchState,
                    subjectId: event.target.value,
                    page: 1,
                  })
                }}
                className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
              >
                <option value="all">Semua Mapel</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.code} — {subject.name}
                  </option>
                ))}
              </select>
            </div>
          }
        />
      )}

      {canEdit ? (
        <SubjectAssignmentModal
          open={modalOpen}
          initialData={editingItem}
          activeAcademicYear={activeAcademicYear}
          teachers={teachers}
          activeClasses={activeClasses}
          subjects={subjects}
          onClose={() => {
            setModalOpen(false)
            setEditingItem(null)
          }}
        />
      ) : null}
    </div>
  )
}
