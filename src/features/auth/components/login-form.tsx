import { useForm } from '@tanstack/react-form'
import { useNavigate, useRouter } from '@tanstack/react-router'
import { AlertCircle, BookOpen, Eye, EyeOff, LogIn } from 'lucide-react'
import { useState } from 'react'
import { SubmitButton, TextField } from '@/components/form'
import { ThemeToggle } from '@/components/layout/theme-toggle'
import { useToast } from '@/components/ui/toast'
import { useLoginMutation } from '@/features/auth/queries/auth-queries'
import { getErrorMessage } from '@/lib/api-error'
import { loginSchema } from '@/shared/schemas/auth'
import { sanitizeRedirectPath } from '@/shared/types/auth'

export interface LoginFormProps {
  redirectTo?: string
}

// Form masuk memakai satu kolom "Email atau NISN" dan kata sandi (tanpa cek kekuatan kata sandi saat login)
export function LoginForm({ redirectTo }: LoginFormProps) {
  const router = useRouter()
  const navigate = useNavigate()
  const toast = useToast()
  const loginMutation = useLoginMutation()
  const [showPassword, setShowPassword] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm({
    defaultValues: {
      identifier: '',
      password: '',
    },
    validators: {
      onSubmit: loginSchema,
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      try {
        const result = await loginMutation.mutateAsync(value)
        await router.invalidate()

        if (result.mustChangePassword) {
          toast.info(
            'Untuk keamanan akun, silakan ganti kata sandi awal Anda terlebih dahulu.',
            'Wajib Ganti Kata Sandi',
          )
          await navigate({ to: '/ganti-kata-sandi', replace: true })
          return
        }

        toast.success(`Selamat datang, ${result.user.name}.`, 'Berhasil Masuk')
        const targetPath = sanitizeRedirectPath(redirectTo, '/dasbor')
        await navigate({ to: targetPath, replace: true })
      } catch (error) {
        const message = getErrorMessage(error, 'Email/NISN atau kata sandi salah')
        setServerError(message)
        toast.error(message, 'Gagal Masuk')
      }
    },
  })

  return (
    <div className="flex min-h-svh flex-col bg-base-200 text-base-content">
      {/* Bilah atas ringkas dengan tombol ganti tema */}
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-field bg-primary text-primary-content">
            <BookOpen className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-base font-bold tracking-tight text-base-content">Kasiaar</span>
        </div>
        <ThemeToggle />
      </header>

      {/* Kartu form login terpusat (mobile-first) */}
      <main className="flex flex-1 items-center justify-center px-4 py-6 sm:px-6">
        <div className="w-full max-w-md rounded-box border border-base-300 bg-base-100 p-6 sm:p-8">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-base-content sm:text-2xl">
              Masuk ke Kasiaar
            </h1>
            <p className="text-sm leading-relaxed text-base-content/70">
              Staf sekolah masuk menggunakan email; siswa masuk menggunakan NISN.
            </p>
          </div>

          {serverError ? (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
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
            <form.Field name="identifier">
              {(field) => (
                <TextField
                  field={field}
                  label="Email atau NISN"
                  placeholder="Contoh: admin@sekolah.sch.id atau 0081234567"
                  autoComplete="username"
                  required
                />
              )}
            </form.Field>

            <form.Field name="password">
              {(field) => (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="text-sm font-medium text-base-content"
                    >
                      Kata Sandi
                      <span className="ml-1 text-error" aria-hidden="true">
                        *
                      </span>
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      name={field.name}
                      type={showPassword ? 'text' : 'password'}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(event) => field.handleChange(event.target.value)}
                      placeholder="Masukkan kata sandi"
                      autoComplete="current-password"
                      className={`input input-bordered min-h-11 w-full pr-11 text-sm ${
                        field.state.meta.errors.length > 0
                          ? 'input-error border-error'
                          : 'border-base-300 bg-base-100 text-base-content focus:border-primary'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="btn btn-ghost btn-xs btn-square absolute top-1/2 right-2 -translate-y-1/2 text-base-content/60 hover:text-base-content"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {field.state.meta.errors.length > 0 ? (
                    <p className="text-xs text-error" role="alert">
                      {typeof field.state.meta.errors[0] === 'string'
                        ? field.state.meta.errors[0]
                        : (field.state.meta.errors[0] as { message?: string })?.message}
                    </p>
                  ) : null}
                </div>
              )}
            </form.Field>

            <div className="pt-2">
              <form.Subscribe selector={(state) => state.isSubmitting}>
                {(isSubmitting) => (
                  <SubmitButton
                    isSubmitting={isSubmitting || loginMutation.isPending}
                    loadingLabel="Sedang masuk..."
                    icon={LogIn}
                    className="w-full"
                  >
                    Masuk
                  </SubmitButton>
                )}
              </form.Subscribe>
            </div>
          </form>

          <p className="mt-6 border-t border-base-300 pt-4 text-center text-xs leading-relaxed text-base-content/65">
            Belum memiliki akun atau lupa kata sandi? Hubungi Admin sekolah untuk pembuatan atau
            pengaturan ulang akun.
          </p>
        </div>
      </main>
    </div>
  )
}
