import { useNavigate } from '@tanstack/react-router'
import { CheckCircle2, KeyRound, ShieldCheck, UserCheck } from 'lucide-react'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { Badge } from '@/components/ui/badge'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { USER_ROLE_LABELS, USER_ROLES } from '@/shared/constants/roles'
import type { AuthUser } from '@/shared/types/auth'

export interface AccountSettingsViewProps {
  user: AuthUser
}

// Halaman pengaturan akun untuk semua peran: profil baca-saja, tautan ganti kata sandi, dan pengalih tema
export function AccountSettingsView({ user }: AccountSettingsViewProps) {
  const navigate = useNavigate()
  const roleLabel = USER_ROLE_LABELS[user.role]
  const isStudent = user.role === USER_ROLES.STUDENT

  return (
    <div className="space-y-6">
      <PageHeader
        title="Akun & Tampilan"
        description="Informasi akun Anda hanya dapat dibaca. Hubungi Admin sekolah jika ada data yang perlu diperbaiki."
        onBack={() => void navigate({ to: '/pengaturan' })}
        actions={
          <HeaderButton
            variant="primary"
            icon={KeyRound}
            onClick={() =>
              void navigate({
                to: '/ganti-kata-sandi',
                search: { redirect: '/pengaturan/akun' },
              })
            }
          >
            Ganti Kata Sandi
          </HeaderButton>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Ringkasan profil akun (baca-saja) */}
        <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-base-content">Profil Akun</h2>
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
            <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
              <dt className="text-base-content/70">Nama Lengkap</dt>
              <dd className="font-medium text-base-content">{user.name}</dd>
            </div>

            <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
              <dt className="text-base-content/70">{isStudent ? 'NISN' : 'Email'}</dt>
              <dd className="font-medium tabular-nums text-base-content">
                {isStudent ? (user.nisn ?? '-') : user.email}
              </dd>
            </div>

            {!isStudent ? (
              <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
                <dt className="text-base-content/70">NIP</dt>
                <dd className="font-medium tabular-nums text-base-content">
                  {user.nip ?? 'Belum diisi'}
                </dd>
              </div>
            ) : null}

            <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
              <dt className="text-base-content/70">Peran Akun</dt>
              <dd className="font-medium text-base-content">
                {roleLabel}
                {user.isHomeroomTeacher ? ' · Wali Kelas' : ''}
              </dd>
            </div>

            <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
              <dt className="text-base-content/70">Status Kata Sandi</dt>
              <dd>
                <Badge variant="success" icon={CheckCircle2}>
                  Aktif
                </Badge>
              </dd>
            </div>
          </dl>
        </section>

        {/* Tampilan dan keamanan akun */}
        <div className="space-y-5">
          <section className="space-y-3 rounded-box border border-base-300 bg-base-100 p-5 sm:p-6">
            <h2 className="text-base font-semibold text-base-content">Tema Tampilan</h2>
            <p className="text-sm leading-relaxed text-base-content/70">
              Ubah tampilan antara mode terang dan mode gelap sesuai kenyamanan Anda.
            </p>
            <div className="pt-1">
              <ThemeToggle
                showLabel
                className="w-full justify-start border border-base-300 bg-base-200/40"
              />
            </div>
          </section>

          <section className="space-y-3 rounded-box border border-base-300 bg-base-100 p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-base-content">Keamanan Kata Sandi</h2>
            </div>
            <p className="text-sm leading-relaxed text-base-content/70">
              Ganti kata sandi secara berkala untuk menjaga keamanan akun Anda.
            </p>
            <button
              type="button"
              onClick={() =>
                void navigate({
                  to: '/ganti-kata-sandi',
                  search: { redirect: '/pengaturan/akun' },
                })
              }
              className="btn btn-outline btn-sm min-h-10 w-full justify-start gap-2 border-base-300 text-base-content hover:bg-base-200"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Buka Halaman Ganti Kata Sandi</span>
            </button>
          </section>
        </div>
      </div>
    </div>
  )
}
