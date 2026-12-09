import { redirect } from '@tanstack/react-router'
import type { UserRole } from '@/shared/constants/roles'
import type { AuthSession } from '@/shared/types/auth'

// Penjaga peran untuk rute di bawah _app: mengarahkan ke /tanpa-akses bila peran tidak berhak
export function assertRouteRoles(
  session: AuthSession | null,
  allowedRoles: ReadonlyArray<UserRole>,
): void {
  if (!session) {
    throw redirect({ to: '/masuk' })
  }

  if (session.user.mustChangePassword) {
    throw redirect({ to: '/dasbor', replace: true })
  }

  if (!allowedRoles.includes(session.user.role)) {
    throw redirect({ to: '/tanpa-akses' })
  }
}
