import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import { formatDate } from '@/lib/format'
import {
  type AcademicCalendarEventType,
  CALENDAR_EVENT_LABELS,
  CALENDAR_EVENT_TYPES,
} from '@/shared/constants/calendar'
import type { AcademicCalendarEventDto } from '@/shared/types/calendar'

const columnHelper = columnHelperFor<AcademicCalendarEventDto>()

export function getCalendarBadgeVariant(
  type: AcademicCalendarEventType,
): 'error' | 'warning' | 'info' {
  if (type === CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY) return 'error'
  if (type === CALENDAR_EVENT_TYPES.SCHOOL_HOLIDAY) return 'warning'
  return 'info'
}

export interface AdminCalendarColumnOptions {
  busyRowId: string | null
  onEdit: (item: AcademicCalendarEventDto) => void
  onDelete: (item: AcademicCalendarEventDto) => void
}

export function createAdminCalendarColumns({
  busyRowId,
  onEdit,
  onDelete,
}: AdminCalendarColumnOptions): DataTableColumnDef<AcademicCalendarEventDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('startDate', {
      header: 'Tanggal / Rentang',
      meta: { numeric: true },
      cell: ({ row }) => {
        const item = row.original
        const isSingleDay = item.startDate === item.endDate
        return (
          <div className="space-y-0.5 tabular-nums">
            <p className="font-medium text-base-content">
              {isSingleDay
                ? formatDate(item.startDate, 'medium')
                : `${formatDate(item.startDate, 'medium')} – ${formatDate(item.endDate, 'medium')}`}
            </p>
            <p className="text-xs text-base-content/60">
              {item.weekdayCount > 0
                ? `${item.weekdayCount} hari sekolah (Sen–Jum)`
                : 'Akhir pekan (tidak kurangi hari efektif)'}
            </p>
          </div>
        )
      },
    }),
    columnHelper.accessor('type', {
      header: 'Jenis Agenda',
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className="space-y-1">
            <Badge variant={getCalendarBadgeVariant(item.type)} size="sm">
              {CALENDAR_EVENT_LABELS[item.type]}
            </Badge>
            <p className="text-xs text-base-content/60">
              {item.reducesEffectiveDays
                ? 'Mengurangi hari efektif'
                : 'Tidak mengurangi hari efektif'}
            </p>
          </div>
        )
      },
    }),
    columnHelper.accessor('description', {
      header: 'Keterangan',
      cell: (info) => (
        <p className="max-w-md text-sm leading-relaxed text-base-content">{info.getValue()}</p>
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => {
        const item = row.original
        const isBusy = busyRowId === item.id

        return (
          <div className="inline-flex items-center justify-end gap-1.5">
            <Button
              variant="ghost"
              size="xs"
              icon={Pencil}
              disabled={isBusy}
              onClick={() => onEdit(item)}
              className="text-base-content/80 hover:text-base-content"
              aria-label={`Ubah ${item.description}`}
            >
              Ubah
            </Button>
            <Button
              variant="ghost-error"
              size="xs"
              icon={Trash2}
              disabled={isBusy}
              onClick={() => onDelete(item)}
              aria-label={`Hapus ${item.description}`}
            >
              Hapus
            </Button>
          </div>
        )
      },
    }),
  ])
}
