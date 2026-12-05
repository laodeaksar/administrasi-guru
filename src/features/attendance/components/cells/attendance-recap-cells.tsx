import { Badge, type BadgeVariant } from '@/components/ui/badge'

function getAttendanceBadgeVariant(percentage: number, totalMeetings: number): BadgeVariant {
  if (totalMeetings === 0) return 'neutral'
  if (percentage >= 90) return 'success'
  if (percentage >= 75) return 'warning'
  return 'error'
}

export interface AttendanceStudentSubjectCellProps {
  subjectName: string
  subjectCode?: string | null
  teacherName?: string | null
}

export function AttendanceStudentSubjectCell({
  subjectName,
  subjectCode,
  teacherName,
}: AttendanceStudentSubjectCellProps) {
  return (
    <div className="min-w-[160px]">
      <p className="font-medium text-base-content">{subjectName}</p>
      <p className="text-xs text-base-content/60">
        {subjectCode ? `${subjectCode} · ` : ''}
        {teacherName ?? 'Guru pengampu'}
      </p>
    </div>
  )
}

export interface AttendanceStudentCellProps {
  studentName: string
  nisn: string
}

export function AttendanceStudentCell({ studentName, nisn }: AttendanceStudentCellProps) {
  return (
    <div className="min-w-[160px]">
      <p className="font-medium text-base-content">{studentName}</p>
      <p className="text-xs text-base-content/60 tabular-nums">NISN {nisn}</p>
    </div>
  )
}

export interface AttendanceClassSubjectCellProps {
  className: string
  subjectName: string
  teacherName?: string | null
}

export function AttendanceClassSubjectCell({
  className,
  subjectName,
  teacherName,
}: AttendanceClassSubjectCellProps) {
  return (
    <div className="min-w-[160px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="primary" size="xs">
          {className}
        </Badge>
        <span className="font-medium text-base-content">{subjectName}</span>
      </div>
      {teacherName ? <p className="mt-0.5 text-xs text-base-content/60">{teacherName}</p> : null}
    </div>
  )
}

export type AttendanceCountTone = 'success' | 'warning' | 'info' | 'error' | 'default'

const COUNT_TONE_CLASS: Record<AttendanceCountTone, string> = {
  success: 'font-medium text-success',
  warning: 'font-medium text-warning',
  info: 'font-medium text-info',
  error: 'font-medium text-error',
  default: 'font-medium text-base-content',
}

export interface AttendanceCountCellProps {
  value: number
  tone: AttendanceCountTone
}

export function AttendanceCountCell({ value, tone }: AttendanceCountCellProps) {
  return <span className={COUNT_TONE_CLASS[tone]}>{value}</span>
}

export interface AttendancePercentageCellProps {
  percentage: number
  totalMeetings: number
}

export function AttendancePercentageCell({
  percentage,
  totalMeetings,
}: AttendancePercentageCellProps) {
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
