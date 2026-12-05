import { Link, useNavigate } from '@tanstack/react-router'
import { CalendarRange, Plus, School } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createClassColumns } from '@/features/master-data/columns/classes-columns'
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

  const handleOpenEdit = useCallback((item: ClassDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }, [])

  const handleDelete = useCallback(
    async (item: ClassDto) => {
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
      createClassColumns({
        canEdit,
        busyRowId,
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [busyRowId, canEdit, handleDelete, handleOpenEdit],
  )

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
