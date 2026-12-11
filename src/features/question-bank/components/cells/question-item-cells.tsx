import { Eye, Link2, Pencil, Trash2 } from 'lucide-react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
import {
  QUESTION_DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type QuestionDifficulty,
  type QuestionType,
} from '@/shared/constants/question-bank'
import type { QuestionItemDto } from '@/shared/types/question-bank'

function getDifficultyVariant(difficulty: QuestionDifficulty): BadgeVariant {
  if (difficulty === 'mudah') return 'success'
  if (difficulty === 'sedang') return 'warning'
  return 'error'
}

export interface QuestionItemSummaryCellProps {
  questionText: string
  className: string
  subjectCode: string
  subjectName: string
  teacherName: string
  showTeacherName: boolean
  hasTeachingDocument: boolean
}

export function QuestionItemSummaryCell({
  questionText,
  className,
  subjectCode,
  subjectName,
  teacherName,
  showTeacherName,
  hasTeachingDocument,
}: QuestionItemSummaryCellProps) {
  return (
    <div className="min-w-[220px] max-w-md space-y-1">
      <p className="line-clamp-2 font-medium text-base-content">{questionText}</p>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/65">
        <span className="font-medium text-base-content/80">Kelas {className}</span>
        <span aria-hidden="true">·</span>
        <SubjectLabel
          code={subjectCode}
          name={subjectName}
          nameClassName="font-medium text-base-content/80"
        />
        {showTeacherName ? <span>· {teacherName}</span> : null}
        {hasTeachingDocument ? (
          <Badge variant="info" size="xs" icon={Link2}>
            CP/ATP
          </Badge>
        ) : null}
      </div>
    </div>
  )
}

export interface QuestionItemObjectiveCellProps {
  learningObjectiveCode: string | null
  learningObjective: string
}

export function QuestionItemObjectiveCell({
  learningObjectiveCode,
  learningObjective,
}: QuestionItemObjectiveCellProps) {
  return (
    <div className="min-w-[180px] max-w-xs text-xs text-base-content/85">
      {learningObjectiveCode ? (
        <span className="mr-1 font-semibold text-primary">[{learningObjectiveCode}]</span>
      ) : null}
      <span className="line-clamp-2">{learningObjective}</span>
    </div>
  )
}

export interface QuestionItemTypeCellProps {
  questionType: QuestionType
}

export function QuestionItemTypeCell({ questionType }: QuestionItemTypeCellProps) {
  return (
    <Badge variant="neutral" size="xs">
      {QUESTION_TYPE_LABELS[questionType]}
    </Badge>
  )
}

export interface QuestionItemDifficultyCellProps {
  difficulty: QuestionDifficulty
}

export function QuestionItemDifficultyCell({ difficulty }: QuestionItemDifficultyCellProps) {
  return (
    <Badge variant={getDifficultyVariant(difficulty)} size="xs">
      {QUESTION_DIFFICULTY_LABELS[difficulty]}
    </Badge>
  )
}

export interface QuestionItemUsageCountCellProps {
  blueprintUsageCount: number
}

export function QuestionItemUsageCountCell({
  blueprintUsageCount,
}: QuestionItemUsageCountCellProps) {
  return blueprintUsageCount > 0 ? (
    <Badge variant="info" size="xs" className="tabular-nums">
      {blueprintUsageCount}
    </Badge>
  ) : (
    <span className="text-xs text-base-content/45">0</span>
  )
}

export interface QuestionItemActionsCellProps {
  item: QuestionItemDto
  canManage: boolean
  isDeleting: boolean
  onView: (item: QuestionItemDto) => void
  onEdit: (item: QuestionItemDto) => void
  onDelete: (item: QuestionItemDto) => void
}

export function QuestionItemActionsCell({
  item,
  canManage,
  isDeleting,
  onView,
  onEdit,
  onDelete,
}: QuestionItemActionsCellProps) {
  const actions: TableRowActionItem[] = [
    {
      key: 'detail',
      label: 'Detail',
      icon: Eye,
      singleButtonVariant: 'ghost',
      ariaLabel: 'Lihat detail butir soal',
      onClick: () => onView(item),
    },
  ]

  if (canManage) {
    actions.push(
      {
        key: 'edit',
        label: 'Ubah',
        icon: Pencil,
        ariaLabel: 'Ubah butir soal',
        onClick: () => onEdit(item),
      },
      {
        key: 'delete',
        label: 'Hapus',
        icon: Trash2,
        variant: 'danger',
        disabled: isDeleting,
        ariaLabel: 'Hapus butir soal',
        onClick: () => onDelete(item),
      },
    )
  }

  return <TableRowActions actions={actions} menuLabel="Aksi butir soal" />
}
