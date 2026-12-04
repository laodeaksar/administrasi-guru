import { useNavigate } from '@tanstack/react-router'
import { CalendarRange, CheckCircle2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useAcademicYearsQuery,
  useActivateAcademicYearMutation,
  useDeleteAcademicYearMutation,
} from '@/features/settings/queries/settings-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { formatDate } from '@/lib/format'
import type { AcademicYearSearchParams } from '@/shared/schemas/settings'
import type { TableSearchParams } from '@/shared/types/common'
import type { AcademicYearDto } from '@/shared/types/settings'
import { AcademicYearModal } from './academic-year-modal'

export interface AcademicYearsViewProps {
  searchState: AcademicYearSearchParams
  onSearchStateChange: (next: AcademicYearSearchParams) => void
}

// Halaman pengelolaan tahun ajaran: daftar, tambah, ubah, hapus, dan aktifkan satu tahun ajaran
export function AcademicYearsView({
  searchState,
  onSearchStateChange,
}: AcademicYearsViewProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()

  const { data, isLoading } = useAcademicYearsQuery(searchState)
  const activateMutation = useActivateAcademicYearMutation()
  const deleteMutation = useDeleteAcademicYearMutation()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<AcademicYearDto | null>(null)
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const handleOpenCreate = () => {
    setEditingItem(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (item: AcademicYearDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo<DataTableColumnDef<AcademicYearDto>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Tahun Ajaran',
        cell: (info) => (
          <span className="font-semibold tabular-nums text-base-content">
            {String(info.getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'semester',
        header: 'Semester',
        cell: (info) => (info.getValue() === 'ganjil' ? 'Ganjil' : 'Genap'),
      },
      {
        accessorKey: 'startDate',
        header: 'Periode Tanggal',
        meta: { numeric: true },
        cell: ({ row }) => {
          const { startDate, endDate } = row.original
          if (!startDate && !endDate) {
            return <span className="text-base-content/50">-</span>
          }
          return `${startDate ? formatDate(startDate, 'medium') : '?'} – ${
            endDate ? formatDate(endDate, 'medium') : '?'
          }`
        },
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isActive ? (
            <Badge variant="success" icon={CheckCircle2}>
              Aktif
            </Badge>
          ) : (
            <Badge variant="neutral">Tidak Aktif</Badge>
          ),
      },
      {
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => {
          const item = row.original
          const isRowBusy = busyRowId === item.id

          const handleActivate = async () => {
            setBusyRowId(item.id)
            try {
              const result = await activateMutation.mutateAsync(item.id)
              toast.success(result.message, 'Tahun Ajaran Aktif')
            } catch (err) {
              toast.error(getErrorMessage(err, 'Gagal mengaktifkan tahun ajaran.'), 'Gagal')
            } finally {
              setBusyRowId(null)
            }
          }

          const handleDelete = async () => {
            const accepted = await confirm({
              variant: 'danger',
              title: `Hapus ${item.name} (${item.semester === 'ganjil' ? 'Ganjil' : 'Genap'})?`,
              description: item.isActive
                ? 'Tahun ajaran ini sedang berstatus aktif. Pastikan tidak dipakai data kelas atau jadwal sebelum menghapus.'
                : 'Data tahun ajaran yang dihapus tidak dapat dikembalikan.',
              confirmLabel: 'Ya, Hapus',
              cancelLabel: 'Batal',
            })
            if (!accepted) return

            setBusyRowId(item.id)
            try {
              const result = await deleteMutation.mutateAsync(item.id)
              toast.success(result.message, 'Terhapus')
            } catch (err) {
              toast.error(getErrorMessage(err, 'Gagal menghapus tahun ajaran.'), 'Gagal')
            } finally {
              setBusyRowId(null)
            }
          }

          return (
            <div className="inline-flex items-center justify-end gap-1.5">
              {!item.isActive ? (
                <button
                  type="button"
                  disabled={isRowBusy}
                  onClick={() => void handleActivate()}
                  className="btn btn-outline btn-xs min-h-8 border-primary/40 text-primary hover:border-primary hover:bg-primary hover:text-primary-content whitespace-nowrap"
                >
                  {isRowBusy && activateMutation.isPending ? 'Mengaktifkan...' : 'Aktifkan'}
                </button>
              ) : null}

              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => handleOpenEdit(item)}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
                aria-label={`Ubah ${item.name}`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>

              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => void handleDelete()}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
                aria-label={`Hapus ${item.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            </div>
          )
        },
      },
    ],
    [activateMutation, busyRowId, confirm, deleteMutation, toast],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tahun Ajaran & Semester"
        description="Kelola daftar tahun ajaran dan pastikan hanya satu tahun ajaran yang ditandai aktif."
        onBack={() => void navigate({ to: '/pengaturan' })}
        actions={
          <HeaderButton variant="primary" icon={Plus} onClick={handleOpenCreate}>
            Tambah Tahun Ajaran
          </HeaderButton>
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
        searchPlaceholder="Cari tahun ajaran atau semester..."
        emptyTitle="Belum ada tahun ajaran"
        emptyDescription="Tambahkan tahun ajaran pertama lalu tandai sebagai aktif sebelum mengatur data kelas dan pembelajaran."
        emptyAction={
          <HeaderButton variant="primary" icon={CalendarRange} onClick={handleOpenCreate}>
            Tambah Tahun Ajaran
          </HeaderButton>
        }
      />

      <AcademicYearModal
        open={modalOpen}
        initialData={editingItem}
        onClose={() => {
          setModalOpen(false)
          setEditingItem(null)
        }}
      />
    </div>
  )
}
