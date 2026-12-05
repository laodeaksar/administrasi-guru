import { useNavigate } from '@tanstack/react-router'
import { GraduationCap, Plus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { GeneratedPasswordModal } from '@/components/feedback/generated-password-modal'
import { DataTable } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createStudentColumns } from '@/features/master-data/columns/students-columns'
import {
  useCreateStudentAccountMutation,
  useDeleteStudentMutation,
  useMasterDataOptionsQuery,
  useRegenerateStudentPasswordMutation,
  useStudentsQuery,
} from '@/features/master-data/queries/master-data-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  STUDENT_ACCOUNT_FILTER_OPTIONS,
  STUDENT_STATUS_FILTER_OPTIONS,
} from '@/shared/constants/academic'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { StudentSearchParams } from '@/shared/schemas/master-data'
import type { TableSearchParams } from '@/shared/types/common'
import type { StudentDto } from '@/shared/types/master-data'
import type { GeneratedUserPasswordResult } from '@/shared/types/user-management'
import { StudentModal } from './student-modal'

export interface StudentsViewProps {
  role: UserRole
  searchState: StudentSearchParams
  onSearchStateChange: (next: StudentSearchParams) => void
}

// Halaman daftar siswa, penempatan kelas, dan pembuatan akun login NISN (/data-dasar/siswa)
export function StudentsView({ role, searchState, onSearchStateChange }: StudentsViewProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const canEdit = role === USER_ROLES.ADMIN

  const { data, isLoading } = useStudentsQuery(searchState)
  const { data: options } = useMasterDataOptionsQuery()
  const deleteMutation = useDeleteStudentMutation()
  const createAccountMutation = useCreateStudentAccountMutation()
  const regeneratePasswordMutation = useRegenerateStudentPasswordMutation()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<StudentDto | null>(null)
  const [busyRowId, setBusyRowId] = useState<string | null>(null)
  const [passwordModalState, setPasswordModalState] = useState<{
    result: GeneratedUserPasswordResult | null
    mode: 'created' | 'regenerated'
  }>({ result: null, mode: 'created' })

  const activeAcademicYear = data?.activeAcademicYear ?? options?.activeAcademicYear ?? null
  const activeClasses = options?.activeClasses ?? []

  const handleOpenCreate = () => {
    setEditingItem(null)
    setModalOpen(true)
  }

  const handleOpenEdit = useCallback((item: StudentDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }, [])

  const handleCreateAccount = useCallback(
    async (item: StudentDto) => {
      const accepted = await confirm({
        variant: 'info',
        title: `Buat akun login untuk ${item.name}?`,
        description: `Siswa akan login memakai NISN ${item.nisn} dan kata sandi acak yang dibuat server (tampil satu kali dan wajib diganti saat masuk pertama).`,
        confirmLabel: 'Ya, Buat Akun',
        cancelLabel: 'Batal',
      })
      if (!accepted) return

      setBusyRowId(item.id)
      try {
        const result = await createAccountMutation.mutateAsync(item.id)
        toast.success(result.message, 'Akun Siswa Dibuat')
        setPasswordModalState({ result, mode: 'created' })
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal membuat akun siswa.'), 'Gagal')
      } finally {
        setBusyRowId(null)
      }
    },
    [confirm, createAccountMutation, toast],
  )

  const handleRegeneratePassword = useCallback(
    async (item: StudentDto) => {
      const accepted = await confirm({
        variant: 'warning',
        title: `Generate ulang kata sandi ${item.name}?`,
        description:
          'Kata sandi lama siswa akan langsung tidak berlaku dan siswa wajib mengganti kata sandi saat masuk kembali.',
        confirmLabel: 'Ya, Generate Ulang',
        cancelLabel: 'Batal',
      })
      if (!accepted) return

      setBusyRowId(item.id)
      try {
        const result = await regeneratePasswordMutation.mutateAsync(item.id)
        toast.success(result.message, 'Kata Sandi Diperbarui')
        setPasswordModalState({ result, mode: 'regenerated' })
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal meng-generate ulang kata sandi.'), 'Gagal')
      } finally {
        setBusyRowId(null)
      }
    },
    [confirm, regeneratePasswordMutation, toast],
  )

  const handleDelete = useCallback(
    async (item: StudentDto) => {
      const accepted = await confirm({
        variant: 'danger',
        title: `Hapus siswa ${item.name}?`,
        description: item.hasAccount
          ? 'Data siswa beserta akun login NISN yang terhubung akan dihapus permanen.'
          : 'Data siswa yang dihapus tidak dapat dikembalikan.',
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
      })
      if (!accepted) return

      setBusyRowId(item.id)
      try {
        const result = await deleteMutation.mutateAsync(item.id)
        toast.success(result.message, 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus data siswa.'), 'Gagal')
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
      createStudentColumns({
        canEdit,
        busyRowId,
        onCreateAccount: (item) => void handleCreateAccount(item),
        onRegeneratePassword: (item) => void handleRegeneratePassword(item),
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [
      busyRowId,
      canEdit,
      handleCreateAccount,
      handleDelete,
      handleOpenEdit,
      handleRegeneratePassword,
    ],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daftar Siswa & Akun Siswa"
        description={
          activeAcademicYear
            ? `Kelola data siswa, penempatan kelas pada ${activeAcademicYear.label}, dan akun login NISN.`
            : 'Kelola data siswa dan akun login NISN. Aktifkan tahun ajaran untuk menempatkan siswa ke kelas.'
        }
        onBack={() => void navigate({ to: '/data-dasar' })}
        actions={
          canEdit ? (
            <HeaderButton variant="primary" icon={Plus} onClick={handleOpenCreate}>
              Tambah Siswa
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
        searchPlaceholder="Cari NISN, nama siswa, atau kelas..."
        emptyTitle="Belum ada data siswa"
        emptyDescription={
          canEdit
            ? 'Tambahkan data siswa melalui tombol Tambah Siswa, lalu buat akun login NISN langsung dari daftar ini.'
            : 'Belum ada data siswa yang cocok dengan filter yang dipilih.'
        }
        emptyAction={
          canEdit ? (
            <HeaderButton variant="primary" icon={GraduationCap} onClick={handleOpenCreate}>
              Tambah Siswa
            </HeaderButton>
          ) : undefined
        }
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter kelas siswa"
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
              <option value="unassigned">Belum Ditempatkan</option>
              {activeClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Kelas {cls.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status aktif siswa"
              value={searchState.status}
              onChange={(event) => {
                onSearchStateChange({
                  ...searchState,
                  status: event.target.value as StudentSearchParams['status'],
                  page: 1,
                })
              }}
              className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
            >
              {STUDENT_STATUS_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status akun siswa"
              value={searchState.accountStatus}
              onChange={(event) => {
                onSearchStateChange({
                  ...searchState,
                  accountStatus: event.target.value as StudentSearchParams['accountStatus'],
                  page: 1,
                })
              }}
              className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
            >
              {STUDENT_ACCOUNT_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        }
      />

      {canEdit ? (
        <>
          <StudentModal
            open={modalOpen}
            initialData={editingItem}
            activeAcademicYear={activeAcademicYear}
            activeClasses={activeClasses}
            onClose={() => {
              setModalOpen(false)
              setEditingItem(null)
            }}
          />

          <GeneratedPasswordModal
            result={passwordModalState.result}
            mode={passwordModalState.mode}
            onClose={() => setPasswordModalState({ result: null, mode: 'created' })}
          />
        </>
      ) : null}
    </div>
  )
}
