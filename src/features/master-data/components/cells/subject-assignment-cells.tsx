import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { TableRowActions } from '@/components/ui/table-row-actions'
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
  return <SubjectLabel code={item.subjectCode} name={item.subjectName} />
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
    <TableRowActions
      menuLabel={`Menu aksi penugasan ${item.subjectName}`}
      busy={isBusy}
      actions={[
        {
          key: 'edit',
          label: 'Ubah',
          icon: Pencil,
          disabled: isBusy,
          ariaLabel: `Ubah penugasan ${item.subjectName}`,
          onClick: () => onEdit(item),
        },
        {
          key: 'delete',
          label: 'Hapus',
          icon: Trash2,
          variant: 'danger',
          disabled: isBusy,
          ariaLabel: `Hapus penugasan ${item.subjectName}`,
          onClick: () => onDelete(item),
        },
      ]}
    />
  )
}
