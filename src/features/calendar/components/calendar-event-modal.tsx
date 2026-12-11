import { useForm } from '@tanstack/react-form'
import { AlertCircle, CalendarX2, Info, Save } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { SubmitButton, TextareaField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import {
  useCreateCalendarEventMutation,
  useUpdateCalendarEventMutation,
} from '@/features/calendar/queries/calendar-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  type AcademicCalendarEventType,
  CALENDAR_EVENT_DESCRIPTIONS,
  CALENDAR_EVENT_OPTIONS,
  CALENDAR_EVENT_TYPES,
  isHolidayCalendarType,
} from '@/shared/constants/calendar'
import { academicCalendarPayloadSchema } from '@/shared/schemas/calendar'
import type {
  AcademicCalendarEventDto,
  CalendarAcademicYearOptionDto,
} from '@/shared/types/calendar'

export interface CalendarEventModalProps {
  open: boolean
  initialData: AcademicCalendarEventDto | null
  academicYears: CalendarAcademicYearOptionDto[]
  defaultAcademicYearId: string
  onClose: () => void
}

interface CalendarEventFormState {
  academicYearId: string
  startDate: string
  endDate: string
  type: string
  description: string
}

function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Modal tambah & ubah agenda Kalender Akademik (khusus Admin)
export function CalendarEventModal({
  open,
  initialData,
  academicYears,
  defaultAcademicYearId,
  onClose,
}: CalendarEventModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Ubah Agenda Kalender' : 'Tambah Agenda Kalender'}
      description="Isi tanggal atau rentang tanggal, jenis agenda, dan keterangan hari libur atau kegiatan non-belajar."
      size="md"
    >
      {open ? (
        <CalendarEventModalBody
          key={initialData?.id ?? `create-${defaultAcademicYearId}`}
          initialData={initialData}
          academicYears={academicYears}
          defaultAcademicYearId={defaultAcademicYearId}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function CalendarEventModalBody({
  initialData,
  academicYears,
  defaultAcademicYearId,
  onClose,
}: Omit<CalendarEventModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateCalendarEventMutation()
  const updateMutation = useUpdateCalendarEventMutation()
  const [serverError, setServerError] = useState<string | null>(null)
  const isEditing = Boolean(initialData)
  const isPending = createMutation.isPending || updateMutation.isPending

  const academicYearOptions = useMemo(
    () =>
      academicYears.map((item) => ({
        value: item.id,
        label: item.isActive ? `${item.label} (Aktif)` : item.label,
      })),
    [academicYears],
  )

  const eventTypeOptions = useMemo(
    () =>
      CALENDAR_EVENT_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    [],
  )

  const todayIso = getTodayIsoDate()
  const defaultValues: CalendarEventFormState = {
    academicYearId: initialData?.academicYearId ?? defaultAcademicYearId,
    startDate: initialData?.startDate ?? todayIso,
    endDate: initialData?.endDate ?? todayIso,
    type: initialData?.type ?? CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY,
    description: initialData?.description ?? '',
  }

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = academicCalendarPayloadSchema.safeParse(value)
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof CalendarEventFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof CalendarEventFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = academicCalendarPayloadSchema.safeParse(value)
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
        const message = getErrorMessage(err, 'Gagal menyimpan agenda kalender akademik.')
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
            <form.Field name="academicYearId">
              {(field) => (
                <Select
                  field={field}
                  label="Tahun Ajaran & Semester"
                  options={academicYearOptions}
                  placeholder="Pilih tahun ajaran..."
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
                    field={{
                      name: field.name,
                      state: field.state,
                      handleBlur: field.handleBlur,
                      handleChange: (nextStartDate: string) => {
                        const prevStartDate = field.state.value
                        field.handleChange(nextStartDate)
                        // Jika tanggal selesai sebelumnya sama dengan tanggal mulai (mode 1 hari) atau lebih kecil, ikutkan otomatis
                        const currentEndDate = form.getFieldValue('endDate')
                        if (
                          nextStartDate &&
                          (!currentEndDate ||
                            currentEndDate === prevStartDate ||
                            currentEndDate < nextStartDate)
                        ) {
                          form.setFieldValue('endDate', nextStartDate)
                        }
                      },
                    }}
                    label="Tanggal Mulai"
                    required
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
                    helperText="Samakan dengan tanggal mulai jika hanya 1 hari."
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </div>

            <form.Field name="type">
              {(field) => (
                <Select
                  field={field}
                  label="Jenis Agenda"
                  options={eventTypeOptions}
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <form.Subscribe selector={(state) => state.values.type}>
              {(selectedType) => {
                const typed = (
                  selectedType in CALENDAR_EVENT_DESCRIPTIONS
                    ? selectedType
                    : CALENDAR_EVENT_TYPES.NATIONAL_HOLIDAY
                ) as AcademicCalendarEventType
                const isHoliday = isHolidayCalendarType(typed)

                return (
                  <div
                    className={`flex items-start gap-2 rounded-field border px-3 py-2.5 text-xs leading-relaxed ${
                      isHoliday
                        ? 'border-warning/40 bg-warning/10 text-base-content'
                        : 'border-info/35 bg-info/10 text-base-content'
                    }`}
                  >
                    {isHoliday ? (
                      <CalendarX2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
                    ) : (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-info" aria-hidden="true" />
                    )}
                    <span>{CALENDAR_EVENT_DESCRIPTIONS[typed]}</span>
                  </div>
                )
              }}
            </form.Subscribe>

            <form.Field name="description">
              {(field) => (
                <TextareaField
                  field={field}
                  label="Keterangan"
                  placeholder="Contoh: Hari Kemerdekaan RI, Libur Akhir Semester Ganjil, atau Kegiatan Pembagian Rapor"
                  rows={3}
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
              {isEditing ? 'Simpan Perubahan' : 'Simpan Agenda'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
