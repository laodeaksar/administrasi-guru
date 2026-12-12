import { useForm } from '@tanstack/react-form'
import { Save } from 'lucide-react'
import { useId, useState } from 'react'
import { FormErrorAlert, mapZodIssuesToFormFields, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useCreateSubjectMutation,
  useUpdateSubjectMutation,
} from '@/features/master-data/queries/master-data-queries'
import { getErrorMessage } from '@/lib/api-error'
import { subjectSchema } from '@/shared/schemas/master-data'
import type { SubjectDto } from '@/shared/types/master-data'

export interface SubjectModalProps {
  open: boolean
  initialData: SubjectDto | null
  onClose: () => void
}

interface SubjectFormState {
  code: string
  name: string
}

// Dialog tambah atau ubah mata pelajaran (kode dan nama)
export function SubjectModal({ open, initialData, onClose }: SubjectModalProps) {
  if (!open) {
    return null
  }

  return (
    <SubjectModalBody
      key={initialData?.id ?? 'create'}
      initialData={initialData}
      onClose={onClose}
    />
  )
}

function SubjectModalBody({
  initialData,
  onClose,
}: {
  initialData: SubjectDto | null
  onClose: () => void
}) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateSubjectMutation()
  const updateMutation = useUpdateSubjectMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)
  const isPending = createMutation.isPending || updateMutation.isPending

  const form = useForm({
    defaultValues: {
      code: initialData?.code ?? '',
      name: initialData?.name ?? '',
    } satisfies SubjectFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = subjectSchema.safeParse(value)
        if (parsed.success) {
          return undefined
        }

        const { fields } = mapZodIssuesToFormFields(parsed.error.issues)
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = subjectSchema.safeParse(value)
      if (!parsed.success) {
        return
      }

      try {
        if (initialData) {
          const result = await updateMutation.mutateAsync({
            id: initialData.id,
            payload: parsed.data,
          })
          toast.success(result.message, 'Tersimpan')
        } else {
          const result = await createMutation.mutateAsync(parsed.data)
          toast.success(result.message, 'Berhasil')
        }
        onClose()
      } catch (err) {
        const message = getErrorMessage(err, 'Gagal menyimpan mata pelajaran.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      title={initialData ? 'Ubah Mata Pelajaran' : 'Tambah Mata Pelajaran'}
      description="Isi kode singkat dan nama lengkap mata pelajaran."
      size="md"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Batal
          </Button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <SubmitButton
                form={formId}
                isSubmitting={isSubmitting || isPending}
                loadingLabel="Menyimpan..."
                icon={Save}
              >
                {isEditing ? 'Simpan Perubahan' : 'Simpan Mata Pelajaran'}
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
            <form.Field name="code">
              {(field) => (
                <Input
                  field={field}
                  label="Kode Mata Pelajaran"
                  placeholder="Contoh: MTK, BIN, IPA"
                  helperText="Otomatis disimpan dalam huruf kapital."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="name">
              {(field) => (
                <Input
                  field={field}
                  label="Nama Mata Pelajaran"
                  placeholder="Contoh: Matematika"
                  required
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
