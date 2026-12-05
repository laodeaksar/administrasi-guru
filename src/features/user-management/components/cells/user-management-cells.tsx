import { CheckCircle2, Clock, KeyRound, UserCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { USER_ROLE_LABELS, USER_ROLES } from '@/shared/constants/roles'
import type { ManagedUserDto } from '@/shared/types/user-management'

export function UserNameCell({ user }: { user: ManagedUserDto }) {
  return (
    <div className="min-w-0">
      <p className="font-semibold text-base-content">{user.name}</p>
      <p className="text-xs text-base-content/65 sm:hidden">
        {user.role === USER_ROLES.STUDENT ? `NISN ${user.nisn ?? '-'}` : user.email}
      </p>
    </div>
  )
}

export function UserIdentifierCell({ user }: { user: ManagedUserDto }) {
  return user.role === USER_ROLES.STUDENT ? (
    <span className="tabular-nums text-base-content">NISN {user.nisn ?? '-'}</span>
  ) : (
    <span className="text-base-content">{user.email}</span>
  )
}

export function UserRoleCell({ user }: { user: ManagedUserDto }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant="primary" size="xs">
        {USER_ROLE_LABELS[user.role]}
      </Badge>
      {user.isHomeroomTeacher ? (
        <Badge variant="info" size="xs" icon={UserCheck}>
          Wali Kelas
        </Badge>
      ) : null}
    </div>
  )
}

export function UserPasswordStatusCell({ mustChangePassword }: { mustChangePassword: boolean }) {
  return mustChangePassword ? (
    <Badge variant="warning" size="xs" icon={Clock}>
      Wajib Ganti
    </Badge>
  ) : (
    <Badge variant="success" size="xs" icon={CheckCircle2}>
      Aktif
    </Badge>
  )
}

export interface UserActionsCellProps {
  user: ManagedUserDto
  isSelf: boolean
  isBusy: boolean
  onRegenerate: (user: ManagedUserDto) => void
}

export function UserActionsCell({ user, isSelf, isBusy, onRegenerate }: UserActionsCellProps) {
  return (
    <button
      type="button"
      disabled={isSelf || isBusy}
      title={
        isSelf
          ? 'Gunakan menu Akun untuk mengganti kata sandi Anda sendiri'
          : 'Generate kata sandi baru acak'
      }
      onClick={() => onRegenerate(user)}
      className="btn btn-outline btn-xs min-h-8 gap-1.5 border-base-300 text-base-content hover:border-primary hover:bg-primary/10 hover:text-primary whitespace-nowrap"
    >
      <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{isSelf ? 'Akun Anda' : isBusy ? 'Memproses...' : 'Generate Ulang Sandi'}</span>
    </button>
  )
}
