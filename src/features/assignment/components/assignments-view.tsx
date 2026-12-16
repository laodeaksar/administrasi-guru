import { useNavigate, useRouterState } from '@tanstack/react-router'
import { AlertCircle, ClipboardList, Plus, RotateCcw } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import { createAssignmentsColumns } from '@/features/assignment/columns/assignments-columns'
import {
  useAssignmentOptionsQuery,
  useAssignmentsListQuery,
  useDeleteAssignmentMutation,
  usePublishAssignmentMutation,
  useUnpublishAssignmentMutation,
} from '@/features/assignment/queries/assignment-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  ONLINE_ASSIGNMENT_STATUS_LABELS,
  ONLINE_ASSIGNMENT_STATUS_VALUES,
} from '@/shared/constants/assignment'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { OnlineAssignmentSearchParams } from '@/shared/schemas/assignment'
import type {
  OnlineAssignmentDetailDto,
  OnlineAssignmentListItemDto,
} from '@/shared/types/assignment'
import { AssignmentDetailModal } from './assignment-detail-modal'
import { AssignmentFormModal } from './assignment-form-modal'

export interface AssignmentsViewProps {
  role: UserRole
  searchState: OnlineAssignmentSearchParams
  onSearchStateChange: (next: OnlineAssignmentSearchParams) => void
}

// Halaman utama daftar Tugas Online (/tugas): Guru (kelola milik sendiri) & Kepala Sekolah (baca-saja)
export function AssignmentsView({
  role,
  searchState,
  onSearchStateChange,
}: AssignmentsViewProps) {
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const confirm = useConfirm()
  const toast = useToast()

  const isTeacher = role === USER_ROLES.TEACHER
  const isMonitor = role === USER_ROLES.HEADMASTER || role === USER_ROLES.ADMIN

  const [detailModal, setDetailModal] = useState<{
    open: boolean
    row: string | null
  }>({ open: false, row: null })

  const [formModal, setFormModal] = useState<{
    open: boolean
    assignmentId: string | null
    defaultSubjectAssignmentId?: string
  }>({ open: false, assignmentId: null })

  const optionsQuery = useAssignmentOptionsQuery()
  const listQuery = useAssignmentsListQuery(searchState)
  const publishMutation = usePublishAssignmentMutation()
  const unpublishMutation = useUnpublishAssignmentMutation()
  const deleteMutation = useDeleteAssignmentMutation()

  const activeAcademicYear = optionsQuery.data?.activeAcademicYear ?? null
  const canManage = optionsQuery.data?.canManage ?? isTeacher
  const assignments = optionsQuery.data?.assignments ?? []
  const classes = optionsQuery.data?.classes ?? []
  const teachers = optionsQuery.data?.teachers ?? []

  const isBusy =
    publishMutation.isPending || unpublishMutation.isPending || deleteMutation.isPending

  const statusFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Status' },
      ...ONLINE_ASSIGNMENT_STATUS_VALUES.map((status) => ({
        value: status,
        label: ONLINE_ASSIGNMENT_STATUS_LABELS[status],
      })),
    ],
    [],
  )

  const classFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Kelas' },
      ...classes.map((cls) => ({
        value: cls.id,
        label: cls.name,
      })),
    ],
    [classes],
  )

  const assignmentFilterOptions = useMemo(() => {
    const filtered =
      searchState.classId !== 'all'
        ? assignments.filter((item) => item.classId === searchState.classId)
        : assignments
    return [
      { value: 'all', label: 'Semua Mapel' },
      ...filtered.map((item) => ({
        value: item.id,
        label: item.label,
      })),
    ]
  }, [assignments, searchState.classId])

  const teacherFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Guru' },
      ...teachers.map((teacher) => ({
        value: teacher.id,
        label: teacher.name,
      })),
    ],
    [teachers],
  )

  const hasActiveFilters =
    searchState.status !== 'all' ||
    searchState.classId !== 'all' ||
    searchState.subjectAssignmentId !== 'all' ||
    (isMonitor && searchState.teacherId !== 'all') ||
    searchState.search.trim().length > 0

  const handleResetFilters = () => {
    onSearchStateChange({
      ...searchState,
      search: '',
      status: 'all',
      classId: 'all',
      subjectAssignmentId: 'all',
      teacherId: 'all',
      page: 1,
    })
  }

  const handleCreate = useCallback(() => {
    setFormModal({
      open: true,
      assignmentId: null,
      defaultSubjectAssignmentId:
        searchState.subjectAssignmentId !== 'all'
          ? searchState.subjectAssignmentId
          : undefined,
    })
  }, [searchState.subjectAssignmentId])

  const handleEdit = useCallback((id: string) => {
    setDetailModal({ open: false, row: null })
    setFormModal({
      open: true,
      assignmentId: id,
    })
  }, [])

  const handleOpenSubmissions = useCallback(
    (id: string) => {
      setDetailModal({ open: false, row: null })
      void navigate({
        to: '/tugas/$tugasId/pengerjaan',
        params: { tugasId: id },
        search: {
          search: '',
          sortBy: 'studentName',
          sortDir: 'asc',
          page: 1,
          pageSize: 20,
          status: 'all',
          redirect: currentHref,
        },
      })
    },
    [navigate, currentHref],
  )

  const handlePublish = useCallback(
    async (item: Pick<OnlineAssignmentListItemDto, 'id' | 'title' | 'className' | 'questionCount' | 'dueAt'>) => {
      if (item.questionCount < 1) {
        toast.error('Tambahkan minimal 1 soal terlebih dahulu sebelum menerbitkan tugas.')
        return
      }
      if (!item.dueAt) {
        toast.error('Tentukan tenggat pengumpulan terlebih dahulu melalui tombol Ubah.')
        return
      }

      const confirmed = await confirm({
        variant: 'info',
        title: 'Terbitkan Tugas ke Kelas?',
        description: `Tugas "${item.title}" akan diterbitkan ke kelas ${item.className}. Setelah ada siswa yang mulai mengerjakan, soal tugas akan terkunci otomatis.`,
        confirmLabel: 'Ya, Terbitkan',
        cancelLabel: 'Batal',
      })
      if (!confirmed) return

      try {
        await publishMutation.mutateAsync(item.id)
        toast.success(`Tugas "${item.title}" berhasil diterbitkan ke kelas ${item.className}.`)
        setDetailModal({ open: false, row: null })
      } catch (error) {
        toast.error(getErrorMessage(error, 'Gagal menerbitkan tugas.'))
      }
    },
    [confirm, publishMutation, toast],
  )

  const handleUnpublish = useCallback(
    async (item: OnlineAssignmentListItemDto) => {
      const confirmed = await confirm({
        variant: 'warning',
        title: 'Tarik Tugas ke Draft?',
        description: `Tugas "${item.title}" akan dikembalikan ke status Draft sehingga tidak terlihat oleh siswa dan soalnya dapat diubah kembali.`,
        confirmLabel: 'Tarik ke Draft',
        cancelLabel: 'Batal',
      })
      if (!confirmed) return

      try {
        await unpublishMutation.mutateAsync(item.id)
        toast.success(`Tugas "${item.title}" berhasil dikembalikan ke Draft.`)
      } catch (error) {
        toast.error(getErrorMessage(error, 'Gagal menarik tugas ke Draft.'))
      }
    },
    [confirm, unpublishMutation, toast],
  )

  const handleDelete = useCallback(
    async (item: OnlineAssignmentListItemDto) => {
      const confirmed = await confirm({
        variant: 'danger',
        title: 'Hapus Tugas Online?',
        description: `Tugas "${item.title}" beserta seluruh soal di dalamnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.`,
        confirmLabel: 'Hapus Tugas',
        cancelLabel: 'Batal',
      })
      if (!confirmed) return

      try {
        await deleteMutation.mutateAsync(item.id)
        toast.success(`Tugas "${item.title}" berhasil dihapus.`)
        if (detailModal.row === item.id) {
          setDetailModal({ open: false, row: null })
        }
      } catch (error) {
        toast.error(getErrorMessage(error, 'Gagal menghapus tugas.'))
      }
    },
    [confirm, deleteMutation, toast, detailModal.row],
  )

  const columns = useMemo(
    () =>
      createAssignmentsColumns({
        canManage,
        showTeacherColumn: isMonitor,
        isBusy,
        onView: (item) => setDetailModal({ open: true, row: item.id }),
        onOpenSubmissions: (item) => handleOpenSubmissions(item.id),
        onEdit: (item) => handleEdit(item.id),
        onPublish: (item) => void handlePublish(item),
        onUnpublish: (item) => void handleUnpublish(item),
        onDelete: (item) => void handleDelete(item),
      }),
    [
      canManage,
      isMonitor,
      isBusy,
      handleOpenSubmissions,
      handleEdit,
      handlePublish,
      handleUnpublish,
      handleDelete,
    ],
  )

  const handlePublishFromModal = useCallback(
    (detail: OnlineAssignmentDetailDto) => {
      void handlePublish(detail)
    },
    [handlePublish],
  )

  const rows = listQuery.data?.items ?? []
  const totalRows = listQuery.data?.total ?? 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tugas Online"
        description={
          activeAcademicYear
            ? isTeacher
              ? `Susun soal pilihan ganda atau uraian, atur tenggat, dan terbitkan tugas ke kelas Anda (${activeAcademicYear.name} • Semester ${activeAcademicYear.semester}).`
              : `Pantau daftar tugas online yang dibuat guru pada tahun ajaran ${activeAcademicYear.name} • Semester ${activeAcademicYear.semester}.`
            : 'Kelola tugas online untuk kelas dan mata pelajaran Anda.'
        }
        actions={
          isTeacher ? (
            <HeaderButton
              type="button"
              icon={Plus}
              disabled={!activeAcademicYear || assignments.length === 0}
              onClick={handleCreate}
            >
              Buat Tugas
            </HeaderButton>
          ) : (
            <Badge variant="info" size="md">
              Mode Pantau (Baca Saja)
            </Badge>
          )
        }
      />

      {optionsQuery.isLoading ? (
        <LoadingState variant="table" rows={5} />
      ) : !activeAcademicYear ? (
        <Card>
          <EmptyState
            icon={AlertCircle}
            title="Belum ada tahun ajaran aktif"
            description="Fitur Tugas Online membutuhkan tahun ajaran aktif. Minta Admin sekolah mengaktifkan tahun ajaran terlebih dahulu."
          />
        </Card>
      ) : isTeacher && assignments.length === 0 && classes.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Belum ada penugasan mengajar"
            description="Anda belum terdaftar mengampu kelas dan mata pelajaran pada tahun ajaran aktif. Hubungi Admin sekolah untuk mengatur penugasan mengajar."
          />
        </Card>
      ) : (
        <>
          {/* Bilah filter tersinkron dengan URL */}
          <Card padding="sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Status"
                size="sm"
                options={statusFilterOptions}
                value={searchState.status}
                onChange={(value) =>
                  onSearchStateChange({
                    ...searchState,
                    status: value as OnlineAssignmentSearchParams['status'],
                    page: 1,
                  })
                }
              />

              <Select
                label="Kelas"
                size="sm"
                options={classFilterOptions}
                value={searchState.classId}
                onChange={(value) =>
                  onSearchStateChange({
                    ...searchState,
                    classId: value,
                    subjectAssignmentId: 'all',
                    page: 1,
                  })
                }
              />

              <Select
                label="Kelas & Mapel"
                size="sm"
                options={assignmentFilterOptions}
                value={searchState.subjectAssignmentId}
                onChange={(value) =>
                  onSearchStateChange({
                    ...searchState,
                    subjectAssignmentId: value,
                    page: 1,
                  })
                }
              />

              {isMonitor ? (
                <Select
                  label="Guru"
                  size="sm"
                  options={teacherFilterOptions}
                  value={searchState.teacherId}
                  onChange={(value) =>
                    onSearchStateChange({
                      ...searchState,
                      teacherId: value,
                      page: 1,
                    })
                  }
                />
              ) : (
                <div className="flex items-end">
                  {hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      icon={RotateCcw}
                      onClick={handleResetFilters}
                      className="w-full sm:w-auto"
                    >
                      Reset Filter
                    </Button>
                  ) : null}
                </div>
              )}
            </div>

            {isMonitor && hasActiveFilters ? (
              <div className="mt-3 flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={RotateCcw}
                  onClick={handleResetFilters}
                >
                  Reset Filter
                </Button>
              </div>
            ) : null}
          </Card>

          {/* Tabel Daftar Tugas Online */}
          <DataTable
            data={rows}
            columns={columns}
            searchState={searchState}
            onSearchStateChange={(next) =>
              onSearchStateChange({
                ...searchState,
                ...next,
                sortBy:
                  next.sortBy === 'title' ||
                  next.sortBy === 'dueAt' ||
                  next.sortBy === 'status' ||
                  next.sortBy === 'updatedAt'
                    ? next.sortBy
                    : 'updatedAt',
              })
            }
            manualMode
            totalRows={totalRows}
            isLoading={listQuery.isLoading}
            searchPlaceholder="Cari judul tugas, petunjuk, kelas, atau mapel..."
            emptyTitle={
              hasActiveFilters
                ? 'Tidak ada tugas yang sesuai filter'
                : 'Belum ada tugas online'
            }
            emptyDescription={
              hasActiveFilters
                ? 'Coba ubah kata kunci pencarian atau reset filter yang sedang aktif.'
                : isTeacher
                  ? 'Mulai buat tugas pertama Anda dengan mengambil soal dari Bank Soal atau menulis soal langsung.'
                  : 'Belum ada guru yang membuat tugas online pada tahun ajaran ini.'
            }
            emptyAction={
              hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={RotateCcw}
                  onClick={handleResetFilters}
                >
                  Reset Filter
                </Button>
              ) : isTeacher ? (
                <Button type="button" variant="primary" size="sm" icon={Plus} onClick={handleCreate}>
                  Buat Tugas Pertama
                </Button>
              ) : undefined
            }
          />
        </>
      )}

      <AssignmentDetailModal
        open={detailModal.open}
        assignmentId={detailModal.row}
        canManage={canManage}
        isPublishing={publishMutation.isPending}
        onClose={() => setDetailModal({ open: false, row: null })}
        onOpenSubmissions={handleOpenSubmissions}
        onEdit={handleEdit}
        onPublish={canManage ? handlePublishFromModal : undefined}
      />

      {isTeacher ? (
        <AssignmentFormModal
          open={formModal.open}
          assignmentId={formModal.assignmentId}
          defaultSubjectAssignmentId={formModal.defaultSubjectAssignmentId}
          onClose={() => setFormModal({ open: false, assignmentId: null })}
        />
      ) : null}
    </div>
  )
}
