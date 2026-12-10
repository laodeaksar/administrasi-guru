import { Eye, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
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
    <div className="min-w-[160px] space-y-0.5">
      <SubjectLabel code={subjectCode} name={subjectName} />
      <p className="text-xs text-base-content/65">
        Kelas {className}
        {showTeacherName ? ` · ${teacherName}` : ''}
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
    <div className="max-w-xs whitespace-normal">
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
    <div className="flex flex-nowrap items-center gap-1 whitespace-nowrap tabular-nums">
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
  const actions: TableRowActionItem[] = [
    {
      key: 'detail',
      label: 'Detail',
      icon: Eye,
      singleButtonVariant: 'ghost',
      onClick: () => onViewDetail(item.id),
    },
  ]

  if (isTeacher) {
    actions.push(
      {
        key: 'edit',
        label: 'Ubah',
        icon: Pencil,
        onClick: () => onEdit(item),
      },
      {
        key: 'delete',
        label: 'Hapus',
        icon: Trash2,
        variant: 'danger',
        disabled: isDeleting,
        onClick: () => onDelete(item),
      },
    )
  }

  return (
    <TableRowActions
      menuLabel={`Menu aksi jurnal ${item.subjectName}`}
      busy={isDeleting}
      actions={actions}
    />
  )
}
