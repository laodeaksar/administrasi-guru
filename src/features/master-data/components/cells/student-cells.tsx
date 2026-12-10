import { CheckCircle2, Clock, KeyRound, Pencil, Trash2, UserPlus } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { TableRowActions } from '@/components/ui/table-row-actions'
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
    <TableRowActions
      menuLabel={`Menu aksi siswa ${item.name}`}
      busy={isBusy}
      actions={[
        !item.hasAccount
          ? {
              key: 'create-account',
              label: 'Buat Akun',
              icon: UserPlus,
              variant: 'primary',
              disabled: isBusy,
              loading: isBusy,
              loadingLabel: 'Memproses...',
              onClick: () => onCreateAccount(item),
            }
          : {
              key: 'reset-password',
              label: 'Reset Sandi',
              icon: KeyRound,
              disabled: isBusy,
              loading: isBusy,
              loadingLabel: 'Memproses...',
              onClick: () => onRegeneratePassword(item),
            },
        {
          key: 'edit',
          label: 'Ubah',
          icon: Pencil,
          disabled: isBusy,
          ariaLabel: `Ubah siswa ${item.name}`,
          onClick: () => onEdit(item),
        },
        {
          key: 'delete',
          label: 'Hapus',
          icon: Trash2,
          variant: 'danger',
          disabled: isBusy,
          ariaLabel: `Hapus siswa ${item.name}`,
          onClick: () => onDelete(item),
        },
      ]}
    />
  )
}
