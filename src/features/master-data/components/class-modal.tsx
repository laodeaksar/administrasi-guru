import { useForm } from '@tanstack/react-form'
import { Save } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { FormErrorAlert, mapZodIssuesToFormFields, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import {
  useCreateClassMutation,
  useUpdateClassMutation,
} from '@/features/master-data/queries/master-data-queries'
import { getErrorMessage } from '@/lib/api-error'
import { classSchema } from '@/shared/schemas/master-data'
import type {
  AcademicYearOptionDto,
  ClassDto,
  TeacherOptionDto,
} from '@/shared/types/master-data'

export interface ClassModalProps {
  open: boolean
  initialData: ClassDto | null
  academicYears: AcademicYearOptionDto[]
  defaultAcademicYearId: string
  teachers: TeacherOptionDto[]
  onClose: () => void
}

interface ClassFormState {
  name: string
  gradeLevel: string
  academicYearId: string
  homeroomTeacherId: string
}

// Dialog tambah atau ubah kelas (nama kelas, tingkat, tahun ajaran, dan wali kelas)
export function ClassModal({
  open,
  initialData,
  academicYears,
  defaultAcademicYearId,
  teachers,
  onClose,
}: ClassModalProps) {
  if (!open) {
    return null
  }

  return (
    <ClassModalBody
      key={initialData?.id ?? 'create'}
      initialData={initialData}
      academicYears={academicYears}
      defaultAcademicYearId={defaultAcademicYearId}
      teachers={teachers}
      onClose={onClose}
    />
  )
}

function ClassModalBody({
  initialData,
  academicYears,
  defaultAcademicYearId,
  teachers,
  onClose,
}: Omit<ClassModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateClassMutation()
  const updateMutation = useUpdateClassMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)
  const isPending = createMutation.isPending || updateMutation.isPending

  const academicYearOptions = useMemo(
    () =>
      academicYears.map((item) => ({
        value: item.id,
        label: item.isActive ? `${item.label} — Aktif` : item.label,
      })),
    [academicYears],
  )

  const teacherOptions = useMemo(
    () =>
      teachers.map((teacher) => ({
        value: teacher.id,
        label: teacher.nip ? `${teacher.name} (NIP ${teacher.nip})` : teacher.name,
      })),
    [teachers],
  )

  const form = useForm({
    defaultValues: {
      name: initialData?.name ?? '',
      gradeLevel: initialData?.gradeLevel ?? '',
      academicYearId: initialData?.academicYearId ?? defaultAcademicYearId,
      homeroomTeacherId: initialData?.homeroomTeacherId ?? '',
    } satisfies ClassFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = classSchema.safeParse(value)
        if (parsed.success) {
          return undefined
        }

        const { fields } = mapZodIssuesToFormFields(parsed.error.issues)
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = classSchema.safeParse(value)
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
        const message = getErrorMessage(err, 'Gagal menyimpan data kelas.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      title={initialData ? 'Ubah Data Kelas' : 'Tambah Kelas'}
      description="Isi nama kelas, tingkat, tahun ajaran, dan pilih guru wali kelas bila sudah ditentukan."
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
                {isEditing ? 'Simpan Perubahan' : 'Simpan Kelas'}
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
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form.Field name="name">
                {(field) => (
                  <Input
                    field={field}
                    label="Nama Kelas"
                    placeholder="Contoh: VII-A atau X IPA 1"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="gradeLevel">
                {(field) => (
                  <Input
                    field={field}
                    label="Tingkat"
                    placeholder="Contoh: VII, 8, atau X"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </div>

            <form.Field name="academicYearId">
              {(field) => (
                <Select
                  field={field}
                  label="Tahun Ajaran"
                  options={academicYearOptions}
                  placeholder="Pilih tahun ajaran..."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="homeroomTeacherId">
              {(field) => (
                <Select
                  field={field}
                  label="Wali Kelas"
                  options={teacherOptions}
                  placeholder="Belum ditentukan (opsional)"
                  helperText="Guru yang dipilih di sini otomatis berstatus Wali Kelas untuk kelas ini."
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
