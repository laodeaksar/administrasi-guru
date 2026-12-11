import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  AnalyzedItemAverageCell,
  AnalyzedItemDifficultyCell,
  AnalyzedItemDiscriminationCell,
  AnalyzedItemLabelCell,
  AnalyzedItemMaxScoreCell,
  AnalyzedItemNumberCell,
} from '@/features/item-analysis/components/cells/analyzed-item-cells'
import type { AnalyzedItemRowDto } from '@/shared/types/item-analysis'

const columnHelper = columnHelperFor<AnalyzedItemRowDto>()

// Definisi kolom tabel Analisis Butir Soal (Indeks Kesukaran P & Daya Pembeda D)
export function createAnalyzedItemsColumns(): DataTableColumnDef<AnalyzedItemRowDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('questionNumber', {
      id: 'questionNumber',
      header: 'No.',
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <AnalyzedItemNumberCell questionNumber={getValue()} />,
    }),
    columnHelper.accessor('label', {
      id: 'label',
      header: 'Butir Soal / Indikator',
      enableSorting: false,
      meta: { wrap: true },
      cell: ({ row }) => (
        <AnalyzedItemLabelCell
          label={row.original.label}
          learningObjective={row.original.learningObjective}
        />
      ),
    }),
    columnHelper.accessor('maxScore', {
      id: 'maxScore',
      header: 'Skor Maks',
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <AnalyzedItemMaxScoreCell maxScore={getValue()} />,
    }),
    columnHelper.accessor('averageScore', {
      id: 'averageScore',
      header: 'Rata-rata',
      meta: { align: 'center', numeric: true },
      cell: ({ row }) => (
        <AnalyzedItemAverageCell
          averageScore={row.original.averageScore}
          respondentCount={row.original.respondentCount}
        />
      ),
    }),
    columnHelper.accessor('difficultyIndex', {
      id: 'difficultyIndex',
      header: 'Tingkat Kesukaran (P)',
      meta: { align: 'center', numeric: true },
      cell: ({ row }) => (
        <AnalyzedItemDifficultyCell
          difficultyIndex={row.original.difficultyIndex}
          difficultyCategory={row.original.difficultyCategory}
        />
      ),
    }),
    columnHelper.accessor('discriminationIndex', {
      id: 'discriminationIndex',
      header: 'Daya Pembeda (D)',
      meta: { align: 'center', numeric: true },
      cell: ({ row }) => (
        <AnalyzedItemDiscriminationCell
          discriminationIndex={row.original.discriminationIndex}
          discriminationCategory={row.original.discriminationCategory}
        />
      ),
    }),
  ])
}
