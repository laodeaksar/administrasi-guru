import { AlertTriangle, Award, Eye, Lock, Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
    <div className="max-w-md space-y-1">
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
  return (
    <div className="flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="xs"
        shape="square"
        icon={Eye}
        onClick={() => onViewDetail(item)}
        aria-label={`Lihat detail catatan ${item.studentName}`}
        title="Lihat detail"
      />
      {item.canEdit ? (
        <>
          <Button
            variant="ghost"
            size="xs"
            shape="square"
            icon={Pencil}
            onClick={() => onEdit(item)}
            aria-label={`Ubah catatan ${item.studentName}`}
            title="Ubah catatan"
          />
          <Button
            variant="ghost"
            size="xs"
            shape="square"
            icon={Trash2}
            disabled={isDeleting}
            onClick={() => onDelete(item)}
            aria-label={`Hapus catatan ${item.studentName}`}
            title="Hapus catatan"
            className="text-error hover:bg-error/10 hover:text-error"
          />
        </>
      ) : null}
    </div>
  )
}
