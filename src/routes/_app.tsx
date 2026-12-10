import { createFileRoute, Outlet, redirect, useNavigate, useRouter } from '@tanstack/react-router'
import { useStore } from '@tanstack/react-store'
import { AppShell } from '@/components/layout/app-shell'
import { useToast } from '@/components/ui/toast'
import { ChangePasswordModal } from '@/features/auth/components/change-password-modal'
import {
  changePasswordModalStore,
  closeChangePasswordModal,
} from '@/features/auth/lib/change-password-modal-store'
import { useLogoutMutation } from '@/features/auth/queries/auth-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { clearNavigationHistory } from '@/lib/navigation-history'

// Kerangka layout halaman terlindungi (_app):
// 1. Belum login -> arahkan ke /masuk
// 2. Status wajib ganti kata sandi aktif -> tahan di /dasbor dengan modal Ganti Kata Sandi terkunci
export const Route = createFileRoute('/_app')({
  beforeLoad: ({ context, location }) => {
    if (!context.session) {
      throw redirect({
        to: '/masuk',
        search: { redirect: location.href },
      })
    }

    if (context.session.user.mustChangePassword && location.pathname !== '/dasbor') {
      throw redirect({ to: '/dasbor', replace: true })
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
  const changePasswordModal = useStore(changePasswordModalStore)

  const executeLogout = async () => {
    try {
      closeChangePasswordModal()
      clearNavigationHistory()
      await logoutMutation.mutateAsync()
      await router.invalidate()
      toast.info('Anda telah keluar dari aplikasi.', 'Keluar')
      await navigate({ to: '/masuk', replace: true })
    } catch {
      toast.error('Gagal keluar dari aplikasi. Silakan coba lagi.', 'Gagal')
    }
  }

  const handleLogout = async () => {
    const accepted = await confirm({
      variant: 'info',
      title: 'Keluar dari Kasiaar?',
      description: 'Anda perlu masuk kembali untuk mengakses halaman administrasi.',
      confirmLabel: 'Ya, Keluar',
      cancelLabel: 'Batal',
    })

    if (!accepted) return
    await executeLogout()
  }

  const isForcedPasswordChange = session.user.mustChangePassword

  return (
    <>
      <AppShell
        user={session.user}
        onLogout={() => void handleLogout()}
        isLoggingOut={logoutMutation.isPending}
      >
        {isForcedPasswordChange ? (
          <div className="flex min-h-[60vh] items-center justify-center">
            <p className="text-sm text-base-content/60">
              Selesaikan penggantian kata sandi terlebih dahulu untuk membuka dasbor.
            </p>
          </div>
        ) : (
          <Outlet />
        )}
      </AppShell>

      <ChangePasswordModal
        user={session.user}
        open={changePasswordModal.open}
        openKey={changePasswordModal.openCount}
        onClose={closeChangePasswordModal}
        onLogout={() => void executeLogout()}
        isLoggingOut={logoutMutation.isPending}
      />
    </>
  )
}
