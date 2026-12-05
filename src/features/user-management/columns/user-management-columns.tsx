import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  UserActionsCell,
  UserIdentifierCell,
  UserNameCell,
  UserPasswordStatusCell,
  UserRoleCell,
} from '@/features/user-management/components/cells/user-management-cells'
import type { ManagedUserDto } from '@/shared/types/user-management'

const columnHelper = columnHelperFor<ManagedUserDto>()

export interface UserManagementColumnOptions {
  currentUserId: string
  busyUserId: string | null
  onRegenerate: (user: ManagedUserDto) => void
}

export function createUserManagementColumns({
  currentUserId,
  busyUserId,
  onRegenerate,
}: UserManagementColumnOptions): DataTableColumnDef<ManagedUserDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('name', {
      header: 'Nama',
      cell: ({ row }) => <UserNameCell user={row.original} />,
    }),
    columnHelper.accessor('email', {
      header: 'Email / NISN',
      cell: ({ row }) => <UserIdentifierCell user={row.original} />,
    }),
    columnHelper.accessor('nip', {
      header: 'NIP',
      meta: { numeric: true },
      cell: (info) => info.getValue() ?? '-',
    }),
    columnHelper.accessor('role', {
      header: 'Peran',
      cell: ({ row }) => <UserRoleCell user={row.original} />,
    }),
    columnHelper.accessor('mustChangePassword', {
      header: 'Status Sandi',
      cell: (info) => <UserPasswordStatusCell mustChangePassword={info.getValue()} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <UserActionsCell
          user={row.original}
          isSelf={row.original.id === currentUserId}
          isBusy={busyUserId === row.original.id}
          onRegenerate={onRegenerate}
        />
      ),
    }),
  ])
}
