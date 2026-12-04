import { useForm } from '@tanstack/react-form'
import { AlertCircle, Save } from 'lucide-react'
import { useId, useState } from 'react'
import { SubmitButton, TextField } from '@/components/form'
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
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Ubah Mata Pelajaran' : 'Tambah Mata Pelajaran'}
      description="Isi kode singkat dan nama lengkap mata pelajaran."
      size="md"
    >
      {open ? (
        <SubjectModalBody
          key={initialData?.id ?? 'create'}
          initialData={initialData}
          onClose={onClose}
        />
      ) : null}
    </Modal>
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

        const fields: Partial<Record<keyof SubjectFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof SubjectFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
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
            <form.Field name="code">
              {(field) => (
                <TextField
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
                <TextField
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

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          className="btn btn-outline min-h-11 border-base-300 text-base-content sm:min-h-10"
        >
          Batal
        </button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <SubmitButton
              isSubmitting={isSubmitting || isPending}
              loadingLabel="Menyimpan..."
              icon={Save}
            >
              {isEditing ? 'Simpan Perubahan' : 'Simpan Mata Pelajaran'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
