import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  AcademicYearActionsCell,
  AcademicYearNameCell,
  AcademicYearPeriodCell,
  AcademicYearStatusCell,
} from '@/features/settings/components/cells/academic-year-cells'
import type { AcademicYearDto } from '@/shared/types/settings'

const columnHelper = columnHelperFor<AcademicYearDto>()

export interface AcademicYearColumnOptions {
  busyRowId: string | null
  isActivating: boolean
  onActivate: (item: AcademicYearDto) => void
  onEdit: (item: AcademicYearDto) => void
  onDelete: (item: AcademicYearDto) => void
}

export function createAcademicYearColumns({
  busyRowId,
  isActivating,
  onActivate,
  onEdit,
  onDelete,
}: AcademicYearColumnOptions): DataTableColumnDef<AcademicYearDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('name', {
      header: 'Tahun Ajaran',
      cell: (info) => <AcademicYearNameCell name={info.getValue()} />,
    }),
    columnHelper.accessor('semester', {
      header: 'Semester',
      cell: (info) => (info.getValue() === 'ganjil' ? 'Ganjil' : 'Genap'),
    }),
    columnHelper.accessor('startDate', {
      header: 'Periode Tanggal',
      meta: { numeric: true },
      cell: ({ row }) => (
        <AcademicYearPeriodCell
          startDate={row.original.startDate}
          endDate={row.original.endDate}
        />
      ),
    }),
    columnHelper.accessor('isActive', {
      header: 'Status',
      cell: (info) => <AcademicYearStatusCell isActive={info.getValue()} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <AcademicYearActionsCell
          item={row.original}
          isBusy={busyRowId === row.original.id}
          isActivating={isActivating}
          onActivate={onActivate}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ])
}
