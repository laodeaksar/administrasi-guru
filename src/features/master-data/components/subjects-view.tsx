import { useNavigate } from '@tanstack/react-router'
import { BookMarked, Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createSubjectColumns } from '@/features/master-data/columns/subjects-columns'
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

  const handleOpenEdit = useCallback((item: SubjectDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }, [])

  const handleDelete = useCallback(
    async (item: SubjectDto) => {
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
      createSubjectColumns({
        canEdit,
        busyRowId,
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [busyRowId, canEdit, handleDelete, handleOpenEdit],
  )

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
