import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SubjectCodeBadge } from '@/components/ui/subject-code-badge'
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
    <div className="inline-flex items-center justify-end gap-1">
      <Button
        variant="ghost"
        size="xs"
        icon={Pencil}
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="text-base-content/80 hover:text-base-content"
        aria-label={`Ubah mata pelajaran ${item.name}`}
      >
        Ubah
      </Button>
      <Button
        variant="ghost-error"
        size="xs"
        icon={Trash2}
        disabled={isBusy}
        onClick={() => onDelete(item)}
        aria-label={`Hapus mata pelajaran ${item.name}`}
      >
        Hapus
      </Button>
    </div>
  )
}
