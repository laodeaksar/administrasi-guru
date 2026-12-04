import { useForm } from '@tanstack/react-form'
import { AlertCircle, Save } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { SelectField, SubmitButton, TextField } from '@/components/form'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useCreateStudentMutation,
  useUpdateStudentMutation,
} from '@/features/master-data/queries/master-data-queries'
import { getErrorMessage } from '@/lib/api-error'
import { STUDENT_GENDER_OPTIONS } from '@/shared/constants/academic'
import { studentSchema } from '@/shared/schemas/master-data'
import type {
  ActiveAcademicYearSummary,
  ClassOptionDto,
  StudentDto,
} from '@/shared/types/master-data'

export interface StudentModalProps {
  open: boolean
  initialData: StudentDto | null
  activeAcademicYear: ActiveAcademicYearSummary | null
  activeClasses: ClassOptionDto[]
  onClose: () => void
}

interface StudentFormState {
  nisn: string
  name: string
  gender: string
  isActive: boolean
  classId: string
}

// Dialog tambah atau ubah siswa beserta penempatan kelas pada tahun ajaran aktif (anggota_kelas)
export function StudentModal({
  open,
  initialData,
  activeAcademicYear,
  activeClasses,
  onClose,
}: StudentModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Ubah Data Siswa' : 'Tambah Siswa'}
      description="Isi identitas siswa dan pilih kelas penempatan untuk tahun ajaran aktif."
      size="md"
    >
      {open ? (
        <StudentModalBody
          key={initialData?.id ?? 'create'}
          initialData={initialData}
          activeAcademicYear={activeAcademicYear}
          activeClasses={activeClasses}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function StudentModalBody({
  initialData,
  activeAcademicYear,
  activeClasses,
  onClose,
}: Omit<StudentModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateStudentMutation()
  const updateMutation = useUpdateStudentMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)
  const isPending = createMutation.isPending || updateMutation.isPending

  const classOptions = useMemo(
    () =>
      activeClasses.map((item) => ({
        value: item.id,
        label: `${item.name} (Tingkat ${item.gradeLevel})`,
      })),
    [activeClasses],
  )

  const form = useForm({
    defaultValues: {
      nisn: initialData?.nisn ?? '',
      name: initialData?.name ?? '',
      gender: initialData?.gender ?? '',
      isActive: initialData?.isActive ?? true,
      classId: initialData?.classId ?? '',
    } satisfies StudentFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = studentSchema.safeParse({
          ...value,
          gender: value.gender === '' ? undefined : value.gender,
        })
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof StudentFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof StudentFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = studentSchema.safeParse({
        ...value,
        gender: value.gender === '' ? undefined : value.gender,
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
        const message = getErrorMessage(err, 'Gagal menyimpan data siswa.')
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
            <form.Field name="nisn">
              {(field) => (
                <TextField
                  field={field}
                  label="NISN"
                  placeholder="Contoh: 0091234567"
                  helperText="NISN dipakai sebagai pengenal saat siswa masuk ke aplikasi."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="name">
              {(field) => (
                <TextField
                  field={field}
                  label="Nama Lengkap Siswa"
                  placeholder="Contoh: Ahmad Fauzi"
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="gender">
              {(field) => (
                <SelectField
                  field={field}
                  label="Jenis Kelamin"
                  options={STUDENT_GENDER_OPTIONS}
                  placeholder="Pilih jenis kelamin..."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="classId">
              {(field) => (
                <SelectField
                  field={field}
                  label={
                    activeAcademicYear
                      ? `Penempatan Kelas (${activeAcademicYear.label})`
                      : 'Penempatan Kelas'
                  }
                  options={classOptions}
                  placeholder={
                    !activeAcademicYear
                      ? 'Belum ada tahun ajaran aktif'
                      : classOptions.length === 0
                        ? 'Belum ada kelas pada tahun ajaran aktif'
                        : 'Belum ditempatkan (opsional)'
                  }
                  disabled={!activeAcademicYear || classOptions.length === 0}
                  helperText="Penempatan kelas disimpan per tahun ajaran agar riwayat nilai dan presensi tahun sebelumnya tetap utuh."
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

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
                    <span className="block font-medium text-base-content">Siswa berstatus aktif</span>
                    <span className="block text-xs text-base-content/70">
                      Hapus centang jika siswa sudah pindah atau lulus agar data riwayatnya tetap
                      tersimpan.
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
              {isEditing ? 'Simpan Perubahan' : 'Simpan Siswa'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
