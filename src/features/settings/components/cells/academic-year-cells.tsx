import { CheckCircle2, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
        <Button
          variant="outline"
          size="xs"
          disabled={isBusy}
          loading={isBusy && isActivating}
          loadingLabel="Mengaktifkan..."
          onClick={() => onActivate(item)}
          className="border-primary/40! text-primary! hover:border-primary! hover:bg-primary! hover:text-primary-content!"
        >
          Aktifkan
        </Button>
      ) : null}

      <Button
        variant="ghost"
        size="xs"
        icon={Pencil}
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="text-base-content/80 hover:text-base-content"
        aria-label={`Ubah ${item.name}`}
      >
        Ubah
      </Button>

      <Button
        variant="ghost-error"
        size="xs"
        icon={Trash2}
        disabled={isBusy}
        onClick={() => onDelete(item)}
        aria-label={`Hapus ${item.name}`}
      >
        Hapus
      </Button>
    </div>
  )
}
