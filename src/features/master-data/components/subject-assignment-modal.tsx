import { useForm } from '@tanstack/react-form'
import { AlertCircle, Save } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { SelectField, SubmitButton } from '@/components/form'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useCreateSubjectAssignmentMutation,
  useUpdateSubjectAssignmentMutation,
} from '@/features/master-data/queries/master-data-queries'
import { getErrorMessage } from '@/lib/api-error'
import { subjectAssignmentSchema } from '@/shared/schemas/master-data'
import type {
  ActiveAcademicYearSummary,
  ClassOptionDto,
  SubjectAssignmentDto,
  SubjectOptionDto,
  TeacherOptionDto,
} from '@/shared/types/master-data'

export interface SubjectAssignmentModalProps {
  open: boolean
  initialData: SubjectAssignmentDto | null
  activeAcademicYear: ActiveAcademicYearSummary | null
  teachers: TeacherOptionDto[]
  activeClasses: ClassOptionDto[]
  subjects: SubjectOptionDto[]
  onClose: () => void
}

interface SubjectAssignmentFormState {
  teacherId: string
  classId: string
  subjectId: string
}

// Dialog tambah atau ubah penugasan mengajar (guru + kelas + mata pelajaran pada tahun ajaran aktif)
export function SubjectAssignmentModal({
  open,
  initialData,
  activeAcademicYear,
  teachers,
  activeClasses,
  subjects,
  onClose,
}: SubjectAssignmentModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Ubah Penugasan Mengajar' : 'Tambah Penugasan Mengajar'}
      description={
        activeAcademicYear
          ? `Tentukan guru, kelas, dan mata pelajaran untuk tahun ajaran aktif ${activeAcademicYear.label}.`
          : 'Tentukan guru, kelas, dan mata pelajaran.'
      }
      size="md"
    >
      {open ? (
        <SubjectAssignmentModalBody
          key={initialData?.id ?? 'create'}
          initialData={initialData}
          teachers={teachers}
          activeClasses={activeClasses}
          subjects={subjects}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function SubjectAssignmentModalBody({
  initialData,
  teachers,
  activeClasses,
  subjects,
  onClose,
}: Omit<SubjectAssignmentModalProps, 'open' | 'activeAcademicYear'>) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateSubjectAssignmentMutation()
  const updateMutation = useUpdateSubjectAssignmentMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)
  const isPending = createMutation.isPending || updateMutation.isPending

  const teacherOptions = useMemo(
    () =>
      teachers.map((item) => ({
        value: item.id,
        label: item.nip ? `${item.name} (NIP ${item.nip})` : item.name,
      })),
    [teachers],
  )

  const classOptions = useMemo(
    () =>
      activeClasses.map((item) => ({
        value: item.id,
        label: `${item.name} (Tingkat ${item.gradeLevel})`,
      })),
    [activeClasses],
  )

  const subjectOptions = useMemo(
    () =>
      subjects.map((item) => ({
        value: item.id,
        label: `${item.code} — ${item.name}`,
      })),
    [subjects],
  )

  const form = useForm({
    defaultValues: {
      teacherId: initialData?.teacherId ?? '',
      classId: initialData?.classId ?? '',
      subjectId: initialData?.subjectId ?? '',
    } satisfies SubjectAssignmentFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = subjectAssignmentSchema.safeParse(value)
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof SubjectAssignmentFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof SubjectAssignmentFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = subjectAssignmentSchema.safeParse(value)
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
        const message = getErrorMessage(err, 'Gagal menyimpan penugasan mengajar.')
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
            <form.Field name="teacherId">
              {(field) => (
                <SelectField
                  field={field}
                  label="Guru Pengampu"
                  options={teacherOptions}
                  placeholder={
                    teacherOptions.length === 0
                      ? 'Belum ada akun Guru (buat di Pengaturan -> Pengguna)'
                      : 'Pilih guru pengampu...'
                  }
                  disabled={teacherOptions.length === 0}
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="classId">
              {(field) => (
                <SelectField
                  field={field}
                  label="Kelas"
                  options={classOptions}
                  placeholder={
                    classOptions.length === 0
                      ? 'Belum ada kelas pada tahun ajaran aktif'
                      : 'Pilih kelas...'
                  }
                  disabled={classOptions.length === 0}
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="subjectId">
              {(field) => (
                <SelectField
                  field={field}
                  label="Mata Pelajaran"
                  options={subjectOptions}
                  placeholder={
                    subjectOptions.length === 0
                      ? 'Belum ada data mata pelajaran'
                      : 'Pilih mata pelajaran...'
                  }
                  disabled={subjectOptions.length === 0}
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
              disabled={
                teacherOptions.length === 0 ||
                classOptions.length === 0 ||
                subjectOptions.length === 0
              }
            >
              {isEditing ? 'Simpan Perubahan' : 'Simpan Penugasan'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
