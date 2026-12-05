import { ClipboardList, Eye, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatAssessmentDate, formatScoreValue } from '@/features/assessment/utils/assessment-format'
import { ASSESSMENT_TYPE_LABELS, type AssessmentType } from '@/shared/constants/academic'
import type { AssessmentListItemDto } from '@/shared/types/assessment'

export interface AssessmentDateCellProps {
  date: string
}

export function AssessmentDateCell({ date }: AssessmentDateCellProps) {
  return <span className="whitespace-nowrap tabular-nums">{formatAssessmentDate(date)}</span>
}

export interface AssessmentStudentSubjectCellProps {
  subjectName: string
  teacherName: string
}

export function AssessmentStudentSubjectCell({
  subjectName,
  teacherName,
}: AssessmentStudentSubjectCellProps) {
  return (
    <div className="min-w-[150px]">
      <p className="font-medium text-base-content">{subjectName}</p>
      <p className="text-xs text-base-content/60">{teacherName}</p>
    </div>
  )
}

export interface AssessmentTitleCategoryCellProps {
  title: string
  categoryName: string
  categoryType: AssessmentType
  categoryWeight: number
  showTypeLabel?: boolean
}

export function AssessmentTitleCategoryCell({
  title,
  categoryName,
  categoryType,
  categoryWeight,
  showTypeLabel = false,
}: AssessmentTitleCategoryCellProps) {
  return (
    <div className="min-w-[160px]">
      <p className="font-medium text-base-content">{title}</p>
      <div className={`mt-0.5 flex flex-wrap items-center ${showTypeLabel ? 'gap-1.5' : 'gap-1'}`}>
        <Badge variant={categoryType === 'sumatif' ? 'info' : 'neutral'} size="xs">
          {showTypeLabel
            ? `${categoryName} · ${ASSESSMENT_TYPE_LABELS[categoryType]} (${categoryWeight}%)`
            : `${categoryName} (${categoryWeight}%)`}
        </Badge>
      </div>
    </div>
  )
}

export interface AssessmentScoreValueCellProps {
  score: number | null
  tone?: 'default' | 'muted' | 'emphasis'
}

export function AssessmentScoreValueCell({
  score,
  tone = 'default',
}: AssessmentScoreValueCellProps) {
  const className =
    tone === 'muted'
      ? 'text-base-content/75'
      : tone === 'emphasis'
        ? 'font-medium text-base-content'
        : undefined
  return <span className={className}>{formatScoreValue(score)}</span>
}

export interface AssessmentFinalScoreBadgeCellProps {
  score: number | null
  isPassed: boolean | null
}

export function AssessmentFinalScoreBadgeCell({
  score,
  isPassed,
}: AssessmentFinalScoreBadgeCellProps) {
  if (score === null) {
    return (
      <Badge variant="neutral" size="sm">
        Belum dinilai
      </Badge>
    )
  }

  return (
    <Badge variant={isPassed === false ? 'error' : 'success'} size="sm">
      {formatScoreValue(score)}
    </Badge>
  )
}

export interface AssessmentStudentNotesCellProps {
  notes: string | null
}

export function AssessmentStudentNotesCell({ notes }: AssessmentStudentNotesCellProps) {
  return (
    <span className="text-xs text-base-content/75">
      {notes || <span className="text-base-content/40">—</span>}
    </span>
  )
}

export interface AssessmentClassSubjectCellProps {
  className: string
  subjectName: string
  teacherName: string
  showTeacherName: boolean
}

export function AssessmentClassSubjectCell({
  className,
  subjectName,
  teacherName,
  showTeacherName,
}: AssessmentClassSubjectCellProps) {
  return (
    <div className="min-w-[160px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="primary" size="xs">
          {className}
        </Badge>
        <span className="font-medium text-base-content">{subjectName}</span>
      </div>
      {showTeacherName ? (
        <p className="mt-0.5 text-xs text-base-content/60">{teacherName}</p>
      ) : null}
    </div>
  )
}

export interface AssessmentProgressCellProps {
  scoredCount: number
  totalStudents: number
}

export function AssessmentProgressCell({
  scoredCount,
  totalStudents,
}: AssessmentProgressCellProps) {
  const complete = totalStudents > 0 && scoredCount >= totalStudents
  return (
    <Badge variant={complete ? 'success' : 'warning'} size="xs">
      {scoredCount}/{totalStudents} siswa
    </Badge>
  )
}

export interface AssessmentActionsCellProps {
  item: AssessmentListItemDto
  isTeacher: boolean
  isDeleting: boolean
  onOpenScores: (assessmentId: string) => void
  onEdit: (item: AssessmentListItemDto) => void
  onDelete: (item: AssessmentListItemDto) => void
}

export function AssessmentActionsCell({
  item,
  isTeacher,
  isDeleting,
  onOpenScores,
  onEdit,
  onDelete,
}: AssessmentActionsCellProps) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => onOpenScores(item.id)}
        className={`btn btn-xs min-h-8 gap-1 ${
          isTeacher ? 'btn-primary' : 'btn-ghost text-base-content/80 hover:text-primary'
        }`}
      >
        {isTeacher ? (
          <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{isTeacher ? 'Input Nilai' : 'Lihat Nilai'}</span>
      </button>

      {isTeacher ? (
        <>
          <button
            type="button"
            onClick={() => onEdit(item)}
            className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-primary"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ubah</span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(item)}
            disabled={isDeleting}
            className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Hapus</span>
          </button>
        </>
      ) : null}
    </div>
  )
}
