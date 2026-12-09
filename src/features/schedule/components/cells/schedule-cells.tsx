import { Clock, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { DAY_OF_WEEK_LABELS } from '@/shared/constants/academic'
import type { TeachingScheduleDto } from '@/shared/types/schedule'

export function ScheduleDayCell({
  dayOfWeek,
  isHolidayThisWeek = false,
}: {
  dayOfWeek: number
  isHolidayThisWeek?: boolean
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <Badge variant="primary" size="xs">
        {DAY_OF_WEEK_LABELS[dayOfWeek] ?? `Hari ${dayOfWeek}`}
      </Badge>
      {isHolidayThisWeek ? (
        <Badge variant="warning" size="xs">
          Libur
        </Badge>
      ) : null}
    </div>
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
      <Button
        variant="ghost"
        size="xs"
        icon={Pencil}
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="text-base-content/80 hover:text-base-content"
        aria-label={`Ubah jadwal ${item.subjectName}`}
      >
        Ubah
      </Button>
      <Button
        variant="ghost-error"
        size="xs"
        icon={Trash2}
        disabled={isBusy}
        onClick={() => onDelete(item)}
        aria-label={`Hapus jadwal ${item.subjectName}`}
      >
        Hapus
      </Button>
    </div>
  )
}
