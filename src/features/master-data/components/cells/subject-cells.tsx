import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SubjectCodeBadge } from '@/components/ui/subject-code-badge'
import { TableRowActions } from '@/components/ui/table-row-actions'
import type { SubjectDto } from '@/shared/types/master-data'

export function SubjectCodeCell({ code }: { code: string }) {
  return <SubjectCodeBadge code={code} />
}

export function SubjectNameCell({ name }: { name: string }) {
  return <span className="font-semibold text-base-content">{name}</span>
}

export function SubjectAssignmentCountCell({ count }: { count: number }) {
  return (
    <Badge variant="neutral" size="xs">
      {count} kelas
    </Badge>
  )
}

export interface SubjectActionsCellProps {
  item: SubjectDto
  isBusy: boolean
  onEdit: (item: SubjectDto) => void
  onDelete: (item: SubjectDto) => void
}

export function SubjectActionsCell({ item, isBusy, onEdit, onDelete }: SubjectActionsCellProps) {
  return (
    <TableRowActions
      menuLabel={`Menu aksi mata pelajaran ${item.name}`}
      busy={isBusy}
      actions={[
        {
          key: 'edit',
          label: 'Ubah',
          icon: Pencil,
          disabled: isBusy,
          ariaLabel: `Ubah mata pelajaran ${item.name}`,
          onClick: () => onEdit(item),
        },
        {
          key: 'delete',
          label: 'Hapus',
          icon: Trash2,
          variant: 'danger',
          disabled: isBusy,
          ariaLabel: `Hapus mata pelajaran ${item.name}`,
          onClick: () => onDelete(item),
        },
      ]}
    />
  )
}
