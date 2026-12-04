import { useNavigate } from '@tanstack/react-router'
import { BookMarked, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useDeleteSubjectMutation,
  useSubjectsQuery,
} from '@/features/master-data/queries/master-data-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { SubjectSearchParams } from '@/shared/schemas/master-data'
import type { TableSearchParams } from '@/shared/types/common'
import type { SubjectDto } from '@/shared/types/master-data'
import { SubjectModal } from './subject-modal'

export interface SubjectsViewProps {
  role: UserRole
  searchState: SubjectSearchParams
  onSearchStateChange: (next: SubjectSearchParams) => void
}

// Halaman daftar dan pengelolaan mata pelajaran (/data-dasar/mata-pelajaran)
export function SubjectsView({ role, searchState, onSearchStateChange }: SubjectsViewProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const canEdit = role === USER_ROLES.ADMIN

  const { data, isLoading } = useSubjectsQuery(searchState)
  const deleteMutation = useDeleteSubjectMutation()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<SubjectDto | null>(null)
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const handleOpenCreate = () => {
    setEditingItem(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (item: SubjectDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo<DataTableColumnDef<SubjectDto>[]>(() => {
    const baseColumns: DataTableColumnDef<SubjectDto>[] = [
      {
        accessorKey: 'code',
        header: 'Kode',
        cell: (info) => (
          <Badge variant="primary" size="xs">
            {String(info.getValue())}
          </Badge>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Nama Mata Pelajaran',
        cell: (info) => <span className="font-semibold text-base-content">{String(info.getValue())}</span>,
      },
      {
        accessorKey: 'assignmentCount',
        header: 'Penugasan',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <Badge variant="neutral" size="xs">
            {row.original.assignmentCount} kelas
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
              title: `Hapus mata pelajaran ${item.name}?`,
              description:
                'Mata pelajaran yang sudah dipakai pada penugasan mengajar tidak dapat dihapus sebelum penugasannya dihapus.',
              confirmLabel: 'Ya, Hapus',
              cancelLabel: 'Batal',
            })
            if (!accepted) return

            setBusyRowId(item.id)
            try {
              const result = await deleteMutation.mutateAsync(item.id)
              toast.success(result.message, 'Terhapus')
            } catch (err) {
              toast.error(getErrorMessage(err, 'Gagal menghapus mata pelajaran.'), 'Gagal')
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
                aria-label={`Ubah mata pelajaran ${item.name}`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => void handleDelete()}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
                aria-label={`Hapus mata pelajaran ${item.name}`}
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Mata Pelajaran"
        description="Kelola kode dan nama mata pelajaran yang diajarkan di sekolah."
        onBack={() => void navigate({ to: '/data-dasar' })}
        actions={
          canEdit ? (
            <HeaderButton variant="primary" icon={Plus} onClick={handleOpenCreate}>
              Tambah Mata Pelajaran
            </HeaderButton>
          ) : undefined
        }
      />

      <DataTable
        data={data?.items ?? []}
        columns={columns}
        searchState={searchState}
        onSearchStateChange={handleTableSearchChange}
        isLoading={isLoading}
        manualMode
        totalRows={data?.total ?? 0}
        searchPlaceholder="Cari kode atau nama mata pelajaran..."
        emptyTitle="Belum ada mata pelajaran"
        emptyDescription={
          canEdit
            ? 'Tambahkan mata pelajaran pertama melalui tombol Tambah Mata Pelajaran.'
            : 'Belum ada mata pelajaran yang tercatat.'
        }
        emptyAction={
          canEdit ? (
            <HeaderButton variant="primary" icon={BookMarked} onClick={handleOpenCreate}>
              Tambah Mata Pelajaran
            </HeaderButton>
          ) : undefined
        }
      />

      {canEdit ? (
        <SubjectModal
          open={modalOpen}
          initialData={editingItem}
          onClose={() => {
            setModalOpen(false)
            setEditingItem(null)
          }}
        />
      ) : null}
    </div>
  )
}
