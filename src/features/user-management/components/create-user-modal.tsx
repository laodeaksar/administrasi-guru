import { useForm } from '@tanstack/react-form'
import { AlertCircle, KeyRound } from 'lucide-react'
import { useState } from 'react'
import { SelectField, SubmitButton, TextField } from '@/components/form'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import { useCreateManagedUserMutation } from '@/features/user-management/queries/user-management-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  createManagedUserSchema,
  STAFF_ROLE_OPTIONS,
} from '@/shared/schemas/user-management'
import type { GeneratedUserPasswordResult } from '@/shared/types/user-management'

export interface CreateUserModalProps {
  open: boolean
  onClose: () => void
  onCreated: (result: GeneratedUserPasswordResult) => void
}

interface CreateUserFormState {
  name: string
  email: string
  role: string
  nip: string
}

// Dialog tambah akun staf (Guru, Kepala Sekolah, Admin) dengan generate kata sandi acak di server
export function CreateUserModal({ open, onClose, onCreated }: CreateUserModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tambah Akun Staf"
      description="Buat akun untuk Guru, Kepala Sekolah, atau Admin. Kata sandi acak dibuat otomatis oleh server."
      size="md"
    >
      {open ? <CreateUserModalBody onClose={onClose} onCreated={onCreated} /> : null}
    </Modal>
  )
}

function CreateUserModalBody({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (result: GeneratedUserPasswordResult) => void
}) {
  const toast = useToast()
  const createMutation = useCreateManagedUserMutation()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm({
    defaultValues: {
      name: '',
      email: '',
      role: '',
      nip: '',
    } satisfies CreateUserFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = createManagedUserSchema.safeParse({
          ...value,
          role: value.role === '' ? undefined : value.role,
        })
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof CreateUserFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof CreateUserFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = createManagedUserSchema.safeParse({
        ...value,
        role: value.role === '' ? undefined : value.role,
      })
      if (!parsed.success) {
        return
      }

      try {
        const result = await createMutation.mutateAsync(parsed.data)
        toast.success(result.message, 'Akun Dibuat')
        onClose()
        onCreated(result)
      } catch (err) {
        const message = getErrorMessage(err, 'Gagal membuat akun pengguna.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
      className="space-y-4"
      noValidate
    >
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
        {(hasSubmitted) => (
          <>
            <form.Field name="name">
              {(field) => (
                <TextField
                  field={field}
                  label="Nama Lengkap"
                  placeholder="Contoh: Ibu Siti Rahmawati, S.Pd."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="email">
              {(field) => (
                <TextField
                  field={field}
                  type="email"
                  label="Email"
                  placeholder="Contoh: siti@sekolah.sch.id"
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="role">
              {(field) => (
                <SelectField
                  field={field}
                  label="Peran Akun"
                  options={STAFF_ROLE_OPTIONS}
                  placeholder="Pilih peran akun..."
                  helperText="Akun Siswa ditambahkan melalui menu Data Siswa pada tahap berikutnya."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="nip">
              {(field) => (
                <TextField
                  field={field}
                  label="NIP"
                  placeholder="Opsional, isi bila memiliki NIP"
                  helperText="Kosongkan jika guru honorer atau belum memiliki NIP."
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>
          </>
        )}
      </form.Subscribe>

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={createMutation.isPending}
          className="btn btn-outline min-h-11 border-base-300 text-base-content sm:min-h-10"
        >
          Batal
        </button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <SubmitButton
              isSubmitting={isSubmitting || createMutation.isPending}
              loadingLabel="Membuat & Generate..."
              icon={KeyRound}
            >
              Generate &amp; Buat Akun
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
