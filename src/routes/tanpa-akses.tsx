import { createFileRoute } from '@tanstack/react-router'
import { Home, LogIn, ShieldAlert } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'
import { LinkButton } from '@/components/ui/link-button'

// Halaman standar ketika pengguna membuka halaman atau aksi yang bukan hak aksesnya (403)
export const Route = createFileRoute('/tanpa-akses')({
  component: ForbiddenRoute,
})

function ForbiddenRoute() {
  const { session } = Route.useRouteContext()

  return (
    <div className="flex min-h-svh items-center justify-center bg-base-200 p-4">
      <div className="w-full max-w-md">
        <EmptyState
          icon={ShieldAlert}
          title="Anda Tidak Memiliki Akses"
          description="Peran akun Anda tidak berhak membuka halaman atau melakukan tindakan ini."
          action={
            session ? (
              <LinkButton to="/dasbor" variant="primary" size="sm" icon={Home}>
                Kembali ke Dasbor
              </LinkButton>
            ) : (
              <LinkButton to="/masuk" variant="primary" size="sm" icon={LogIn}>
                Ke Halaman Masuk
              </LinkButton>
            )
          }
        />
      </div>
    </div>
  )
}
