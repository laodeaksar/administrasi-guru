import { createFileRoute, Outlet, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { AppShell } from '@/components/layout/app-shell'
import { useToast } from '@/components/ui/toast'
import { useLogoutMutation } from '@/features/auth/queries/auth-queries'
import { useConfirm } from '@/hooks/use-confirm'

// Kerangka layout halaman terlindungi (_app):
// 1. Belum login -> arahkan ke /masuk
// 2. Status wajib ganti kata sandi aktif -> arahkan paksa ke /ganti-kata-sandi
export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context, location }) => {
    if (!context.session) {
      throw redirect({
        to: '/masuk',
        search: { redirect: location.href },
      })
    }

    if (context.session.user.mustChangePassword) {
      throw redirect({ to: '/ganti-kata-sandi' })
    }

    return { session: context.session }
  },
  component: AppLayoutRoute,
})

function AppLayoutRoute() {
  const { session } = Route.useRouteContext()
  const router = useRouter()
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const logoutMutation = useLogoutMutation()

  const handleLogout = async () => {
    const accepted = await confirm({
      variant: 'info',
      title: 'Keluar dari Kasiaar?',
      description: 'Anda perlu masuk kembali untuk mengakses halaman administrasi.',
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
    })

    if (!accepted) return

    try {
      await logoutMutation.mutateAsync()
      await router.invalidate()
      toast.info('Anda telah keluar dari aplikasi.', 'Keluar')
      await navigate({ to: '/masuk', replace: true })
    } catch {
      toast.error('Gagal keluar dari aplikasi. Silakan coba lagi.', 'Gagal')
    }
  }

  return (
    <AppShell
      user={session.user}
      onLogout={() => void handleLogout()}
      isLoggingOut={logoutMutation.isPending}
      adminResetFlagActive={session.adminResetFlagActive}
    >
      <Outlet />
    </AppShell>
  )
}
