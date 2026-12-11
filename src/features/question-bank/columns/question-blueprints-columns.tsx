import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  QuestionBlueprintActionsCell,
  QuestionBlueprintCountsCell,
  QuestionBlueprintDifficultyCell,
  QuestionBlueprintTitleCell,
} from '@/features/question-bank/components/cells/question-blueprint-cells'
import type { QuestionBlueprintListItemDto } from '@/shared/types/question-bank'

const columnHelper = columnHelperFor<QuestionBlueprintListItemDto>()

export interface QuestionBlueprintsColumnOptions {
  canManage: boolean
  isHeadmaster: boolean
  isDeleting: boolean
  onView: (blueprintId: string) => void
  onEdit: (blueprintId: string) => void
  onDelete: (item: QuestionBlueprintListItemDto) => void
}

// Definisi kolom tabel Daftar Kisi-Kisi pada fitur Bank Soal & Kisi-Kisi
export function createQuestionBlueprintsColumns({
  canManage,
  isHeadmaster,
  isDeleting,
  onView,
  onEdit,
  onDelete,
}: QuestionBlueprintsColumnOptions): DataTableColumnDef<QuestionBlueprintListItemDto>[] {
  return columnHelper.columns([
    columnHelper.display({
      id: 'title',
      header: 'Judul Kisi-Kisi',
      enableSorting: false,
      meta: { wrap: true },
      cell: ({ row }) => (
        <QuestionBlueprintTitleCell
          title={row.original.title}
          assessmentLabel={row.original.assessmentLabel}
          className={row.original.className}
          subjectCode={row.original.subjectCode}
          subjectName={row.original.subjectName}
          teacherName={row.original.teacherName}
          showTeacherName={isHeadmaster}
        />
      ),
    }),
    columnHelper.display({
      id: 'counts',
      header: 'Soal & TP',
      enableSorting: false,
      meta: { align: 'center', numeric: true },
      cell: ({ row }) => (
        <QuestionBlueprintCountsCell
          questionCount={row.original.questionCount}
          objectiveCount={row.original.objectiveCount}
          totalScoreWeight={row.original.totalScoreWeight}
        />
      ),
    }),
    columnHelper.display({
      id: 'difficultyBreakdown',
      header: 'Sebaran Kesulitan',
      enableSorting: false,
      cell: ({ row }) => (
        <QuestionBlueprintDifficultyCell
          easyCount={row.original.easyCount}
          mediumCount={row.original.mediumCount}
          hardCount={row.original.hardCount}
        />
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      meta: { align: 'right' },
      cell: ({ row }) => (
        <QuestionBlueprintActionsCell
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
