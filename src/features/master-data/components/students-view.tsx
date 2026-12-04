import { useNavigate } from '@tanstack/react-router'
import {
  CheckCircle2,
  Clock,
  GraduationCap,
  KeyRound,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { GeneratedPasswordModal } from '@/components/feedback/generated-password-modal'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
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
  STUDENT_GENDER_LABELS,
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

  const handleOpenEdit = (item: StudentDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo<DataTableColumnDef<StudentDto>[]>(() => {
    const baseColumns: DataTableColumnDef<StudentDto>[] = [
      {
        accessorKey: 'nisn',
        header: 'NISN',
        meta: { numeric: true },
        cell: (info) => (
          <span className="font-mono text-xs font-semibold tabular-nums text-base-content sm:text-sm">
            {String(info.getValue())}
          </span>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Nama Siswa',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-semibold text-base-content">{row.original.name}</p>
            <p className="text-xs text-base-content/65 sm:hidden">
              {STUDENT_GENDER_LABELS[row.original.gender]} ·{' '}
              {row.original.className ?? 'Belum ada kelas'}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'gender',
        header: 'L/P',
        cell: ({ row }) => (
          <span className="text-base-content">{STUDENT_GENDER_LABELS[row.original.gender]}</span>
        ),
      },
      {
        accessorKey: 'className',
        header: 'Kelas Aktif',
        cell: ({ row }) =>
          row.original.className ? (
            <Badge variant="primary" size="xs">
              {row.original.className}
            </Badge>
          ) : (
            <span className="text-xs text-base-content/50">Belum ditempatkan</span>
          ),
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isActive ? (
            <Badge variant="success" size="xs">
              Aktif
            </Badge>
          ) : (
            <Badge variant="neutral" size="xs">
              Nonaktif
            </Badge>
          ),
      },
      {
        id: 'accountStatus',
        header: 'Akun Login',
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original
          if (!item.hasAccount) {
            return <Badge variant="neutral" size="xs">Belum Ada</Badge>
          }
          return item.mustChangePassword ? (
            <Badge variant="warning" size="xs" icon={Clock}>
              Wajib Ganti Sandi
            </Badge>
          ) : (
            <Badge variant="success" size="xs" icon={CheckCircle2}>
              Aktif (NISN)
            </Badge>
          )
        },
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

          const handleCreateAccount = async () => {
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
          }

          const handleRegeneratePassword = async () => {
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
          }

          const handleDelete = async () => {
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
          }

          return (
            <div className="inline-flex flex-wrap items-center justify-end gap-1">
              {!item.hasAccount ? (
                <button
                  type="button"
                  disabled={isRowBusy}
                  onClick={() => void handleCreateAccount()}
                  className="btn btn-outline btn-xs min-h-8 gap-1 border-primary/40 text-primary hover:border-primary hover:bg-primary hover:text-primary-content whitespace-nowrap"
                >
                  <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isRowBusy ? 'Memproses...' : 'Buat Akun'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isRowBusy}
                  onClick={() => void handleRegeneratePassword()}
                  className="btn btn-outline btn-xs min-h-8 gap-1 border-base-300 text-base-content hover:border-primary hover:bg-primary/10 hover:text-primary whitespace-nowrap"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isRowBusy ? 'Memproses...' : 'Reset Sandi'}</span>
                </button>
              )}

              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => handleOpenEdit(item)}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
                aria-label={`Ubah siswa ${item.name}`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>

              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => void handleDelete()}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
                aria-label={`Hapus siswa ${item.name}`}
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
  }, [
    busyRowId,
    canEdit,
    confirm,
    createAccountMutation,
    deleteMutation,
    regeneratePasswordMutation,
    toast,
  ])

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
