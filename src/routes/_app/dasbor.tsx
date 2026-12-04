import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { CheckCircle2, KeyRound, ShieldCheck, UserCheck } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { useAdminRoleCheckMutation } from '@/features/auth/queries/auth-queries'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLE_LABELS } from '@/shared/constants/roles'

// Halaman Dasbor ringkas pada Tahap 2 (tujuan setelah login & setelah ganti kata sandi wajib)
export const Route = createFileRoute('/_app/dasbor')({
  component: DashboardRoute,
})

function DashboardRoute() {
  const { session } = Route.useRouteContext()
  const navigate = useNavigate()
  const toast = useToast()
  const adminCheckMutation = useAdminRoleCheckMutation()
  const [adminCheckMessage, setAdminCheckMessage] = useState<string | null>(null)

  const { user } = session
  const roleLabel = USER_ROLE_LABELS[user.role]

  const handleCheckAdminRole = async () => {
    setAdminCheckMessage(null)
    try {
      const result = await adminCheckMutation.mutateAsync()
      setAdminCheckMessage(result.message)
      toast.success(result.message, 'Terverifikasi di Server')
    } catch (error) {
      const message = getErrorMessage(error, 'Akses ditolak oleh server.')
      setAdminCheckMessage(message)
      toast.error(message, 'Ditolak Server')
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Selamat datang, ${user.name}`}
        description="Anda sudah masuk ke aplikasi Kasiaar dengan sesi aktif dan hak akses sesuai peran."
        actions={
          <HeaderButton
            variant="outline"
            icon={KeyRound}
            onClick={() =>
              void navigate({
                to: '/ganti-kata-sandi',
                search: { redirect: '/dasbor' },
              })
            }
          >
            Ganti Kata Sandi
          </HeaderButton>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Ringkasan akun aktif dari Router Context */}
        <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-base-content">Informasi Sesi Aktif</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary">{roleLabel}</Badge>
              {user.isHomeroomTeacher ? (
                <Badge variant="info" icon={UserCheck}>
                  Wali Kelas
                </Badge>
              ) : null}
            </div>
          </div>

          <dl className="divide-y divide-base-300 text-sm">
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-base-content/70">Nama</dt>
              <dd className="font-medium text-base-content">{user.name}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-base-content/70">
                {user.role === 'siswa' ? 'NISN' : 'Email'}
              </dt>
              <dd className="font-medium text-base-content">
                {user.role === 'siswa' ? (user.nisn ?? '-') : user.email}
              </dd>
            </div>
            {user.nip ? (
              <div className="flex items-center justify-between gap-4 py-2.5">
                <dt className="text-base-content/70">NIP</dt>
                <dd className="font-medium tabular-nums text-base-content">{user.nip}</dd>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-4 py-2.5">
              <dt className="text-base-content/70">Status Kata Sandi</dt>
              <dd>
                <Badge variant="success" icon={CheckCircle2}>
                  Sudah diperbarui
                </Badge>
              </dd>
            </div>
          </dl>
        </section>

        {/* Verifikasi pengecekan hak akses langsung di server Hono */}
        <section className="flex flex-col justify-between gap-4 rounded-box border border-base-300 bg-base-100 p-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-base-content">
                Uji Pengecekan Peran di Server
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-base-content/75">
              Tombol di bawah memanggil endpoint API khusus Admin di server Hono. Akun Admin akan
              menerima konfirmasi berhasil, sedangkan peran lain akan ditolak oleh server (403) dan
              diarahkan ke halaman tanpa akses.
            </p>
            {adminCheckMessage ? (
              <p className="rounded-field border border-base-300 bg-base-200/60 px-3 py-2 text-xs text-base-content">
                {adminCheckMessage}
              </p>
            ) : null}
          </div>

          <div>
            <button
              type="button"
              onClick={() => void handleCheckAdminRole()}
              disabled={adminCheckMutation.isPending}
              className="btn btn-primary btn-sm min-h-10 gap-2"
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>
                {adminCheckMutation.isPending
                  ? 'Memeriksa di server...'
                  : 'Uji Endpoint Khusus Admin'}
              </span>
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
