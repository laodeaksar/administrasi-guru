import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { openChangePasswordModal } from '@/features/auth/lib/change-password-modal-store'
import { authRedirectSearchSchema } from '@/shared/schemas/auth'
import { sanitizeRedirectPath } from '@/shared/types/auth'

// Rute kompatibilitas /ganti-kata-sandi: mengarahkan ke halaman tujuan lalu membuka modal Ganti Kata Sandi
export const Route = createFileRoute('/ganti-kata-sandi')({
  validateSearch: authRedirectSearchSchema,
  beforeLoad: ({ context, location }) => {
    if (!context.session) {
      throw redirect({
        to: '/masuk',
        search: { redirect: location.href },
      })
    }

    if (context.session.user.mustChangePassword) {
      throw redirect({ to: '/dasbor', replace: true })
    }

    return { session: context.session }
  },
  component: ChangePasswordRedirectRoute,
})

function ChangePasswordRedirectRoute() {
  const navigate = useNavigate()
  const { redirect: returnTo } = Route.useSearch()

  useEffect(() => {
    const targetPath = sanitizeRedirectPath(returnTo, '/dasbor')
    openChangePasswordModal()
    void navigate({ to: targetPath, replace: true })
  }, [navigate, returnTo])

  return null
}
