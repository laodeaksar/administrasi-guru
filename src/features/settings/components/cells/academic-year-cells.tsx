import { CheckCircle2, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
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
  const actions: TableRowActionItem[] = []

  if (!item.isActive) {
    actions.push({
      key: 'activate',
      label: 'Aktifkan',
      icon: CheckCircle2,
      variant: 'primary',
      disabled: isBusy,
      loading: isBusy && isActivating,
      loadingLabel: 'Mengaktifkan...',
      onClick: () => onActivate(item),
    })
  }

  actions.push(
    {
      key: 'edit',
      label: 'Ubah',
      icon: Pencil,
      disabled: isBusy,
      ariaLabel: `Ubah ${item.name}`,
      onClick: () => onEdit(item),
    },
    {
      key: 'delete',
      label: 'Hapus',
      icon: Trash2,
      variant: 'danger',
      disabled: isBusy,
      ariaLabel: `Hapus ${item.name}`,
      onClick: () => onDelete(item),
    },
  )

  return (
    <TableRowActions
      menuLabel={`Menu aksi tahun ajaran ${item.name}`}
      busy={isBusy}
      actions={actions}
    />
  )
}
