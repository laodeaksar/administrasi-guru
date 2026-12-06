import { CheckCircle2, Clock, KeyRound, Pencil, Trash2, UserPlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
        <Button
          variant="outline"
          size="xs"
          icon={UserPlus}
          loading={isBusy}
          loadingLabel="Memproses..."
          onClick={() => onCreateAccount(item)}
          className="border-primary/40 text-primary hover:border-primary hover:bg-primary hover:text-primary-content"
        >
          Buat Akun
        </Button>
      ) : (
        <Button
          variant="outline"
          size="xs"
          icon={KeyRound}
          loading={isBusy}
          loadingLabel="Memproses..."
          onClick={() => onRegeneratePassword(item)}
          className="hover:border-primary hover:bg-primary/10 hover:text-primary"
        >
          Reset Sandi
        </Button>
      )}

      <Button
        variant="ghost"
        size="xs"
        icon={Pencil}
        disabled={isBusy}
        onClick={() => onEdit(item)}
        className="text-base-content/80 hover:text-base-content"
        aria-label={`Ubah siswa ${item.name}`}
      >
        Ubah
      </Button>

      <Button
        variant="ghost-error"
        size="xs"
        icon={Trash2}
        disabled={isBusy}
        onClick={() => onDelete(item)}
        aria-label={`Hapus siswa ${item.name}`}
      >
        Hapus
      </Button>
    </div>
  )
}
