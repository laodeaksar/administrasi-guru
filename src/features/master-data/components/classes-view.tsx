import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarRange, Pencil, Plus, School, Trash2, UserCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useClassesQuery,
  useDeleteClassMutation,
  useMasterDataOptionsQuery,
} from '@/features/master-data/queries/master-data-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { ClassSearchParams } from '@/shared/schemas/master-data'
import type { TableSearchParams } from '@/shared/types/common'
import type { ClassDto } from '@/shared/types/master-data'
import { ClassModal } from './class-modal'

export interface ClassesViewProps {
  role: UserRole
  searchState: ClassSearchParams
  onSearchStateChange: (next: ClassSearchParams) => void
}

// Halaman daftar dan pengelolaan kelas (/data-dasar/kelas)
export function ClassesView({ role, searchState, onSearchStateChange }: ClassesViewProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const canEdit = role === USER_ROLES.ADMIN

  const { data, isLoading } = useClassesQuery(searchState)
  const { data: options } = useMasterDataOptionsQuery()
  const deleteMutation = useDeleteClassMutation()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<ClassDto | null>(null)
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const academicYears = options?.academicYears ?? []
  const teachers = options?.teachers ?? []
  const activeAcademicYear = data?.activeAcademicYear ?? options?.activeAcademicYear ?? null
  const defaultAcademicYearId = activeAcademicYear?.id ?? academicYears[0]?.id ?? ''

  const handleOpenCreate = () => {
    setEditingItem(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (item: ClassDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo<DataTableColumnDef<ClassDto>[]>(() => {
    const baseColumns: DataTableColumnDef<ClassDto>[] = [
      {
        accessorKey: 'name',
        header: 'Nama Kelas',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-semibold text-base-content">{row.original.name}</p>
            <p className="text-xs text-base-content/65 sm:hidden">
              Tingkat {row.original.gradeLevel} · {row.original.academicYearName}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'gradeLevel',
        header: 'Tingkat',
        cell: (info) => <span className="font-medium">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'academicYearName',
        header: 'Tahun Ajaran',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="tabular-nums text-base-content">
              {row.original.academicYearName} (
              {row.original.academicYearSemester === 'ganjil' ? 'Ganjil' : 'Genap'})
            </span>
            {row.original.academicYearIsActive ? (
              <Badge variant="success" size="xs">
                Aktif
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'homeroomTeacherName',
        header: 'Wali Kelas',
        cell: ({ row }) =>
          row.original.homeroomTeacherName ? (
            <span className="inline-flex items-center gap-1.5 text-base-content">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>{row.original.homeroomTeacherName}</span>
            </span>
          ) : (
            <span className="text-base-content/50">Belum ditentukan</span>
          ),
      },
      {
        accessorKey: 'studentCount',
        header: 'Siswa',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <Badge variant="neutral" size="xs">
            {row.original.studentCount} siswa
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
              title: `Hapus kelas ${item.name}?`,
              description:
                'Data kelas yang dihapus tidak dapat dikembalikan. Kelas yang masih memiliki siswa atau penugasan mengajar tidak bisa dihapus.',
              confirmLabel: 'Ya, Hapus',
              cancelLabel: 'Batal',
            })
            if (!accepted) return

            setBusyRowId(item.id)
            try {
              const result = await deleteMutation.mutateAsync(item.id)
              toast.success(result.message, 'Terhapus')
            } catch (err) {
              toast.error(getErrorMessage(err, 'Gagal menghapus kelas.'), 'Gagal')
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
                aria-label={`Ubah kelas ${item.name}`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => void handleDelete()}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
                aria-label={`Hapus kelas ${item.name}`}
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

  const hasNoAcademicYears = options !== undefined && academicYears.length === 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Kelas"
        description="Kelola nama kelas, tingkat, tahun ajaran, dan wali kelas."
        onBack={() => void navigate({ to: '/data-dasar' })}
        actions={
          canEdit ? (
            <HeaderButton
              variant="primary"
              icon={Plus}
              onClick={handleOpenCreate}
              disabled={hasNoAcademicYears}
            >
              Tambah Kelas
            </HeaderButton>
          ) : undefined
        }
      />

      {hasNoAcademicYears ? (
        <EmptyState
          icon={CalendarRange}
          title="Belum ada tahun ajaran"
          description={
            canEdit
              ? 'Buat dan aktifkan minimal satu tahun ajaran di menu Pengaturan terlebih dahulu sebelum menambahkan kelas.'
              : 'Admin belum membuat tahun ajaran sehingga daftar kelas belum tersedia.'
          }
          action={
            canEdit ? (
              <Link to="/pengaturan/tahun-ajaran" className="btn btn-primary btn-sm min-h-10 gap-2">
                <CalendarRange className="h-4 w-4" aria-hidden="true" />
                <span>Buka Pengaturan Tahun Ajaran</span>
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
          searchPlaceholder="Cari nama kelas, tingkat, atau wali kelas..."
          emptyTitle="Belum ada data kelas"
          emptyDescription={
            canEdit
              ? 'Tambahkan kelas pertama untuk tahun ajaran ini melalui tombol Tambah Kelas.'
              : 'Belum ada data kelas yang sesuai dengan filter yang dipilih.'
          }
          emptyAction={
            canEdit ? (
              <HeaderButton variant="primary" icon={School} onClick={handleOpenCreate}>
                Tambah Kelas
              </HeaderButton>
            ) : undefined
          }
          toolbarExtra={
            <label className="inline-flex items-center gap-2 text-sm">
              <span className="text-xs font-medium text-base-content/70">Tahun Ajaran:</span>
              <select
                aria-label="Filter tahun ajaran kelas"
                value={searchState.academicYearId}
                onChange={(event) => {
                  onSearchStateChange({
                    ...searchState,
                    academicYearId: event.target.value,
                    page: 1,
                  })
                }}
                className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
              >
                <option value="active">
                  {activeAcademicYear
                    ? `Tahun Aktif (${activeAcademicYear.label})`
                    : 'Tahun Ajaran Aktif'}
                </option>
                <option value="all">Semua Tahun Ajaran</option>
                {academicYears.map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.label}
                  </option>
                ))}
              </select>
            </label>
          }
        />
      )}

      {canEdit ? (
        <ClassModal
          open={modalOpen}
          initialData={editingItem}
          academicYears={academicYears}
          defaultAcademicYearId={defaultAcademicYearId}
          teachers={teachers}
          onClose={() => {
            setModalOpen(false)
            setEditingItem(null)
          }}
        />
      ) : null}
    </div>
  )
}
