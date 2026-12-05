import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

export interface HeadmasterTeacherCellProps {
  teacherName: string
  teacherNip: string | null
  assignmentCount: number
}

export function HeadmasterTeacherCell({
  teacherName,
  teacherNip,
  assignmentCount,
}: HeadmasterTeacherCellProps) {
  return (
    <div className="min-w-[170px]">
      <p className="font-medium text-base-content">{teacherName}</p>
      <p className="text-xs text-base-content/60">
        {teacherNip ? `NIP ${teacherNip} · ` : ''}
        {assignmentCount} penugasan
      </p>
    </div>
  )
}

export interface HeadmasterCompletionBadgeCellProps {
  isDone: boolean
  doneLabel: string
  tabular?: boolean
}

export function HeadmasterCompletionBadgeCell({
  isDone,
  doneLabel,
  tabular = false,
}: HeadmasterCompletionBadgeCellProps) {
  if (isDone) {
    return (
      <Badge
        variant="success"
        size="sm"
        icon={CheckCircle2}
        className={tabular ? 'tabular-nums' : undefined}
      >
        {doneLabel}
      </Badge>
    )
  }

  return (
    <Badge variant="warning" size="sm" icon={XCircle}>
      Belum
    </Badge>
  )
}

export interface HeadmasterOverallStatusCellProps {
  assignmentCount: number
  isComplete: boolean
}

export function HeadmasterOverallStatusCell({
  assignmentCount,
  isComplete,
}: HeadmasterOverallStatusCellProps) {
  if (assignmentCount === 0) {
    return (
      <Badge variant="neutral" size="sm">
        Belum Ada Penugasan
      </Badge>
    )
  }

  if (isComplete) {
    return (
      <Badge variant="success" size="sm" icon={CheckCircle2}>
        Lengkap
      </Badge>
    )
  }

  return (
    <Badge variant="error" size="sm" icon={AlertTriangle}>
      Belum Lengkap
    </Badge>
  )
}
