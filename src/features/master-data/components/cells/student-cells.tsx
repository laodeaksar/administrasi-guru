import { CheckCircle2, Clock, KeyRound, Pencil, Trash2, UserPlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { STUDENT_GENDER_LABELS } from '@/shared/constants/academic'
import type { StudentDto } from '@/shared/types/master-data'

export function StudentNisnCell({ nisn }: { nisn: string }) {
  return (
    <span className="font-mono text-xs font-semibold tabular-nums text-base-content sm:text-sm">
      {nisn}
    </span>
  )
}

export function StudentNameCell({ item }: { item: StudentDto }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold text-base-content">{item.name}</p>
      <p className="text-xs text-base-content/65 sm:hidden">
        {STUDENT_GENDER_LABELS[item.gender]} · {item.className ?? 'Belum ada kelas'}
      </p>
    </div>
  )
}

export function StudentGenderCell({ gender }: { gender: StudentDto['gender'] }) {
  return <span className="text-base-content">{STUDENT_GENDER_LABELS[gender]}</span>
}

export function StudentClassCell({ className }: { className: string | null }) {
  return className ? (
    <Badge variant="primary" size="xs">
      {className}
    </Badge>
  ) : (
    <span className="text-xs text-base-content/50">Belum ditempatkan</span>
  )
}

export function StudentStatusCell({ isActive }: { isActive: boolean }) {
  return isActive ? (
    <Badge variant="success" size="xs">
      Aktif
    </Badge>
  ) : (
    <Badge variant="neutral" size="xs">
      Nonaktif
    </Badge>
  )
}

export function StudentAccountStatusCell({ item }: { item: StudentDto }) {
  if (!item.hasAccount) {
    return (
      <Badge variant="neutral" size="xs">
        Belum Ada
      </Badge>
    )
  }
  return item.mustChangePassword ? (
    <Badge variant="warning" size="xs" icon={Clock}>
      Wajib Ganti Sandi
    </Badge>
  ) : (
    <Badge variant="success" size="xs" icon={CheckCircle2}>
      Aktif (NISN)
    </Badge>
  )
}

export interface StudentActionsCellProps {
  item: StudentDto
  isBusy: boolean
  onCreateAccount: (item: StudentDto) => void
  onRegeneratePassword: (item: StudentDto) => void
  onEdit: (item: StudentDto) => void
  onDelete: (item: StudentDto) => void
}

export function StudentActionsCell({
  item,
  isBusy,
  onCreateAccount,
  onRegeneratePassword,
  onEdit,
  onDelete,
}: StudentActionsCellProps) {
  return (
    <div className="inline-flex flex-wrap items-center justify-end gap-1">
      {!item.hasAccount ? (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onCreateAccount(item)}
          className="btn btn-outline btn-xs min-h-8 gap-1 border-primary/40 text-primary hover:border-primary hover:bg-primary hover:text-primary-content whitespace-nowrap"
        >
          <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBusy ? 'Memproses...' : 'Buat Akun'}</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onRegeneratePassword(item)}
          className="btn btn-outline btn-xs min-h-8 gap-1 border-base-300 text-base-content hover:border-primary hover:bg-primary/10 hover:text-primary whitespace-nowrap"
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{isBusy ? 'Memproses...' : 'Reset Sandi'}</span>
        </button>
      )}

      <button
        type="button"
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
        aria-label={`Ubah siswa ${item.name}`}
      >
        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Ubah</span>
      </button>

      <button
        type="button"
        disabled={isBusy}
        onClick={() => onDelete(item)}
        className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
        aria-label={`Hapus siswa ${item.name}`}
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Hapus</span>
      </button>
    </div>
  )
}
