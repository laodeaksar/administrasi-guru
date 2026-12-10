import { AlertTriangle, Award, Eye, Lock, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
import { formatDate } from '@/lib/format'
import {
  ATTITUDE_CATEGORIES,
  ATTITUDE_CATEGORY_LABELS,
  type AttitudeCategory,
} from '@/shared/constants/attitude'
import type { AttitudeNoteDto } from '@/shared/types/attitude'

export function AttitudeCategoryBadge({ category }: { category: AttitudeCategory }) {
  if (category === ATTITUDE_CATEGORIES.POSITIVE) {
    return (
      <Badge variant="success" size="sm" icon={Award}>
        {ATTITUDE_CATEGORY_LABELS.positif}
      </Badge>
    )
  }

  if (category === ATTITUDE_CATEGORIES.VIOLATION) {
    return (
      <Badge variant="error" size="sm" icon={AlertTriangle}>
        {ATTITUDE_CATEGORY_LABELS.pelanggaran}
      </Badge>
    )
  }

  return (
    <Badge variant="info" size="sm" icon={Lock}>
      {ATTITUDE_CATEGORY_LABELS.konseling}
    </Badge>
  )
}

export function AttitudeDateCell({ date }: { date: string }) {
  return (
    <span className="text-sm font-medium whitespace-nowrap tabular-nums text-base-content">
      {formatDate(date, 'medium')}
    </span>
  )
}

export function AttitudeStudentCell({
  studentName,
  studentNisn,
  className,
}: {
  studentName: string
  studentNisn: string
  className: string | null
}) {
  return (
    <div className="min-w-0">
      <p className="font-medium text-base-content">{studentName}</p>
      <p className="text-xs text-base-content/65 tabular-nums">
        {className ? `Kelas ${className} · ` : ''}NISN {studentNisn}
      </p>
    </div>
  )
}

export function AttitudeDescriptionCell({
  description,
  teacherName,
  showTeacher,
  isHomeroomOnly,
}: {
  description: string
  teacherName: string
  showTeacher: boolean
  isHomeroomOnly: boolean
}) {
  return (
    <div className="max-w-md space-y-1 whitespace-normal">
      <p className="line-clamp-2 text-sm text-base-content/85">{description}</p>
      {showTeacher || isHomeroomOnly ? (
        <p className="text-xs text-base-content/60">
          Dicatat oleh: <span className="font-medium text-base-content/75">{teacherName}</span>
          {isHomeroomOnly ? ' · Kelas Perwalian' : ''}
        </p>
      ) : null}
    </div>
  )
}

export interface AttitudeActionsCellProps {
  item: AttitudeNoteDto
  isDeleting: boolean
  onViewDetail: (item: AttitudeNoteDto) => void
  onEdit: (item: AttitudeNoteDto) => void
  onDelete: (item: AttitudeNoteDto) => void
}

export function AttitudeActionsCell({
  item,
  isDeleting,
  onViewDetail,
  onEdit,
  onDelete,
}: AttitudeActionsCellProps) {
  const actions: TableRowActionItem[] = [
    {
      key: 'detail',
      label: 'Lihat Detail',
      icon: Eye,
      singleButtonVariant: 'ghost',
      ariaLabel: `Lihat detail catatan ${item.studentName}`,
      title: 'Lihat detail',
      onClick: () => onViewDetail(item),
    },
  ]

  if (item.canEdit) {
    actions.push(
      {
        key: 'edit',
        label: 'Ubah',
        icon: Pencil,
        ariaLabel: `Ubah catatan ${item.studentName}`,
        title: 'Ubah catatan',
        onClick: () => onEdit(item),
      },
      {
        key: 'delete',
        label: 'Hapus',
        icon: Trash2,
        variant: 'danger',
        disabled: isDeleting,
        ariaLabel: `Hapus catatan ${item.studentName}`,
        title: 'Hapus catatan',
        onClick: () => onDelete(item),
      },
    )
  }

  return (
    <TableRowActions
      menuLabel={`Menu aksi catatan sikap ${item.studentName}`}
      busy={isDeleting}
      actions={actions}
    />
  )
}
