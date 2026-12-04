import { createFileRoute, Link } from '@tanstack/react-router'
import { Home, LogIn, ShieldAlert } from 'lucide-react'
import { EmptyState } from '@/components/ui/empty-state'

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
              <Link
                to="/dasbor"
                className="btn btn-primary btn-sm min-h-10 gap-1.5 whitespace-nowrap"
              >
                <Home className="h-4 w-4" aria-hidden="true" />
                <span>Kembali ke Dasbor</span>
              </Link>
            ) : (
              <Link
                to="/masuk"
                className="btn btn-primary btn-sm min-h-10 gap-1.5 whitespace-nowrap"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>Ke Halaman Masuk</span>
              </Link>
            )
          }
        />
      </div>
    </div>
  )
}
