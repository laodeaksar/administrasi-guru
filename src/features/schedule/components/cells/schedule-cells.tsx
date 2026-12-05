import { Clock, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { DAY_OF_WEEK_LABELS } from '@/shared/constants/academic'
import type { TeachingScheduleDto } from '@/shared/types/schedule'

export function ScheduleDayCell({ dayOfWeek }: { dayOfWeek: number }) {
  return (
    <Badge variant="primary" size="xs">
      {DAY_OF_WEEK_LABELS[dayOfWeek] ?? `Hari ${dayOfWeek}`}
    </Badge>
  )
}

export function ScheduleTimeCell({
  startTime,
  endTime,
}: {
  startTime: string
  endTime: string
}) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-base-content whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 shrink-0 text-base-content/55" aria-hidden="true" />
      <span>
        {startTime} – {endTime}
      </span>
    </span>
  )
}

export function ScheduleClassCell({ className }: { className: string }) {
  return <span className="font-semibold text-base-content">{className}</span>
}

export function ScheduleSubjectCell({
  subjectCode,
  subjectName,
}: {
  subjectCode: string
  subjectName: string
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="neutral" size="xs">
        {subjectCode}
      </Badge>
      <span className="font-medium text-base-content">{subjectName}</span>
    </div>
  )
}

export interface ScheduleActionsCellProps {
  item: TeachingScheduleDto
  isBusy: boolean
  onEdit: (item: TeachingScheduleDto) => void
  onDelete: (item: TeachingScheduleDto) => void
}

export function ScheduleActionsCell({
  item,
  isBusy,
  onEdit,
  onDelete,
}: ScheduleActionsCellProps) {
  return (
    <div className="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
        aria-label={`Ubah jadwal ${item.subjectName}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ubah</span>
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onDelete(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
        aria-label={`Hapus jadwal ${item.subjectName}`}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Hapus</span>
      </button>
    </div>
  )
}
