import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  AssignmentActionsCell,
  AssignmentClassCell,
  AssignmentScheduleCountCell,
  AssignmentSubjectCell,
  AssignmentTeacherCell,
} from '@/features/master-data/components/cells/subject-assignment-cells'
import type { SubjectAssignmentDto } from '@/shared/types/master-data'

const columnHelper = columnHelperFor<SubjectAssignmentDto>()

export interface SubjectAssignmentColumnOptions {
  canEdit: boolean
  busyRowId: string | null
  onEdit: (item: SubjectAssignmentDto) => void
  onDelete: (item: SubjectAssignmentDto) => void
}

export function createSubjectAssignmentColumns({
  canEdit,
  busyRowId,
  onEdit,
  onDelete,
}: SubjectAssignmentColumnOptions): DataTableColumnDef<SubjectAssignmentDto>[] {
  const columns = columnHelper.columns([
    columnHelper.accessor('className', {
      header: 'Kelas',
      cell: ({ row }) => <AssignmentClassCell item={row.original} />,
    }),
    columnHelper.accessor('subjectName', {
      header: 'Mata Pelajaran',
      cell: ({ row }) => <AssignmentSubjectCell item={row.original} />,
    }),
    columnHelper.accessor('teacherName', {
      header: 'Guru Pengampu',
      cell: ({ row }) => <AssignmentTeacherCell item={row.original} />,
    }),
    columnHelper.accessor('scheduleCount', {
      header: 'Slot Jadwal',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <AssignmentScheduleCountCell count={info.getValue()} />,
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
        <AssignmentActionsCell
          item={row.original}
          isBusy={busyRowId === row.original.id}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ]
}
