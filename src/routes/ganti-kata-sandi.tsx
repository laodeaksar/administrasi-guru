import { createFileRoute, redirect } from '@tanstack/react-router'
import { ChangePasswordForm } from '@/features/auth/components/change-password-form'
import { authRedirectSearchSchema } from '@/shared/schemas/auth'

// Halaman Ganti Kata Sandi (/ganti-kata-sandi): wajib login, mendukung mode wajib ganti & sukarela
export const Route = createFileRoute('/ganti-kata-sandi')({
  validateSearch: authRedirectSearchSchema,
  beforeLoad: ({ context, location }) => {
    if (!context.session) {
      throw redirect({
        to: '/masuk',
        search: { redirect: location.href },
      })
    }

    return { session: context.session }
  },
  component: ChangePasswordRoute,
})

function ChangePasswordRoute() {
  const { session } = Route.useRouteContext()
  const { redirect: returnTo } = Route.useSearch()

  return <ChangePasswordForm user={session.user} returnTo={returnTo} />
}
