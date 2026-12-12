import { useForm } from '@tanstack/react-form'
import { useRouter } from '@tanstack/react-router'
import { AlertTriangle, LogOut, ShieldCheck } from 'lucide-react'
import { useId, useRef, useState } from 'react'
import {
  FormErrorAlert,
  PasswordRequirementsPopover,
  PasswordStrengthIndicator,
  SubmitButton,
} from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import { useChangePasswordMutation } from '@/features/auth/queries/auth-queries'
import { getErrorMessage } from '@/lib/api-error'
import { changePasswordSchema } from '@/shared/schemas/auth'
import type { AuthUser } from '@/shared/types/auth'

export interface ChangePasswordModalProps {
  user: AuthUser
  open: boolean
  openKey: number
  onClose: () => void
  onLogout: () => void
  isLoggingOut?: boolean
}

interface ChangePasswordModalContentProps {
  user: AuthUser
  isForced: boolean
  onClose: () => void
  onLogout: () => void
  isLoggingOut: boolean
}

// Isi modal Ganti Kata Sandi yang dimount ulang setiap dibuka agar state form & galat selalu bersih
function ChangePasswordModalContent({
  user,
  isForced,
  onClose,
  onLogout,
  isLoggingOut,
}: ChangePasswordModalContentProps) {
  const formId = useId()
  const router = useRouter()
  const toast = useToast()
  const changePasswordMutation = useChangePasswordMutation()
  const newPasswordAnchorRef = useRef<HTMLDivElement | null>(null)
  const [newPasswordFocused, setNewPasswordFocused] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)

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
        await changePasswordMutation.mutateAsync(value)
        await router.invalidate()
        toast.success('Kata sandi Anda berhasil diperbarui.', 'Berhasil')
        onClose()
      } catch (error) {
        const message = getErrorMessage(
          error,
          'Gagal mengganti kata sandi. Periksa kembali isian Anda.',
        )
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  return (
    <Modal
      open
      onClose={isForced ? () => {} : onClose}
      size="md"
      alwaysCentered={isForced}
      hideCloseButton={isForced}
      closeOnBackdrop={!isForced}
      closeOnEscape={!isForced}
      title="Ganti Kata Sandi"
      description={`Akun: ${user.name}`}
      footer={
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => {
            const isSaving = isSubmitting || changePasswordMutation.isPending
            return (
              <>
                {isForced ? (
                  <Button
                    variant="outline"
                    icon={LogOut}
                    loading={isLoggingOut}
                    loadingLabel="Keluar..."
                    disabled={isSaving}
                    onClick={onLogout}
                  >
                    Keluar
                  </Button>
                ) : (
                  <Button variant="outline" disabled={isSaving} onClick={onClose}>
                    Batal
                  </Button>
                )}
                <SubmitButton
                  form={formId}
                  isSubmitting={isSaving}
                  loadingLabel="Menyimpan..."
                  icon={ShieldCheck}
                >
                  Simpan Kata Sandi Baru
                </SubmitButton>
              </>
            )
          }}
        </form.Subscribe>
      }
    >
      <div className="space-y-4">
        {isForced ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-field border border-warning/35 bg-warning/10 px-3.5 py-3 text-xs leading-relaxed text-base-content sm:text-sm"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
            <span>
              Anda wajib mengganti kata sandi awal sebelum dapat membuka halaman lain. Setelah
              berhasil, Anda dapat langsung menggunakan aplikasi.
            </span>
          </div>
        ) : null}

        <FormErrorAlert message={serverError} />

        <form
          id={formId}
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
          className="space-y-4"
          noValidate
        >
          <form.Field name="currentPassword">
            {(field) => (
              <Input
                field={field}
                type="password"
                label="Kata Sandi Lama"
                placeholder="Masukkan kata sandi saat ini"
                autoComplete="current-password"
                required
              />
            )}
          </form.Field>

          <form.Field name="newPassword">
            {(field) => (
              <div>
                <div ref={newPasswordAnchorRef}>
                  <Input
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
                <PasswordRequirementsPopover
                  password={field.state.value}
                  open={newPasswordFocused}
                  placement="top"
                  anchorRef={newPasswordAnchorRef}
                />
              </div>
            )}
          </form.Field>

          <form.Field name="confirmPassword">
            {(field) => (
              <Input
                field={field}
                type="password"
                label="Konfirmasi Kata Sandi Baru"
                placeholder="Ulangi kata sandi baru"
                autoComplete="new-password"
                required
              />
            )}
          </form.Field>
        </form>
      </div>
    </Modal>
  )
}

// Modal Ganti Kata Sandi terpusat: terkunci tanpa tombol tutup saat mustChangePassword aktif,
// dan dapat ditutup bebas saat dibuka sukarela dari menu atau halaman mana saja.
export function ChangePasswordModal({
  user,
  open,
  openKey,
  onClose,
  onLogout,
  isLoggingOut = false,
}: ChangePasswordModalProps) {
  const isForced = user.mustChangePassword
  const isModalOpen = isForced || open

  if (!isModalOpen) {
    return null
  }

  return (
    <ChangePasswordModalContent
      key={isForced ? 'forced' : openKey}
      user={user}
      isForced={isForced}
      onClose={onClose}
      onLogout={onLogout}
      isLoggingOut={isLoggingOut}
    />
  )
}
