import { Pencil, Trash2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { SubjectDto } from '@/shared/types/master-data'

export function SubjectCodeCell({ code }: { code: string }) {
  return (
    <Badge variant="primary" size="xs">
      {code}
    </Badge>
  )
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
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
        aria-label={`Ubah mata pelajaran ${item.name}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ubah</span>
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onDelete(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
        aria-label={`Hapus mata pelajaran ${item.name}`}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Hapus</span>
      </button>
    </div>
  )
}
