import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import { TableRowActions } from '@/components/ui/table-row-actions'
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
      meta: { wrap: true },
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
          <TableRowActions
            menuLabel={`Menu aksi agenda ${item.description}`}
            busy={isBusy}
            actions={[
              {
                key: 'edit',
                label: 'Ubah',
                icon: Pencil,
                disabled: isBusy,
                ariaLabel: `Ubah ${item.description}`,
                onClick: () => onEdit(item),
              },
              {
                key: 'delete',
                label: 'Hapus',
                icon: Trash2,
                variant: 'danger',
                disabled: isBusy,
                ariaLabel: `Hapus ${item.description}`,
                onClick: () => onDelete(item),
              },
            ]}
          />
        )
      },
    }),
  ])
}
