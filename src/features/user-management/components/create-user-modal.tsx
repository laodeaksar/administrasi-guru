import { useForm } from '@tanstack/react-form'
import { KeyRound } from 'lucide-react'
import { useId, useState } from 'react'
import { FormErrorAlert, mapZodIssuesToFormFields, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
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
  if (!open) {
    return null
  }

  return <CreateUserModalBody onClose={onClose} onCreated={onCreated} />
}

function CreateUserModalBody({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (result: GeneratedUserPasswordResult) => void
}) {
  const formId = useId()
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

        const { fields } = mapZodIssuesToFormFields(parsed.error.issues)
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
    <Modal
      open
      onClose={onClose}
      title="Tambah Akun Staf"
      description="Buat akun untuk Guru, Kepala Sekolah, atau Admin. Kata sandi acak dibuat otomatis oleh server."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={createMutation.isPending}>
            Batal
          </Button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <SubmitButton
                form={formId}
                isSubmitting={isSubmitting || createMutation.isPending}
                loadingLabel="Membuat & Generate..."
                icon={KeyRound}
              >
                Generate &amp; Buat Akun
              </SubmitButton>
            )}
          </form.Subscribe>
        </>
      }
    >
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
        <FormErrorAlert message={serverError} />

      <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
        {(hasSubmitted) => (
          <>
            <form.Field name="name">
              {(field) => (
                <Input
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
                <Input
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
                <Select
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
                <Input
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

      </form>
    </Modal>
  )
}
