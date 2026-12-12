import { useForm } from '@tanstack/react-form'
import { Save } from 'lucide-react'
import { useId, useState } from 'react'
import {
  CheckboxField,
  FormErrorAlert,
  mapZodIssuesToFormFields,
  SubmitButton,
} from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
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
  if (!open) {
    return null
  }

  return (
    <AcademicYearModalBody
      key={initialData?.id ?? 'create'}
      initialData={initialData}
      onClose={onClose}
    />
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

        const { fields } = mapZodIssuesToFormFields(parsed.error.issues)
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
    <Modal
      open
      onClose={onClose}
      title={initialData ? 'Ubah Tahun Ajaran' : 'Tambah Tahun Ajaran'}
      description="Isi nama tahun ajaran, semester, dan periode tanggal bila tersedia."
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
                {isEditing ? 'Simpan Perubahan' : 'Simpan Tahun Ajaran'}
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
                  label="Tahun Ajaran"
                  placeholder="Contoh: 2025/2026"
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="semester">
              {(field) => (
                <Select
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
                  <Input
                    type="date"
                    field={field}
                    label="Tanggal Mulai"
                    helperText="Opsional"
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="endDate">
                {(field) => (
                  <Input
                    type="date"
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
                <CheckboxField
                  field={field}
                  label="Tandai sebagai tahun ajaran aktif"
                  description="Jika dicentang, tahun ajaran aktif sebelumnya otomatis dinonaktifkan agar tetap hanya ada satu yang aktif."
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
