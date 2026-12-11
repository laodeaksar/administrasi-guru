import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  QuestionItemActionsCell,
  QuestionItemDifficultyCell,
  QuestionItemObjectiveCell,
  QuestionItemSummaryCell,
  QuestionItemTypeCell,
  QuestionItemUsageCountCell,
} from '@/features/question-bank/components/cells/question-item-cells'
import type { QuestionItemDto } from '@/shared/types/question-bank'

const columnHelper = columnHelperFor<QuestionItemDto>()

export interface QuestionItemsColumnOptions {
  canManage: boolean
  isHeadmaster: boolean
  isDeleting: boolean
  onView: (item: QuestionItemDto) => void
  onEdit: (item: QuestionItemDto) => void
  onDelete: (item: QuestionItemDto) => void
}

// Definisi kolom tabel Daftar Butir Soal pada fitur Bank Soal & Kisi-Kisi
export function createQuestionItemsColumns({
  canManage,
  isHeadmaster,
  isDeleting,
  onView,
  onEdit,
  onDelete,
}: QuestionItemsColumnOptions): DataTableColumnDef<QuestionItemDto>[] {
  return columnHelper.columns([
    columnHelper.display({
      id: 'questionSummary',
      header: 'Butir Soal & Mapel',
      enableSorting: false,
      meta: { wrap: true },
      cell: ({ row }) => (
        <QuestionItemSummaryCell
          questionText={row.original.questionText}
          className={row.original.className}
          subjectCode={row.original.subjectCode}
          subjectName={row.original.subjectName}
          teacherName={row.original.teacherName}
          showTeacherName={isHeadmaster}
          hasTeachingDocument={Boolean(row.original.teachingDocumentTitle)}
        />
      ),
    }),
    columnHelper.accessor('learningObjective', {
      id: 'learningObjective',
      header: 'Tujuan Pembelajaran',
      meta: { wrap: true },
      cell: ({ row }) => (
        <QuestionItemObjectiveCell
          learningObjectiveCode={row.original.learningObjectiveCode}
          learningObjective={row.original.learningObjective}
        />
      ),
    }),
    columnHelper.accessor('questionType', {
      id: 'questionType',
      header: 'Bentuk',
      meta: { align: 'center' },
      cell: ({ getValue }) => <QuestionItemTypeCell questionType={getValue()} />,
    }),
    columnHelper.accessor('difficulty', {
      id: 'difficulty',
      header: 'Kesulitan',
      meta: { align: 'center' },
      cell: ({ getValue }) => <QuestionItemDifficultyCell difficulty={getValue()} />,
    }),
    columnHelper.accessor('blueprintUsageCount', {
      id: 'blueprintUsageCount',
      header: 'Kisi-Kisi',
      enableSorting: false,
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <QuestionItemUsageCountCell blueprintUsageCount={getValue()} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <QuestionItemActionsCell
          item={row.original}
          canManage={canManage}
          isDeleting={isDeleting}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ])
}
