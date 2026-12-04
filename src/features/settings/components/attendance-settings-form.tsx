import { useForm } from '@tanstack/react-form'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Info, RefreshCw, Save } from 'lucide-react'
import { useState } from 'react'
import { extractFieldError, FieldError, SubmitButton } from '@/components/form'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useSchoolSettingsQuery,
  useUpdateAttendanceSettingsMutation,
} from '@/features/settings/queries/settings-queries'
import { getErrorMessage } from '@/lib/api-error'
import { attendanceSettingsSchema } from '@/shared/schemas/settings'
import { sanitizeRedirectPath } from '@/shared/types/auth'
import type { SchoolSettingsDto } from '@/shared/types/settings'

export interface AttendanceSettingsFormProps {
  returnTo?: string
}

type BooleanChoice = '' | 'true' | 'false'

interface AttendanceFormState {
  sickCountsAsPresent: BooleanChoice
  excusedCountsAsPresent: BooleanChoice
}

function toChoice(value: boolean | null): BooleanChoice {
  if (value === true) return 'true'
  if (value === false) return 'false'
  return ''
}

function toOptionalBoolean(value: BooleanChoice): boolean | undefined {
  if (value === 'true') return true
  if (value === 'false') return false
  return undefined
}

const ATTENDANCE_CHOICE_OPTIONS: ReadonlyArray<{ value: 'true' | 'false'; label: string }> = [
  { value: 'true', label: 'Ya, dihitung hadir dalam persentase kehadiran' },
  { value: 'false', label: 'Tidak dihitung hadir' },
]

// Halaman pengaturan presensi: menentukan apakah status Sakit dan Izin dihitung hadir (tanpa nilai bawaan)
export function AttendanceSettingsForm({ returnTo }: AttendanceSettingsFormProps) {
  const navigate = useNavigate()
  const backTarget = sanitizeRedirectPath(returnTo, '/pengaturan')
  const { data: settings, isLoading, isError, error, refetch } = useSchoolSettingsQuery()

  const handleBack = () => {
    void navigate({ href: backTarget })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Presensi"
        description="Tentukan bagaimana status Sakit dan Izin dihitung pada rekap kehadiran siswa."
        onBack={handleBack}
      />

      {isLoading ? (
        <div className="max-w-2xl">
          <LoadingState variant="form" rows={2} label="Memuat pengaturan presensi..." />
        </div>
      ) : isError || !settings ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat pengaturan presensi"
          description={getErrorMessage(error, 'Data pengaturan presensi belum dapat diambil.')}
          action={
            <button
              type="button"
              onClick={() => void refetch()}
              className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Muat Ulang</span>
            </button>
          }
        />
      ) : (
        <AttendanceSettingsFormContent
          key={settings.updatedAt ?? 'empty'}
          settings={settings}
          backTarget={backTarget}
        />
      )}
    </div>
  )
}

function AttendanceSettingsFormContent({
  settings,
  backTarget,
}: {
  settings: SchoolSettingsDto
  backTarget: string
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const updateMutation = useUpdateAttendanceSettingsMutation()
  const [serverError, setServerError] = useState<string | null>(null)

  const isUnconfigured =
    settings.sickCountsAsPresent === null || settings.excusedCountsAsPresent === null

  const form = useForm({
    defaultValues: {
      sickCountsAsPresent: toChoice(settings.sickCountsAsPresent),
      excusedCountsAsPresent: toChoice(settings.excusedCountsAsPresent),
    } satisfies AttendanceFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = attendanceSettingsSchema.safeParse({
          sickCountsAsPresent: toOptionalBoolean(value.sickCountsAsPresent),
          excusedCountsAsPresent: toOptionalBoolean(value.excusedCountsAsPresent),
        })
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof AttendanceFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof AttendanceFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = attendanceSettingsSchema.safeParse({
        sickCountsAsPresent: toOptionalBoolean(value.sickCountsAsPresent),
        excusedCountsAsPresent: toOptionalBoolean(value.excusedCountsAsPresent),
      })
      if (!parsed.success) {
        return
      }

      try {
        const result = await updateMutation.mutateAsync(parsed.data)
        toast.success(result.message, 'Tersimpan')
        await navigate({ href: backTarget, replace: true })
      } catch (err) {
        const message = getErrorMessage(err, 'Gagal menyimpan pengaturan presensi.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  return (
    <div className="max-w-2xl rounded-box border border-base-300 bg-base-100 p-5 sm:p-6">
      {isUnconfigured ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-2.5 rounded-field border border-info/30 bg-info/10 px-3.5 py-3 text-sm text-base-content"
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
          <span>
            Aturan presensi belum ditetapkan. Silakan pilih aturan untuk status Sakit dan Izin sesuai
            ketentuan sekolah Anda.
          </span>
        </div>
      ) : null}

      {serverError ? (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
        className="space-y-6"
        noValidate
      >
        <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
          {(hasSubmitted) => (
            <>
              <form.Field name="sickCountsAsPresent">
                {(field) => {
                  const rawError = extractFieldError(field.state.meta.errors)
                  const errorMessage =
                    hasSubmitted || field.state.meta.isTouched ? rawError : undefined

                  return (
                    <fieldset className="space-y-2.5">
                      <legend className="text-sm font-medium text-base-content">
                        Apakah status <span className="font-semibold">Sakit (S)</span> dihitung hadir?
                        <span className="ml-1 text-error" aria-hidden="true">
                          *
                        </span>
                      </legend>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {ATTENDANCE_CHOICE_OPTIONS.map((option) => {
                          const checked = field.state.value === option.value
                          return (
                            <label
                              key={option.value}
                              className={`flex cursor-pointer items-start gap-3 rounded-field border p-3.5 transition-colors ${
                                checked
                                  ? 'border-primary bg-primary/5'
                                  : errorMessage
                                    ? 'border-error/60 bg-base-100 hover:bg-base-200/40'
                                    : 'border-base-300 bg-base-100 hover:bg-base-200/40'
                              }`}
                            >
                              <input
                                type="radio"
                                name={field.name}
                                value={option.value}
                                checked={checked}
                                onChange={() => field.handleChange(option.value)}
                                onBlur={field.handleBlur}
                                className="radio radio-primary radio-sm mt-0.5 shrink-0"
                              />
                              <span className="text-sm leading-snug text-base-content">
                                {option.label}
                              </span>
                            </label>
                          )
                        })}
                      </div>

                      {errorMessage ? <FieldError message={errorMessage} /> : null}
                    </fieldset>
                  )
                }}
              </form.Field>

              <form.Field name="excusedCountsAsPresent">
                {(field) => {
                  const rawError = extractFieldError(field.state.meta.errors)
                  const errorMessage =
                    hasSubmitted || field.state.meta.isTouched ? rawError : undefined

                  return (
                    <fieldset className="space-y-2.5">
                      <legend className="text-sm font-medium text-base-content">
                        Apakah status <span className="font-semibold">Izin (I)</span> dihitung hadir?
                        <span className="ml-1 text-error" aria-hidden="true">
                          *
                        </span>
                      </legend>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {ATTENDANCE_CHOICE_OPTIONS.map((option) => {
                          const checked = field.state.value === option.value
                          return (
                            <label
                              key={option.value}
                              className={`flex cursor-pointer items-start gap-3 rounded-field border p-3.5 transition-colors ${
                                checked
                                  ? 'border-primary bg-primary/5'
                                  : errorMessage
                                    ? 'border-error/60 bg-base-100 hover:bg-base-200/40'
                                    : 'border-base-300 bg-base-100 hover:bg-base-200/40'
                              }`}
                            >
                              <input
                                type="radio"
                                name={field.name}
                                value={option.value}
                                checked={checked}
                                onChange={() => field.handleChange(option.value)}
                                onBlur={field.handleBlur}
                                className="radio radio-primary radio-sm mt-0.5 shrink-0"
                              />
                              <span className="text-sm leading-snug text-base-content">
                                {option.label}
                              </span>
                            </label>
                          )
                        })}
                      </div>

                      {errorMessage ? <FieldError message={errorMessage} /> : null}
                    </fieldset>
                  )
                }}
              </form.Field>
            </>
          )}
        </form.Subscribe>

        <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => void navigate({ href: backTarget })}
            className="btn btn-outline min-h-11 border-base-300 text-base-content sm:min-h-10"
          >
            Batal
          </button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <SubmitButton
                isSubmitting={isSubmitting || updateMutation.isPending}
                loadingLabel="Menyimpan..."
                icon={Save}
              >
                Simpan Pengaturan
              </SubmitButton>
            )}
          </form.Subscribe>
        </div>
      </form>
    </div>
  )
}
