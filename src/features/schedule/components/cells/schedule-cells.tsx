import { Clock, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { TableRowActions } from '@/components/ui/table-row-actions'
import { DAY_OF_WEEK_LABELS } from '@/shared/constants/academic'
import type { TeachingScheduleDto } from '@/shared/types/schedule'

export function ScheduleDayCell({
  dayOfWeek,
  isHolidayThisWeek = false,
  isInactiveDay = false,
}: {
  dayOfWeek: number
  isHolidayThisWeek?: boolean
  isInactiveDay?: boolean
}) {
  return (
    <div className="inline-flex flex-nowrap items-center gap-1.5">
      <Badge variant={isInactiveDay ? 'neutral' : 'primary'} size="xs">
        {DAY_OF_WEEK_LABELS[dayOfWeek] ?? `Hari ${dayOfWeek}`}
      </Badge>
      {isInactiveDay ? (
        <Badge variant="warning" size="xs">
          Nonaktif
        </Badge>
      ) : null}
      {!isInactiveDay && isHolidayThisWeek ? (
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
  return <SubjectLabel code={subjectCode} name={subjectName} />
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
    <TableRowActions
      menuLabel={`Menu aksi jadwal ${item.subjectName}`}
      busy={isBusy}
      actions={[
        {
          key: 'edit',
          label: 'Ubah',
          icon: Pencil,
          disabled: isBusy,
          ariaLabel: `Ubah jadwal ${item.subjectName}`,
          onClick: () => onEdit(item),
        },
        {
          key: 'delete',
          label: 'Hapus',
          icon: Trash2,
          variant: 'danger',
          disabled: isBusy,
          ariaLabel: `Hapus jadwal ${item.subjectName}`,
          onClick: () => onDelete(item),
        },
      ]}
    />
  )
}
