import { createFileRoute, redirect } from '@tanstack/react-router'
import { LoginForm } from '@/features/auth/components/login-form'
import { authRedirectSearchSchema } from '@/shared/schemas/auth'

// Halaman Masuk (/masuk): satu kolom Email atau NISN + kata sandi
export const Route = createFileRoute('/masuk')({
  validateSearch: authRedirectSearchSchema,
  beforeLoad: ({ context }) => {
    if (context.session?.user.mustChangePassword) {
      throw redirect({ to: '/ganti-kata-sandi' })
    }
    if (context.session) {
      throw redirect({ to: '/dasbor' })
    }
  },
  component: LoginRoute,
})

function LoginRoute() {
  const { redirect: redirectTo } = Route.useSearch()
  return <LoginForm redirectTo={redirectTo} />
}
