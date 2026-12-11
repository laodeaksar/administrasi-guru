import { Eye, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
import type { QuestionBlueprintListItemDto } from '@/shared/types/question-bank'

export interface QuestionBlueprintTitleCellProps {
  title: string
  assessmentLabel: string | null
  className: string
  subjectCode: string
  subjectName: string
  teacherName: string
  showTeacherName: boolean
}

export function QuestionBlueprintTitleCell({
  title,
  assessmentLabel,
  className,
  subjectCode,
  subjectName,
  teacherName,
  showTeacherName,
}: QuestionBlueprintTitleCellProps) {
  return (
    <div className="min-w-[200px] max-w-md space-y-1">
      <p className="font-semibold text-base-content">{title}</p>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/65">
        {assessmentLabel ? (
          <Badge variant="neutral" size="xs">
            {assessmentLabel}
          </Badge>
        ) : null}
        <span>Kelas {className}</span>
        <span aria-hidden="true">·</span>
        <SubjectLabel
          code={subjectCode}
          name={subjectName}
          nameClassName="font-medium text-base-content/80"
        />
        {showTeacherName ? <span>· {teacherName}</span> : null}
      </div>
    </div>
  )
}

export interface QuestionBlueprintCountsCellProps {
  questionCount: number
  objectiveCount: number
  totalScoreWeight: number
}

export function QuestionBlueprintCountsCell({
  questionCount,
  objectiveCount,
  totalScoreWeight,
}: QuestionBlueprintCountsCellProps) {
  return (
    <div className="flex flex-col items-center gap-0.5 text-xs tabular-nums">
      <span className="font-semibold text-base-content">{questionCount} soal</span>
      <span className="text-base-content/65">
        {objectiveCount} TP · Bobot {totalScoreWeight}
      </span>
    </div>
  )
}

export interface QuestionBlueprintDifficultyCellProps {
  easyCount: number
  mediumCount: number
  hardCount: number
}

export function QuestionBlueprintDifficultyCell({
  easyCount,
  mediumCount,
  hardCount,
}: QuestionBlueprintDifficultyCellProps) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Badge variant="success" size="xs" className="tabular-nums">
        M: {easyCount}
      </Badge>
      <Badge variant="warning" size="xs" className="tabular-nums">
        S: {mediumCount}
      </Badge>
      <Badge variant="error" size="xs" className="tabular-nums">
        Su: {hardCount}
      </Badge>
    </div>
  )
}

export interface QuestionBlueprintActionsCellProps {
  item: QuestionBlueprintListItemDto
  canManage: boolean
  isDeleting: boolean
  onView: (blueprintId: string) => void
  onEdit: (blueprintId: string) => void
  onDelete: (item: QuestionBlueprintListItemDto) => void
}

export function QuestionBlueprintActionsCell({
  item,
  canManage,
  isDeleting,
  onView,
  onEdit,
  onDelete,
}: QuestionBlueprintActionsCellProps) {
  const actions: TableRowActionItem[] = [
    {
      key: 'detail',
      label: 'Lihat & Ekspor',
      icon: Eye,
      singleButtonVariant: 'outline',
      onClick: () => onView(item.id),
    },
  ]

  if (canManage) {
    actions.push(
      {
        key: 'edit',
        label: 'Ubah',
        icon: Pencil,
        ariaLabel: 'Ubah kisi-kisi',
        onClick: () => onEdit(item.id),
      },
      {
        key: 'delete',
        label: 'Hapus',
        icon: Trash2,
        variant: 'danger',
        disabled: isDeleting,
        ariaLabel: 'Hapus kisi-kisi',
        onClick: () => onDelete(item),
      },
    )
  }

  return <TableRowActions actions={actions} menuLabel={`Aksi kisi-kisi ${item.title}`} />
}
