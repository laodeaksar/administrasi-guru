import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  EnrichmentFinalScoreCell,
  EnrichmentInitialScoreCell,
  EnrichmentMarginCell,
  EnrichmentStudentIdentityCell,
} from '@/features/item-analysis/components/cells/enrichment-student-cells'
import type { EnrichmentStudentRowDto } from '@/shared/types/item-analysis'

const columnHelper = columnHelperFor<EnrichmentStudentRowDto>()

// Definisi kolom tabel Daftar Siswa Pengayaan
export function createEnrichmentStudentsColumns(): DataTableColumnDef<EnrichmentStudentRowDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('studentName', {
      id: 'studentName',
      header: 'Siswa',
      cell: ({ row }) => (
        <EnrichmentStudentIdentityCell
          studentName={row.original.studentName}
          nisn={row.original.nisn}
        />
      ),
    }),
    columnHelper.accessor('initialScore', {
      id: 'initialScore',
      header: 'Nilai Awal',
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <EnrichmentInitialScoreCell score={getValue()} />,
    }),
    columnHelper.accessor('finalScore', {
      id: 'finalScore',
      header: 'Nilai Akhir',
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <EnrichmentFinalScoreCell score={getValue()} />,
    }),
    columnHelper.accessor('marginAboveThreshold', {
      id: 'marginAboveThreshold',
      header: 'Selisih di Atas Ambang',
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <EnrichmentMarginCell marginAboveThreshold={getValue()} />,
    }),
  ])
}
