import { useNavigate } from '@tanstack/react-router'
import { CalendarRange, Plus, Users } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LinkButton } from '@/components/ui/link-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createSubjectAssignmentColumns } from '@/features/master-data/columns/subject-assignments-columns'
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

  const [modal, setModal] = useState<{
    open: boolean
    row: SubjectAssignmentDto | null
  }>({ open: false, row: null })
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const activeAcademicYear = data?.activeAcademicYear ?? options?.activeAcademicYear ?? null
  const teachers = options?.teachers ?? []
  const activeClasses = options?.activeClasses ?? []
  const subjects = options?.subjects ?? []

  const handleOpenCreate = () => {
    setModal({ open: true, row: null })
  }

  const handleOpenEdit = useCallback((item: SubjectAssignmentDto) => {
    setModal({ open: true, row: item })
  }, [])

  const handleDelete = useCallback(
    async (item: SubjectAssignmentDto) => {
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
      }
      setBusyRowId(null)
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
      createSubjectAssignmentColumns({
        canEdit,
        busyRowId,
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [busyRowId, canEdit, handleDelete, handleOpenEdit],
  )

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
              <LinkButton
                to="/pengaturan/tahun-ajaran"
                variant="primary"
                size="sm"
                icon={CalendarRange}
              >
                Aktifkan Tahun Ajaran
              </LinkButton>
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
          open={modal.open}
          initialData={modal.row}
          activeAcademicYear={activeAcademicYear}
          teachers={teachers}
          activeClasses={activeClasses}
          subjects={subjects}
          onClose={() => setModal({ open: false, row: null })}
        />
      ) : null}
    </div>
  )
}
