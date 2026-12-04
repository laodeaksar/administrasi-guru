import { useForm } from '@tanstack/react-form'
import { AlertCircle, Save } from 'lucide-react'
import { useId, useState } from 'react'
import { DateField, SelectField, SubmitButton, TextField } from '@/components/form'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useCreateAcademicYearMutation,
  useUpdateAcademicYearMutation,
} from '@/features/settings/queries/settings-queries'
import { getErrorMessage } from '@/lib/api-error'
import { academicYearSchema, SEMESTER_OPTIONS } from '@/shared/schemas/settings'
import type { AcademicYearDto } from '@/shared/types/settings'

export interface AcademicYearModalProps {
  open: boolean
  initialData: AcademicYearDto | null
  onClose: () => void
}

interface AcademicYearFormState {
  name: string
  semester: string
  startDate: string
  endDate: string
  isActive: boolean
}

// Dialog tambah atau ubah tahun ajaran (reset penuh tiap kali dibuka)
export function AcademicYearModal({ open, initialData, onClose }: AcademicYearModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Ubah Tahun Ajaran' : 'Tambah Tahun Ajaran'}
      description="Isi nama tahun ajaran, semester, dan periode tanggal bila tersedia."
      size="md"
    >
      {open ? (
        <AcademicYearModalBody
          key={initialData?.id ?? 'create'}
          initialData={initialData}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function AcademicYearModalBody({
  initialData,
  onClose,
}: {
  initialData: AcademicYearDto | null
  onClose: () => void
}) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateAcademicYearMutation()
  const updateMutation = useUpdateAcademicYearMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)

  const isPending = createMutation.isPending || updateMutation.isPending

  const form = useForm({
    defaultValues: {
      name: initialData?.name ?? '',
      semester: initialData?.semester ?? '',
      startDate: initialData?.startDate ?? '',
      endDate: initialData?.endDate ?? '',
      isActive: initialData?.isActive ?? false,
    } satisfies AcademicYearFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = academicYearSchema.safeParse({
          ...value,
          semester: value.semester === '' ? undefined : value.semester,
        })
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof AcademicYearFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof AcademicYearFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = academicYearSchema.safeParse({
        ...value,
        semester: value.semester === '' ? undefined : value.semester,
      })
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
        const message = getErrorMessage(err, 'Gagal menyimpan data tahun ajaran.')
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
            <form.Field name="name">
              {(field) => (
                <TextField
                  field={field}
                  label="Tahun Ajaran"
                  placeholder="Contoh: 2025/2026"
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="semester">
              {(field) => (
                <SelectField
                  field={field}
                  label="Semester"
                  options={SEMESTER_OPTIONS}
                  placeholder="Pilih semester..."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form.Field name="startDate">
                {(field) => (
                  <DateField
                    field={field}
                    label="Tanggal Mulai"
                    helperText="Opsional"
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="endDate">
                {(field) => (
                  <DateField
                    field={field}
                    label="Tanggal Selesai"
                    helperText="Opsional"
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </div>

            <form.Field name="isActive">
              {(field) => (
                <label className="flex cursor-pointer items-start gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5">
                  <input
                    type="checkbox"
                    checked={field.state.value}
                    onChange={(event) => field.handleChange(event.target.checked)}
                    onBlur={field.handleBlur}
                    className="checkbox checkbox-primary checkbox-sm mt-0.5 shrink-0"
                  />
                  <span className="space-y-0.5 text-sm">
                    <span className="block font-medium text-base-content">
                      Tandai sebagai tahun ajaran aktif
                    </span>
                    <span className="block text-xs text-base-content/70">
                      Jika dicentang, tahun ajaran aktif sebelumnya otomatis dinonaktifkan agar
                      tetap hanya ada satu yang aktif.
                    </span>
                  </span>
                </label>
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
              {isEditing ? 'Simpan Perubahan' : 'Simpan Tahun Ajaran'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
