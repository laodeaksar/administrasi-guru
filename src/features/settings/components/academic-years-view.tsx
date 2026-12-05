import { useNavigate } from '@tanstack/react-router'
import { CalendarRange, Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createAcademicYearColumns } from '@/features/settings/columns/academic-years-columns'
import {
  useAcademicYearsQuery,
  useActivateAcademicYearMutation,
  useDeleteAcademicYearMutation,
} from '@/features/settings/queries/settings-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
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

  const handleOpenEdit = useCallback((item: AcademicYearDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }, [])

  const handleActivate = useCallback(
    async (item: AcademicYearDto) => {
      setBusyRowId(item.id)
      try {
        const result = await activateMutation.mutateAsync(item.id)
        toast.success(result.message, 'Tahun Ajaran Aktif')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal mengaktifkan tahun ajaran.'), 'Gagal')
      } finally {
        setBusyRowId(null)
      }
    },
    [activateMutation, toast],
  )

  const handleDelete = useCallback(
    async (item: AcademicYearDto) => {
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
    },
    [confirm, deleteMutation, toast],
  )

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo(
    () =>
      createAcademicYearColumns({
        busyRowId,
        isActivating: activateMutation.isPending,
        onActivate: (item) => void handleActivate(item),
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [activateMutation.isPending, busyRowId, handleActivate, handleDelete, handleOpenEdit],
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
