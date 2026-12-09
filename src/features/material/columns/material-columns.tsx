import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  MaterialActionsCell,
  MaterialOwnerCell,
  MaterialSourceCell,
  MaterialSubjectCell,
  MaterialTitleCell,
  MaterialTypeBadge,
} from '@/features/material/components/cells/material-cells'
import type { TeachingMaterialDto } from '@/shared/types/material'

const columnHelper = columnHelperFor<TeachingMaterialDto>()

export interface MaterialColumnOptions {
  canManageOwn: boolean
  isDeleting: boolean
  onEdit: (item: TeachingMaterialDto) => void
  onDelete: (item: TeachingMaterialDto) => void
}

export function createMaterialColumns({
  canManageOwn,
  isDeleting,
  onEdit,
  onDelete,
}: MaterialColumnOptions): DataTableColumnDef<TeachingMaterialDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('title', {
      header: 'Judul Materi',
      enableSorting: true,
      cell: ({ row }) => <MaterialTitleCell item={row.original} />,
    }),
    columnHelper.accessor('subjectName', {
      header: 'Mata Pelajaran',
      enableSorting: true,
      cell: ({ row }) => <MaterialSubjectCell item={row.original} />,
    }),
    columnHelper.accessor('type', {
      header: 'Jenis',
      enableSorting: true,
      cell: ({ row }) => <MaterialTypeBadge type={row.original.type} />,
    }),
    columnHelper.display({
      id: 'source',
      header: 'Sumber / File',
      enableSorting: false,
      cell: ({ row }) => <MaterialSourceCell item={row.original} />,
    }),
    columnHelper.accessor('teacherName', {
      header: 'Guru Pengunggah',
      enableSorting: true,
      cell: ({ row }) => <MaterialOwnerCell item={row.original} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <MaterialActionsCell
          item={row.original}
          canManageOwn={canManageOwn}
          isDeleting={isDeleting}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ])
}
