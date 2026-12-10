import { Pencil, Trash2, UserCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { TableRowActions } from '@/components/ui/table-row-actions'
import type { ClassDto } from '@/shared/types/master-data'

export function ClassNameCell({ item }: { item: ClassDto }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold text-base-content">{item.name}</p>
      <p className="text-xs text-base-content/65 sm:hidden">
        Tingkat {item.gradeLevel} · {item.academicYearName}
      </p>
    </div>
  )
}

export function ClassGradeLevelCell({ gradeLevel }: { gradeLevel: string }) {
  return <span className="font-medium">{gradeLevel}</span>
}

export function ClassAcademicYearCell({ item }: { item: ClassDto }) {
  return (
    <div className="flex flex-nowrap items-center gap-1.5">
      <span className="tabular-nums text-base-content">
        {item.academicYearName} ({item.academicYearSemester === 'ganjil' ? 'Ganjil' : 'Genap'})
      </span>
      {item.academicYearIsActive ? (
        <Badge variant="success" size="xs">
          Aktif
        </Badge>
      ) : null}
    </div>
  )
}

export function ClassHomeroomTeacherCell({ teacherName }: { teacherName: string | null }) {
  return teacherName ? (
    <span className="inline-flex items-center gap-1.5 text-base-content">
      <UserCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span>{teacherName}</span>
    </span>
  ) : (
    <span className="text-base-content/50">Belum ditentukan</span>
  )
}

export function ClassStudentCountCell({ count }: { count: number }) {
  return (
    <Badge variant="neutral" size="xs">
      {count} siswa
    </Badge>
  )
}

export interface ClassActionsCellProps {
  item: ClassDto
  isBusy: boolean
  onEdit: (item: ClassDto) => void
  onDelete: (item: ClassDto) => void
}

export function ClassActionsCell({ item, isBusy, onEdit, onDelete }: ClassActionsCellProps) {
  return (
    <TableRowActions
      menuLabel={`Menu aksi kelas ${item.name}`}
      busy={isBusy}
      actions={[
        {
          key: 'edit',
          label: 'Ubah',
          icon: Pencil,
          disabled: isBusy,
          ariaLabel: `Ubah kelas ${item.name}`,
          onClick: () => onEdit(item),
        },
        {
          key: 'delete',
          label: 'Hapus',
          icon: Trash2,
          variant: 'danger',
          disabled: isBusy,
          ariaLabel: `Hapus kelas ${item.name}`,
          onClick: () => onDelete(item),
        },
      ]}
    />
  )
}
