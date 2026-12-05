import { Pencil, Trash2, UserCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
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
    <div className="flex flex-wrap items-center gap-1.5">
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
    <div className="inline-flex items-center justify-end gap-1">
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
        aria-label={`Ubah kelas ${item.name}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ubah</span>
      </button>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => onDelete(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
        aria-label={`Hapus kelas ${item.name}`}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Hapus</span>
      </button>
    </div>
  )
}
