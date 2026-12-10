import { UserPlus } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { DataTable } from '@/components/ui/data-table'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createUserManagementColumns } from '@/features/user-management/columns/user-management-columns'
import {
  useManagedUsersQuery,
  useRegenerateUserPasswordMutation,
} from '@/features/user-management/queries/user-management-queries'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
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
  const { goBack } = useBackNavigation({ fallbackTo: '/pengaturan' })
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

  const handleRegenerate = useCallback(
    async (item: ManagedUserDto) => {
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
      }
      setBusyUserId(null)
    },
    [confirm, regenerateMutation, toast],
  )

  const columns = useMemo(
    () =>
      createUserManagementColumns({
        currentUserId,
        busyUserId,
        onRegenerate: (user) => void handleRegenerate(user),
      }),
    [busyUserId, currentUserId, handleRegenerate],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelola Akun Pengguna"
        description="Buat akun Guru, Kepala Sekolah, dan Admin, serta generate ulang kata sandi bila pengguna lupa."
        onBack={() => void goBack()}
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
