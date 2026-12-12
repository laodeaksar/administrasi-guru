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
  useCreateTeachingScheduleMutation,
  useUpdateTeachingScheduleMutation,
} from '@/features/schedule/queries/schedule-queries'
import { getErrorMessage } from '@/lib/api-error'
import { DAY_OF_WEEK_LABELS, getDayOfWeekOptions } from '@/shared/constants/academic'
import { getSchoolDaysRangeLabel, type SchoolDaysPerWeek } from '@/shared/constants/calendar'
import { teachingScheduleSchema } from '@/shared/schemas/schedule'
import type { ActiveAcademicYearSummary } from '@/shared/types/master-data'
import type { ScheduleAssignmentOptionDto, TeachingScheduleDto } from '@/shared/types/schedule'

export interface ScheduleModalProps {
  open: boolean
  initialData: TeachingScheduleDto | null
  defaultDayOfWeek: number
  schoolDaysPerWeek: SchoolDaysPerWeek
  activeAcademicYear: ActiveAcademicYearSummary | null
  assignments: ScheduleAssignmentOptionDto[]
  onClose: () => void
}

interface ScheduleFormState {
  subjectAssignmentId: string
  dayOfWeek: string
  startTime: string
  endTime: string
}

// Dialog tambah atau ubah jadwal mengajar (khusus Admin)
export function ScheduleModal({
  open,
  initialData,
  defaultDayOfWeek,
  schoolDaysPerWeek,
  activeAcademicYear,
  assignments,
  onClose,
}: ScheduleModalProps) {
  if (!open) {
    return null
  }

  return (
    <ScheduleModalBody
      key={`${initialData?.id ?? `create-${defaultDayOfWeek}`}-${schoolDaysPerWeek}`}
      initialData={initialData}
      defaultDayOfWeek={defaultDayOfWeek}
      schoolDaysPerWeek={schoolDaysPerWeek}
      activeAcademicYear={activeAcademicYear}
      assignments={assignments}
      onClose={onClose}
    />
  )
}

function ScheduleModalBody({
  initialData,
  defaultDayOfWeek,
  schoolDaysPerWeek,
  activeAcademicYear,
  assignments,
  onClose,
}: Omit<ScheduleModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateTeachingScheduleMutation()
  const updateMutation = useUpdateTeachingScheduleMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)
  const isPending = createMutation.isPending || updateMutation.isPending

  const assignmentOptions = useMemo(
    () =>
      assignments.map((item) => ({
        value: item.id,
        label: item.label,
      })),
    [assignments],
  )

  const dayOptions = useMemo(
    () => getDayOfWeekOptions(schoolDaysPerWeek),
    [schoolDaysPerWeek],
  )

  const isLegacyOutOfRangeDay = Boolean(initialData && initialData.dayOfWeek > schoolDaysPerWeek)
  const legacyDayLabel = initialData
    ? (DAY_OF_WEEK_LABELS[initialData.dayOfWeek] ?? `Hari ${initialData.dayOfWeek}`)
    : ''

  const initialDayValue = initialData
    ? initialData.dayOfWeek <= schoolDaysPerWeek
      ? String(initialData.dayOfWeek)
      : ''
    : defaultDayOfWeek >= 1 && defaultDayOfWeek <= schoolDaysPerWeek
      ? String(defaultDayOfWeek)
      : '1'

  const form = useForm({
    defaultValues: {
      subjectAssignmentId: initialData?.subjectAssignmentId ?? '',
      dayOfWeek: initialDayValue,
      startTime: initialData?.startTime ?? '07:30',
      endTime: initialData?.endTime ?? '09:00',
    } satisfies ScheduleFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = teachingScheduleSchema.safeParse({
          ...value,
          dayOfWeek: Number(value.dayOfWeek),
        })
        const fields: Record<string, string> = parsed.success
          ? {}
          : mapZodIssuesToFormFields(parsed.error.issues).fields
        const dayNum = Number(value.dayOfWeek)
        if (!fields.dayOfWeek && (dayNum < 1 || dayNum > schoolDaysPerWeek)) {
          fields.dayOfWeek = `Pilih hari sesuai pola masuk sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)})`
        }
        return Object.keys(fields).length > 0 ? { fields } : undefined
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = teachingScheduleSchema.safeParse({
        ...value,
        dayOfWeek: Number(value.dayOfWeek),
      })
      if (!parsed.success || parsed.data.dayOfWeek > schoolDaysPerWeek) {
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
        const message = getErrorMessage(err, 'Gagal menyimpan jadwal mengajar.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      title={initialData ? 'Ubah Jadwal Mengajar' : 'Tambah Jadwal Mengajar'}
      description={
        activeAcademicYear
          ? `Atur hari (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}) dan jam mengajar pada tahun ajaran aktif ${activeAcademicYear.label}.`
          : `Atur hari (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}), jam mulai, dan jam selesai mengajar.`
      }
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
                disabled={assignmentOptions.length === 0}
              >
                {isEditing ? 'Simpan Perubahan' : 'Simpan Jadwal'}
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
            <form.Field name="subjectAssignmentId">
              {(field) => (
                <Select
                  field={field}
                  label="Penugasan Mengajar (Kelas · Mapel · Guru)"
                  options={assignmentOptions}
                  placeholder={
                    assignmentOptions.length === 0
                      ? 'Belum ada penugasan mengajar pada tahun ajaran aktif'
                      : 'Pilih penugasan mengajar...'
                  }
                  disabled={assignmentOptions.length === 0}
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Field name="dayOfWeek">
              {(field) => (
                <Select
                  field={field}
                  label="Hari"
                  options={dayOptions}
                  placeholder="Pilih hari..."
                  helperText={
                    isLegacyOutOfRangeDay
                      ? `Jadwal ini sebelumnya berada di hari ${legacyDayLabel} yang kini nonaktif. Pilih hari antara ${getSchoolDaysRangeLabel(schoolDaysPerWeek)} untuk menyimpannya.`
                      : `Pilihan hari mengikuti pengaturan sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}).`
                  }
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form.Field name="startTime">
                {(field) => (
                  <Input
                    field={field}
                    type="time"
                    label="Jam Mulai"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="endTime">
                {(field) => (
                  <Input
                    field={field}
                    type="time"
                    label="Jam Selesai"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </div>
          </>
        )}
      </form.Subscribe>

      </form>
    </Modal>
  )
}
