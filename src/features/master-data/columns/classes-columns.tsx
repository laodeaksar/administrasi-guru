import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  ClassAcademicYearCell,
  ClassActionsCell,
  ClassGradeLevelCell,
  ClassHomeroomTeacherCell,
  ClassNameCell,
  ClassStudentCountCell,
} from '@/features/master-data/components/cells/class-cells'
import type { ClassDto } from '@/shared/types/master-data'

const columnHelper = columnHelperFor<ClassDto>()

export interface ClassColumnOptions {
  canEdit: boolean
  busyRowId: string | null
  onEdit: (item: ClassDto) => void
  onDelete: (item: ClassDto) => void
}

export function createClassColumns({
  canEdit,
  busyRowId,
  onEdit,
  onDelete,
}: ClassColumnOptions): DataTableColumnDef<ClassDto>[] {
  const columns = columnHelper.columns([
    columnHelper.accessor('name', {
      header: 'Nama Kelas',
      cell: ({ row }) => <ClassNameCell item={row.original} />,
    }),
    columnHelper.accessor('gradeLevel', {
      header: 'Tingkat',
      cell: (info) => <ClassGradeLevelCell gradeLevel={info.getValue()} />,
    }),
    columnHelper.accessor('academicYearName', {
      header: 'Tahun Ajaran',
      cell: ({ row }) => <ClassAcademicYearCell item={row.original} />,
    }),
    columnHelper.accessor('homeroomTeacherName', {
      header: 'Wali Kelas',
      cell: (info) => <ClassHomeroomTeacherCell teacherName={info.getValue()} />,
    }),
    columnHelper.accessor('studentCount', {
      header: 'Siswa',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <ClassStudentCountCell count={info.getValue()} />,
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
        <ClassActionsCell
          item={row.original}
          isBusy={busyRowId === row.original.id}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ]
}
