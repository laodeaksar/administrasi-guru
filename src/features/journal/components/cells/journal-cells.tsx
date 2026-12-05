import { Eye, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatShortIndonesianDate } from '@/features/journal/utils/date-format'
import type { TeachingJournalListItemDto } from '@/shared/types/journal'

export interface JournalDateCellProps {
  date: string
  meetingNumber: number
}

export function JournalDateCell({ date, meetingNumber }: JournalDateCellProps) {
  return (
    <div className="whitespace-nowrap">
      <p className="font-medium text-base-content tabular-nums">
        {formatShortIndonesianDate(date)}
      </p>
      <p className="text-xs text-base-content/60">Pertemuan ke-{meetingNumber}</p>
    </div>
  )
}

export interface JournalClassSubjectCellProps {
  className: string
  subjectName: string
  subjectCode: string
  teacherName: string
  showTeacherName: boolean
}

export function JournalClassSubjectCell({
  className,
  subjectName,
  subjectCode,
  teacherName,
  showTeacherName,
}: JournalClassSubjectCellProps) {
  return (
    <div className="min-w-[160px]">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="primary" size="xs">
          {className}
        </Badge>
        <span className="font-medium text-base-content">{subjectName}</span>
      </div>
      <p className="mt-0.5 text-xs text-base-content/60">
        {showTeacherName ? `${teacherName} · ` : ''}
        Kode {subjectCode}
      </p>
    </div>
  )
}

export interface JournalTopicCellProps {
  topic: string
  incidentNotes: string | null
}

export function JournalTopicCell({ topic, incidentNotes }: JournalTopicCellProps) {
  return (
    <div className="max-w-xs">
      <p className="line-clamp-2 text-sm text-base-content">{topic}</p>
      {incidentNotes ? (
        <p className="mt-0.5 line-clamp-1 text-xs text-warning">Catatan: {incidentNotes}</p>
      ) : null}
    </div>
  )
}

export interface JournalAttendanceSummaryCellProps {
  summary: TeachingJournalListItemDto['attendanceSummary']
}

export function JournalAttendanceSummaryCell({ summary }: JournalAttendanceSummaryCellProps) {
  return (
    <div className="flex flex-wrap items-center gap-1 whitespace-nowrap tabular-nums">
      <Badge variant="success" size="xs" title="Hadir">
        H:{summary.present}
      </Badge>
      <Badge variant="warning" size="xs" title="Sakit">
        S:{summary.sick}
      </Badge>
      <Badge variant="info" size="xs" title="Izin">
        I:{summary.excused}
      </Badge>
      <Badge variant="error" size="xs" title="Alpa">
        A:{summary.absent}
      </Badge>
    </div>
  )
}

export interface JournalActionsCellProps {
  item: TeachingJournalListItemDto
  isTeacher: boolean
  isDeleting: boolean
  onViewDetail: (id: string) => void
  onEdit: (item: TeachingJournalListItemDto) => void
  onDelete: (item: TeachingJournalListItemDto) => void
}

export function JournalActionsCell({
  item,
  isTeacher,
  isDeleting,
  onViewDetail,
  onEdit,
  onDelete,
}: JournalActionsCellProps) {
  return (
    <div className="flex items-center justify-end gap-1">
      <button
        type="button"
        onClick={() => onViewDetail(item.id)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-primary"
      >
        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Detail</span>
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
