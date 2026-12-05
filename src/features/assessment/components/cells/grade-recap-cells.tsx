import { Badge } from '@/components/ui/badge'
import { formatScoreValue } from '@/features/assessment/utils/assessment-format'
import type { GradeRecapRowDto } from '@/shared/types/assessment'

export interface GradeRecapStudentCellProps {
  studentName: string
  nisn: string
}

export function GradeRecapStudentCell({ studentName, nisn }: GradeRecapStudentCellProps) {
  return (
    <div className="min-w-[160px]">
      <p className="font-medium text-base-content">{studentName}</p>
      <p className="text-xs text-base-content/60 tabular-nums">NISN {nisn}</p>
    </div>
  )
}

export interface GradeRecapSubjectCellProps {
  subjectName: string
  subjectCode: string
  teacherName: string
}

export function GradeRecapSubjectCell({
  subjectName,
  subjectCode,
  teacherName,
}: GradeRecapSubjectCellProps) {
  return (
    <div className="min-w-[160px]">
      <p className="font-medium text-base-content">{subjectName}</p>
      <p className="text-xs text-base-content/60">
        {subjectCode} · {teacherName}
      </p>
    </div>
  )
}

export interface GradeRecapClassSubjectCellProps {
  className: string
  subjectName: string
  teacherName: string
}

export function GradeRecapClassSubjectCell({
  className,
  subjectName,
  teacherName,
}: GradeRecapClassSubjectCellProps) {
  return (
    <div className="min-w-[160px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="primary" size="xs">
          {className}
        </Badge>
        <span className="font-medium text-base-content">{subjectName}</span>
      </div>
      <p className="mt-0.5 text-xs text-base-content/60">{teacherName}</p>
    </div>
  )
}

export interface GradeRecapComponentsCellProps {
  categoryScores: GradeRecapRowDto['categoryScores']
}

export function GradeRecapComponentsCell({ categoryScores }: GradeRecapComponentsCellProps) {
  if (categoryScores.length === 0) {
    return <span className="text-xs text-base-content/50">Kategori belum diatur</span>
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {categoryScores.map((cat) => (
        <Badge
          key={cat.categoryId}
          variant={cat.averageScore !== null ? 'neutral' : 'warning'}
          size="xs"
          className="tabular-nums"
        >
          {cat.categoryName} ({cat.weight}%): {formatScoreValue(cat.averageScore)}
        </Badge>
      ))}
    </div>
  )
}

export interface GradeRecapFinalScoreCellProps {
  finalScore: number | null
  isPassed: boolean | null
}

export function GradeRecapFinalScoreCell({
  finalScore,
  isPassed,
}: GradeRecapFinalScoreCellProps) {
  if (finalScore === null) {
    return (
      <Badge variant="neutral" size="sm">
        Belum ada nilai
      </Badge>
    )
  }

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Badge variant={isPassed === false ? 'error' : 'success'} size="sm">
        {formatScoreValue(finalScore)}
      </Badge>
      {isPassed !== null ? (
        <span className={`text-xs font-medium ${isPassed ? 'text-success' : 'text-error'}`}>
          {isPassed ? 'Tuntas' : 'Belum Tuntas'}
        </span>
      ) : null}
    </div>
  )
}
