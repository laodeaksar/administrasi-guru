import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  StudentAccountStatusCell,
  StudentActionsCell,
  StudentClassCell,
  StudentGenderCell,
  StudentNameCell,
  StudentNisnCell,
  StudentStatusCell,
} from '@/features/master-data/components/cells/student-cells'
import type { StudentDto } from '@/shared/types/master-data'

const columnHelper = columnHelperFor<StudentDto>()

export interface StudentColumnOptions {
  canEdit: boolean
  busyRowId: string | null
  onCreateAccount: (item: StudentDto) => void
  onRegeneratePassword: (item: StudentDto) => void
  onEdit: (item: StudentDto) => void
  onDelete: (item: StudentDto) => void
}

export function createStudentColumns({
  canEdit,
  busyRowId,
  onCreateAccount,
  onRegeneratePassword,
  onEdit,
  onDelete,
}: StudentColumnOptions): DataTableColumnDef<StudentDto>[] {
  const columns = columnHelper.columns([
    columnHelper.accessor('nisn', {
      header: 'NISN',
      meta: { numeric: true },
      cell: (info) => <StudentNisnCell nisn={info.getValue()} />,
    }),
    columnHelper.accessor('name', {
      header: 'Nama Siswa',
      cell: ({ row }) => <StudentNameCell item={row.original} />,
    }),
    columnHelper.accessor('gender', {
      header: 'L/P',
      cell: (info) => <StudentGenderCell gender={info.getValue()} />,
    }),
    columnHelper.accessor('className', {
      header: 'Kelas Aktif',
      cell: (info) => <StudentClassCell className={info.getValue()} />,
    }),
    columnHelper.accessor('isActive', {
      header: 'Status',
      cell: (info) => <StudentStatusCell isActive={info.getValue()} />,
    }),
    columnHelper.display({
      id: 'accountStatus',
      header: 'Akun Login',
      enableSorting: false,
      cell: ({ row }) => <StudentAccountStatusCell item={row.original} />,
    }),
  ])

  if (!canEdit) {
    return columns
  }

  return [
    ...columns,
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <StudentActionsCell
          item={row.original}
          isBusy={busyRowId === row.original.id}
          onCreateAccount={onCreateAccount}
          onRegeneratePassword={onRegeneratePassword}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ]
}
