import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  AttitudeActionsCell,
  AttitudeCategoryBadge,
  AttitudeDateCell,
  AttitudeDescriptionCell,
  AttitudeStudentCell,
} from '@/features/attitude/components/cells/attitude-cells'
import type { AttitudeNoteDto } from '@/shared/types/attitude'

const columnHelper = columnHelperFor<AttitudeNoteDto>()

export interface AttitudeColumnOptions {
  showTeacherColumnInfo: boolean
  isDeleting: boolean
  onViewDetail: (item: AttitudeNoteDto) => void
  onEdit: (item: AttitudeNoteDto) => void
  onDelete: (item: AttitudeNoteDto) => void
}

export function createAttitudeColumns({
  showTeacherColumnInfo,
  isDeleting,
  onViewDetail,
  onEdit,
  onDelete,
}: AttitudeColumnOptions): DataTableColumnDef<AttitudeNoteDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('date', {
      header: 'Tanggal',
      enableSorting: true,
      cell: ({ row }) => <AttitudeDateCell date={row.original.date} />,
    }),
    columnHelper.accessor('studentName', {
      header: 'Siswa',
      enableSorting: true,
      cell: ({ row }) => (
        <AttitudeStudentCell
          studentName={row.original.studentName}
          studentNisn={row.original.studentNisn}
          className={row.original.className}
        />
      ),
    }),
    columnHelper.accessor('category', {
      header: 'Kategori',
      enableSorting: true,
      cell: ({ row }) => <AttitudeCategoryBadge category={row.original.category} />,
    }),
    columnHelper.accessor('description', {
      header: 'Deskripsi',
      enableSorting: false,
      cell: ({ row }) => (
        <AttitudeDescriptionCell
          description={row.original.description}
          teacherName={row.original.teacherName}
          showTeacher={showTeacherColumnInfo}
          isHomeroomOnly={row.original.isHomeroomOnly}
        />
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <AttitudeActionsCell
          item={row.original}
          isDeleting={isDeleting}
          onViewDetail={onViewDetail}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ])
}
