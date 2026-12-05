import { CheckCircle2, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/format'
import type { AcademicYearDto } from '@/shared/types/settings'

export function AcademicYearNameCell({ name }: { name: string }) {
  return <span className="font-semibold tabular-nums text-base-content">{name}</span>
}

export function AcademicYearPeriodCell({
  startDate,
  endDate,
}: {
  startDate: string | null
  endDate: string | null
}) {
  if (!startDate && !endDate) {
    return <span className="text-base-content/50">-</span>
  }
  return (
    <span>
      {startDate ? formatDate(startDate, 'medium') : '?'} –{' '}
      {endDate ? formatDate(endDate, 'medium') : '?'}
    </span>
  )
}

export function AcademicYearStatusCell({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <Badge variant="success" icon={CheckCircle2}>
      Aktif
    </Badge>
  ) : (
    <Badge variant="neutral">Tidak Aktif</Badge>
  )
}

export interface AcademicYearActionsCellProps {
  item: AcademicYearDto
  isBusy: boolean
  isActivating: boolean
  onActivate: (item: AcademicYearDto) => void
  onEdit: (item: AcademicYearDto) => void
  onDelete: (item: AcademicYearDto) => void
}

export function AcademicYearActionsCell({
  item,
  isBusy,
  isActivating,
  onActivate,
  onEdit,
  onDelete,
}: AcademicYearActionsCellProps) {
  return (
    <div className="inline-flex items-center justify-end gap-1.5">
      {!item.isActive ? (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onActivate(item)}
          className="btn btn-outline btn-xs min-h-8 border-primary/40 text-primary hover:border-primary hover:bg-primary hover:text-primary-content whitespace-nowrap"
        >
          {isBusy && isActivating ? 'Mengaktifkan...' : 'Aktifkan'}
        </button>
      ) : null}

      <button
        type="button"
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
        aria-label={`Ubah ${item.name}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ubah</span>
      </button>

      <button
        type="button"
        disabled={isBusy}
        onClick={() => onDelete(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
        aria-label={`Hapus ${item.name}`}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Hapus</span>
      </button>
    </div>
  )
}
