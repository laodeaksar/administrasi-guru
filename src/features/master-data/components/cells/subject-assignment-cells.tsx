import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { SubjectAssignmentDto } from '@/shared/types/master-data'

export function AssignmentClassCell({ item }: { item: SubjectAssignmentDto }) {
  return (
    <div className="min-w-0">
      <span className="font-semibold text-base-content">{item.className}</span>
      <p className="text-xs text-base-content/65 sm:hidden">
        {item.subjectName} · {item.teacherName}
      </p>
    </div>
  )
}

export function AssignmentSubjectCell({ item }: { item: SubjectAssignmentDto }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="primary" size="xs">
        {item.subjectCode}
      </Badge>
      <span className="font-medium text-base-content">{item.subjectName}</span>
    </div>
  )
}

export function AssignmentTeacherCell({ item }: { item: SubjectAssignmentDto }) {
  return (
    <div className="min-w-0">
      <p className="font-medium text-base-content">{item.teacherName}</p>
      {item.teacherNip ? (
        <p className="text-xs tabular-nums text-base-content/65">NIP {item.teacherNip}</p>
      ) : null}
    </div>
  )
}

export function AssignmentScheduleCountCell({ count }: { count: number }) {
  return (
    <Badge variant={count > 0 ? 'success' : 'neutral'} size="xs">
      {count} sesi/minggu
    </Badge>
  )
}

export interface AssignmentActionsCellProps {
  item: SubjectAssignmentDto
  isBusy: boolean
  onEdit: (item: SubjectAssignmentDto) => void
  onDelete: (item: SubjectAssignmentDto) => void
}

export function AssignmentActionsCell({
  item,
  isBusy,
  onEdit,
  onDelete,
}: AssignmentActionsCellProps) {
  return (
    <div className="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
        aria-label={`Ubah penugasan ${item.subjectName}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ubah</span>
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onDelete(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
        aria-label={`Hapus penugasan ${item.subjectName}`}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Hapus</span>
      </button>
    </div>
  )
}
