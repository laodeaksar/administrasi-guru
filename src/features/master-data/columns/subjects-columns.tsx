import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  SubjectActionsCell,
  SubjectAssignmentCountCell,
  SubjectCodeCell,
  SubjectNameCell,
} from '@/features/master-data/components/cells/subject-cells'
import type { SubjectDto } from '@/shared/types/master-data'

const columnHelper = columnHelperFor<SubjectDto>()

export interface SubjectColumnOptions {
  canEdit: boolean
  busyRowId: string | null
  onEdit: (item: SubjectDto) => void
  onDelete: (item: SubjectDto) => void
}

export function createSubjectColumns({
  canEdit,
  busyRowId,
  onEdit,
  onDelete,
}: SubjectColumnOptions): DataTableColumnDef<SubjectDto>[] {
  const columns = columnHelper.columns([
    columnHelper.accessor('code', {
      header: 'Kode',
      cell: (info) => <SubjectCodeCell code={info.getValue()} />,
    }),
    columnHelper.accessor('name', {
      header: 'Nama Mata Pelajaran',
      cell: (info) => <SubjectNameCell name={info.getValue()} />,
    }),
    columnHelper.accessor('assignmentCount', {
      header: 'Penugasan',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <SubjectAssignmentCountCell count={info.getValue()} />,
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
        <SubjectActionsCell
          item={row.original}
          isBusy={busyRowId === row.original.id}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ]
}
