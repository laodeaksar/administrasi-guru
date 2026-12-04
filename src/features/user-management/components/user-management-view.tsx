import { useNavigate } from '@tanstack/react-router'
import { CheckCircle2, Clock, KeyRound, UserCheck, UserPlus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useManagedUsersQuery,
  useRegenerateUserPasswordMutation,
} from '@/features/user-management/queries/user-management-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLE_LABELS, USER_ROLES } from '@/shared/constants/roles'
import {
  USER_ROLE_FILTER_OPTIONS,
  type UserManagementSearchParams,
} from '@/shared/schemas/user-management'
import type { TableSearchParams } from '@/shared/types/common'
import type {
  GeneratedUserPasswordResult,
  ManagedUserDto,
} from '@/shared/types/user-management'
import { CreateUserModal } from './create-user-modal'
import { GeneratedPasswordModal } from './generated-password-modal'

export interface UserManagementViewProps {
  currentUserId: string
  searchState: UserManagementSearchParams
  onSearchStateChange: (next: UserManagementSearchParams) => void
}

// Halaman pengelolaan akun pengguna oleh Admin: daftar akun, tambah staf, dan generate ulang kata sandi
export function UserManagementView({
  currentUserId,
  searchState,
  onSearchStateChange,
}: UserManagementViewProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()

  const { data, isLoading } = useManagedUsersQuery(searchState)
  const regenerateMutation = useRegenerateUserPasswordMutation()

  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [passwordModalState, setPasswordModalState] = useState<{
    result: GeneratedUserPasswordResult | null
    mode: 'created' | 'regenerated'
  }>({ result: null, mode: 'created' })
  const [busyUserId, setBusyUserId] = useState<string | null>(null)

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo<DataTableColumnDef<ManagedUserDto>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Nama',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-semibold text-base-content">{row.original.name}</p>
            <p className="text-xs text-base-content/65 sm:hidden">
              {row.original.role === USER_ROLES.STUDENT
                ? `NISN ${row.original.nisn ?? '-'}`
                : row.original.email}
            </p>
          </div>
        ),
      },
      {
        accessorKey: 'email',
        header: 'Email / NISN',
        cell: ({ row }) =>
          row.original.role === USER_ROLES.STUDENT ? (
            <span className="tabular-nums text-base-content">
              NISN {row.original.nisn ?? '-'}
            </span>
          ) : (
            <span className="text-base-content">{row.original.email}</span>
          ),
      },
      {
        accessorKey: 'nip',
        header: 'NIP',
        meta: { numeric: true },
        cell: (info) => (info.getValue() ? String(info.getValue()) : '-'),
      },
      {
        accessorKey: 'role',
        header: 'Peran',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="primary" size="xs">
              {USER_ROLE_LABELS[row.original.role]}
            </Badge>
            {row.original.isHomeroomTeacher ? (
              <Badge variant="info" size="xs" icon={UserCheck}>
                Wali Kelas
              </Badge>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'mustChangePassword',
        header: 'Status Sandi',
        cell: ({ row }) =>
          row.original.mustChangePassword ? (
            <Badge variant="warning" size="xs" icon={Clock}>
              Wajib Ganti
            </Badge>
          ) : (
            <Badge variant="success" size="xs" icon={CheckCircle2}>
              Aktif
            </Badge>
          ),
      },
      {
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => {
          const item = row.original
          const isSelf = item.id === currentUserId
          const isRowBusy = busyUserId === item.id

          const handleRegenerate = async () => {
            const accepted = await confirm({
              variant: 'warning',
              title: `Generate ulang kata sandi untuk ${item.name}?`,
              description:
                'Kata sandi lama akan langsung tidak berlaku, sesi login aktif akun tersebut akan dihentikan, dan pemilik akun wajib mengganti kata sandi saat masuk kembali.',
              confirmLabel: 'Ya, Generate Ulang',
              cancelLabel: 'Batal',
            })
            if (!accepted) return

            setBusyUserId(item.id)
            try {
              const result = await regenerateMutation.mutateAsync(item.id)
              toast.success(result.message, 'Kata Sandi Diperbarui')
              setPasswordModalState({ result, mode: 'regenerated' })
            } catch (err) {
              toast.error(getErrorMessage(err, 'Gagal meng-generate ulang kata sandi.'), 'Gagal')
            } finally {
              setBusyUserId(null)
            }
          }

          return (
            <button
              type="button"
              disabled={isSelf || isRowBusy}
              title={
                isSelf
                  ? 'Gunakan menu Akun untuk mengganti kata sandi Anda sendiri'
                  : 'Generate kata sandi baru acak'
              }
              onClick={() => void handleRegenerate()}
              className="btn btn-outline btn-xs min-h-8 gap-1.5 border-base-300 text-base-content hover:border-primary hover:bg-primary/10 hover:text-primary whitespace-nowrap"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {isSelf
                  ? 'Akun Anda'
                  : isRowBusy
                    ? 'Memproses...'
                    : 'Generate Ulang Sandi'}
              </span>
            </button>
          )
        },
      },
    ],
    [busyUserId, confirm, currentUserId, regenerateMutation, toast],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelola Akun Pengguna"
        description="Buat akun Guru, Kepala Sekolah, dan Admin, serta generate ulang kata sandi bila pengguna lupa."
        onBack={() => void navigate({ to: '/pengaturan' })}
        actions={
          <HeaderButton
            variant="primary"
            icon={UserPlus}
            onClick={() => setIsCreateOpen(true)}
          >
            Tambah Akun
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
        searchPlaceholder="Cari nama, email, NIP, atau NISN..."
        emptyTitle="Belum ada akun yang cocok"
        emptyDescription="Tambahkan akun Guru, Kepala Sekolah, atau Admin melalui tombol Tambah Akun."
        emptyAction={
          <HeaderButton
            variant="primary"
            icon={UserPlus}
            onClick={() => setIsCreateOpen(true)}
          >
            Tambah Akun
          </HeaderButton>
        }
        toolbarExtra={
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-xs font-medium text-base-content/70">Filter Peran:</span>
            <select
              aria-label="Filter peran pengguna"
              value={searchState.role}
              onChange={(event) => {
                const nextRole = event.target.value as UserManagementSearchParams['role']
                onSearchStateChange({
                  ...searchState,
                  role: nextRole,
                  page: 1,
                })
              }}
              className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
            >
              {USER_ROLE_FILTER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        }
      />

      <CreateUserModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(result) => setPasswordModalState({ result, mode: 'created' })}
      />

      <GeneratedPasswordModal
        result={passwordModalState.result}
        mode={passwordModalState.mode}
        onClose={() => setPasswordModalState({ result: null, mode: 'created' })}
      />
    </div>
  )
}
