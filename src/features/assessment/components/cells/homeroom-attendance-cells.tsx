import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { SubjectLabel } from '@/components/ui/subject-code-badge'

function getAttendanceBadgeVariant(percentage: number, totalMeetings: number): BadgeVariant {
  if (totalMeetings === 0) return 'neutral'
  if (percentage >= 90) return 'success'
  if (percentage >= 75) return 'warning'
  return 'error'
}

export interface HomeroomAttendanceStudentCellProps {
  studentName: string
  nisn: string
}

export function HomeroomAttendanceStudentCell({
  studentName,
  nisn,
}: HomeroomAttendanceStudentCellProps) {
  return (
    <div className="min-w-[160px]">
      <p className="font-medium text-base-content">{studentName}</p>
      <p className="text-xs text-base-content/60 tabular-nums">NISN {nisn}</p>
    </div>
  )
}

export interface HomeroomAttendanceSubjectCellProps {
  subjectName: string
  subjectCode?: string | null
  teacherName?: string | null
}

export function HomeroomAttendanceSubjectCell({
  subjectName,
  subjectCode,
  teacherName,
}: HomeroomAttendanceSubjectCellProps) {
  return (
    <div className="min-w-[160px] space-y-0.5">
      <SubjectLabel code={subjectCode} name={subjectName} />
      {teacherName ? <p className="text-xs text-base-content/60">{teacherName}</p> : null}
    </div>
  )
}

export type HomeroomAttendanceCountTone = 'success' | 'warning' | 'info' | 'error' | 'default'

const COUNT_TONE_CLASS: Record<HomeroomAttendanceCountTone, string> = {
  success: 'font-medium text-success',
  warning: 'font-medium text-warning',
  info: 'font-medium text-info',
  error: 'font-medium text-error',
  default: 'font-medium text-base-content',
}

export interface HomeroomAttendanceCountCellProps {
  value: number
  tone: HomeroomAttendanceCountTone
}

export function HomeroomAttendanceCountCell({
  value,
  tone,
}: HomeroomAttendanceCountCellProps) {
  return <span className={COUNT_TONE_CLASS[tone]}>{value}</span>
}

export interface HomeroomAttendancePercentageCellProps {
  percentage: number
  totalMeetings: number
}

export function HomeroomAttendancePercentageCell({
  percentage,
  totalMeetings,
}: HomeroomAttendancePercentageCellProps) {
  return (
    <Badge
      variant={getAttendanceBadgeVariant(percentage, totalMeetings)}
      size="sm"
      className="tabular-nums"
    >
      {totalMeetings > 0 ? `${percentage.toFixed(1)}%` : '—'}
    </Badge>
  )
}
