import { useForm } from '@tanstack/react-form'
import { AlertCircle, Lock, Save } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { DateField, SelectField, SubmitButton, TextareaField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useCreateAttitudeNoteMutation,
  useUpdateAttitudeNoteMutation,
} from '@/features/attitude/queries/attitude-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  ATTITUDE_CATEGORIES,
  ATTITUDE_CATEGORY_DESCRIPTIONS,
  ATTITUDE_CATEGORY_OPTIONS,
  type AttitudeCategory,
} from '@/shared/constants/attitude'
import { attitudeNotePayloadSchema } from '@/shared/schemas/attitude'
import type { AttitudeNoteDto, AttitudeStudentOptionDto } from '@/shared/types/attitude'

export interface AttitudeNoteModalProps {
  open: boolean
  initialData: AttitudeNoteDto | null
  students: AttitudeStudentOptionDto[]
  defaultClassFilter?: string
  onClose: () => void
}

interface AttitudeNoteFormState {
  studentId: string
  date: string
  category: string
  description: string
}

function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Modal tambah dan ubah Catatan Sikap & Konseling (HP dari bawah, desktop di tengah)
export function AttitudeNoteModal({
  open,
  initialData,
  students,
  defaultClassFilter,
  onClose,
}: AttitudeNoteModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Ubah Catatan Sikap' : 'Tambah Catatan Sikap'}
      description="Catat perkembangan karakter positif, pelanggaran tata tertib, prestasi non-akademik, atau konseling siswa."
      size="md"
    >
      {open ? (
        <AttitudeNoteModalBody
          key={initialData?.id ?? `create-${defaultClassFilter ?? 'all'}`}
          initialData={initialData}
          students={students}
          defaultClassFilter={defaultClassFilter}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function AttitudeNoteModalBody({
  initialData,
  students,
  defaultClassFilter,
  onClose,
}: Omit<AttitudeNoteModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateAttitudeNoteMutation()
  const updateMutation = useUpdateAttitudeNoteMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)
  const isPending = createMutation.isPending || updateMutation.isPending

  // Filter bantu kelas di dalam modal bila guru mengampu lebih dari satu kelas
  const distinctClasses = useMemo(() => {
    const map = new Map<string, string>()
    for (const student of students) {
      if (!map.has(student.classId)) {
        map.set(student.classId, student.className)
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [students])

  const initialClassId =
    initialData?.classId && distinctClasses.some((c) => c.id === initialData.classId)
      ? initialData.classId
      : defaultClassFilter && distinctClasses.some((c) => c.id === defaultClassFilter)
        ? defaultClassFilter
        : 'all'

  const [selectedClassId, setSelectedClassId] = useState<string>(initialClassId)

  const studentOptions = useMemo(() => {
    const filtered =
      selectedClassId === 'all'
        ? students
        : students.filter((student) => student.classId === selectedClassId)

    const options = filtered.map((student) => ({
      value: student.id,
      label: `${student.name} — Kelas ${student.className} (${student.nisn})`,
    }))

    // Pastikan siswa yang sedang diedit tetap muncul dalam daftar pilihan
    if (initialData && !options.some((opt) => opt.value === initialData.studentId)) {
      options.unshift({
        value: initialData.studentId,
        label: `${initialData.studentName}${initialData.className ? ` — Kelas ${initialData.className}` : ''} (${initialData.studentNisn})`,
      })
    }

    return options
  }, [initialData, selectedClassId, students])

  const categoryOptions = useMemo(
    () =>
      ATTITUDE_CATEGORY_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    [],
  )

  const defaultValues: AttitudeNoteFormState = {
    studentId: initialData?.studentId ?? '',
    date: initialData?.date ?? getTodayIsoDate(),
    category: initialData?.category ?? ATTITUDE_CATEGORIES.POSITIVE,
    description: initialData?.description ?? '',
  }

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = attitudeNotePayloadSchema.safeParse(value)
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof AttitudeNoteFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof AttitudeNoteFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = attitudeNotePayloadSchema.safeParse(value)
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
        const message = getErrorMessage(err, 'Gagal menyimpan catatan sikap.')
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

      {distinctClasses.length > 1 ? (
        <div className="space-y-1.5">
          <label
            htmlFor={`${formId}-class-filter`}
            className="block text-sm font-medium text-base-content"
          >
            Saring Kelas (Opsional)
          </label>
          <select
            id={`${formId}-class-filter`}
            value={selectedClassId}
            onChange={(event) => setSelectedClassId(event.target.value)}
            className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content"
          >
            <option value="all">Semua Kelas yang Diampu</option>
            {distinctClasses.map((cls) => (
              <option key={cls.id} value={cls.id}>
                Kelas {cls.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
        {(hasSubmitted) => (
          <>
            <form.Field name="studentId">
              {(field) => (
                <SelectField
                  field={field}
                  label="Siswa"
                  options={studentOptions}
                  placeholder="Pilih siswa..."
                  helperText="Hanya menampilkan siswa pada kelas yang Anda ampu di tahun ajaran aktif."
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form.Field name="date">
                {(field) => (
                  <DateField
                    field={field}
                    label="Tanggal"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="category">
                {(field) => (
                  <SelectField
                    field={field}
                    label="Kategori"
                    options={categoryOptions}
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </div>

            <form.Subscribe selector={(state) => state.values.category}>
              {(selectedCategory) => {
                const isCounseling = selectedCategory === ATTITUDE_CATEGORIES.COUNSELING
                const descriptionText =
                  selectedCategory in ATTITUDE_CATEGORY_DESCRIPTIONS
                    ? ATTITUDE_CATEGORY_DESCRIPTIONS[selectedCategory as AttitudeCategory]
                    : ATTITUDE_CATEGORY_DESCRIPTIONS.positif

                return (
                  <div
                    className={`flex items-start gap-2 rounded-field border px-3 py-2.5 text-xs leading-relaxed ${
                      isCounseling
                        ? 'border-info/35 bg-info/10 text-base-content'
                        : 'border-base-300 bg-base-200/50 text-base-content/75'
                    }`}
                  >
                    {isCounseling ? (
                      <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info" aria-hidden="true" />
                    ) : null}
                    <span>
                      {descriptionText}
                      {isCounseling
                        ? ' Hanya dapat dilihat oleh Anda (pencatat), Wali Kelas siswa, dan Kepala Sekolah.'
                        : ''}
                    </span>
                  </div>
                )
              }}
            </form.Subscribe>

            <form.Field name="description">
              {(field) => (
                <TextareaField
                  field={field}
                  label="Deskripsi Catatan"
                  placeholder="Uraikan kejadian, perkembangan karakter, prestasi non-akademik, atau hasil konseling secara jelas dan objektif..."
                  rows={4}
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>
          </>
        )}
      </form.Subscribe>

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={isPending}>
          Batal
        </Button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <SubmitButton
              isSubmitting={isSubmitting || isPending}
              loadingLabel="Menyimpan..."
              icon={Save}
            >
              {isEditing ? 'Simpan Perubahan' : 'Simpan Catatan'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
