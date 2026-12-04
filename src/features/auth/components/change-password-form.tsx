import { useForm } from '@tanstack/react-form'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { AlertTriangle, ArrowLeft, BookOpen, KeyRound, LogOut, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import {
  PasswordRequirementsPopover,
  PasswordStrengthIndicator,
  SubmitButton,
  TextField,
} from '@/components/form'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { useToast } from '@/components/ui/toast'
import {
  useChangePasswordMutation,
  useLogoutMutation,
} from '@/features/auth/queries/auth-queries'
import { getErrorMessage } from '@/lib/api-error'
import { changePasswordSchema } from '@/shared/schemas/auth'
import { type AuthUser, sanitizeRedirectPath } from '@/shared/types/auth'

export interface ChangePasswordFormProps {
  user: AuthUser
  returnTo?: string
}

// Form ganti kata sandi: mendukung mode wajib ganti (login pertama / setelah reset Admin) dan sukarela
export function ChangePasswordForm({ user, returnTo }: ChangePasswordFormProps) {
  const router = useRouter()
  const navigate = useNavigate()
  const toast = useToast()
  const changePasswordMutation = useChangePasswordMutation()
  const logoutMutation = useLogoutMutation()
  const [newPasswordFocused, setNewPasswordFocused] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const isForced = user.mustChangePassword

  const form = useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
    validators: {
      onSubmit: changePasswordSchema,
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      try {
        const result = await changePasswordMutation.mutateAsync(value)
        await router.invalidate()
        toast.success('Kata sandi Anda berhasil diperbarui.', 'Berhasil')

        // Ganti kata sandi wajib selalu masuk ke Dashboard; ganti sukarela kembali ke halaman sebelumnya
        if (result.wasForced) {
          await navigate({ to: '/dasbor', replace: true })
          return
        }

        const targetPath = sanitizeRedirectPath(returnTo, '/dasbor')
        await navigate({ to: targetPath, replace: true })
      } catch (error) {
        const message = getErrorMessage(error, 'Gagal mengganti kata sandi. Periksa kembali isian Anda.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync()
      await router.invalidate()
      toast.info('Anda telah keluar dari aplikasi.', 'Keluar')
      await navigate({ to: '/masuk', replace: true })
    } catch {
      toast.error('Gagal keluar dari sesi.', 'Gagal')
    }
  }

  const handleBack = () => {
    const targetPath = sanitizeRedirectPath(returnTo, '/dasbor')
    void navigate({ to: targetPath })
  }

  return (
    <div className="flex min-h-svh flex-col bg-base-200 text-base-content">
      {/* Bilah atas ringkas */}
      <header className="flex items-center justify-between gap-3 border-b border-base-300 bg-base-100 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-field bg-primary text-primary-content">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-base-content">Kasiaar</span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={logoutMutation.isPending}
            className="btn btn-outline btn-sm min-h-9 gap-1.5 border-base-300 text-base-content whitespace-nowrap"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6">
        <div className="w-full max-w-md space-y-4">
          {!isForced ? (
            <button
              type="button"
              onClick={handleBack}
              className="btn btn-ghost btn-sm gap-1.5 px-1 text-base-content/75 hover:text-base-content"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Kembali ke halaman sebelumnya</span>
            </button>
          ) : null}

          <div className="rounded-box border border-base-300 bg-base-100 p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-box bg-primary/10 text-primary">
                <KeyRound className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <h1 className="text-lg font-bold tracking-tight text-base-content sm:text-xl">
                  Ganti Kata Sandi
                </h1>
                <p className="text-xs text-base-content/70 sm:text-sm">
                  Akun: <strong className="font-medium text-base-content">{user.name}</strong>
                </p>
              </div>
            </div>

            {isForced ? (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-field border border-warning/35 bg-warning/10 px-3.5 py-3 text-xs leading-relaxed text-base-content sm:text-sm"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <span>
                  Anda wajib mengganti kata sandi awal sebelum dapat membuka halaman lain. Setelah
                  berhasil, Anda akan langsung masuk ke Dashboard.
                </span>
              </div>
            ) : null}

            {serverError ? (
              <div
                role="alert"
                className="mt-4 rounded-field border border-error/30 bg-error/10 px-3.5 py-2.5 text-sm text-error"
              >
                {serverError}
              </div>
            ) : null}

            <form
              onSubmit={(event) => {
                event.preventDefault()
                event.stopPropagation()
                void form.handleSubmit()
              }}
              className="mt-6 space-y-4"
              noValidate
            >
              <form.Field name="currentPassword">
                {(field) => (
                  <TextField
                    field={field}
                    type="password"
                    label="Kata Sandi Lama"
                    placeholder="Masukkan kata sandi saat ini"
                    autoComplete="current-password"
                    required
                  />
                )}
              </form.Field>

              {/* Kolom kata sandi baru dengan PasswordRequirementsPopover di atas input dan PasswordStrengthIndicator di bawah */}
              <form.Field name="newPassword">
                {(field) => (
                  <div>
                    <div className="relative">
                      <PasswordRequirementsPopover
                        password={field.state.value}
                        open={newPasswordFocused}
                      />
                      <TextField
                        field={field}
                        type="password"
                        label="Kata Sandi Baru"
                        placeholder="Buat kata sandi baru yang kuat"
                        autoComplete="new-password"
                        required
                        onFocus={() => setNewPasswordFocused(true)}
                        onBlur={() => setNewPasswordFocused(false)}
                      />
                    </div>
                    <PasswordStrengthIndicator password={field.state.value} />
                  </div>
                )}
              </form.Field>

              <form.Field name="confirmPassword">
                {(field) => (
                  <TextField
                    field={field}
                    type="password"
                    label="Konfirmasi Kata Sandi Baru"
                    placeholder="Ulangi kata sandi baru"
                    autoComplete="new-password"
                    required
                  />
                )}
              </form.Field>

              <div className="pt-2">
                <form.Subscribe selector={(state) => state.isSubmitting}>
                  {(isSubmitting) => (
                    <SubmitButton
                      isSubmitting={isSubmitting || changePasswordMutation.isPending}
                      loadingLabel="Menyimpan kata sandi..."
                      icon={ShieldCheck}
                      className="w-full"
                    >
                      Simpan Kata Sandi Baru
                    </SubmitButton>
                  )}
                </form.Subscribe>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  )
}
