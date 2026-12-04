import { useForm } from '@tanstack/react-form'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Info, RefreshCw, Save } from 'lucide-react'
import { useState } from 'react'
import { extractFieldError, FieldError, NumberField, SubmitButton } from '@/components/form'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useSchoolSettingsQuery,
  useUpdateGradingSettingsMutation,
} from '@/features/settings/queries/settings-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  gradingSettingsSchema,
  REMEDIAL_RULE_OPTIONS,
} from '@/shared/schemas/settings'
import { sanitizeRedirectPath } from '@/shared/types/auth'
import type { RemedialRule, SchoolSettingsDto } from '@/shared/types/settings'

export interface GradingSettingsFormProps {
  returnTo?: string
}

interface GradingFormState {
  minScore: number | ''
  maxScore: number | ''
  passingGrade: number | ''
  remedialRule: RemedialRule | ''
  remedialMaxScore: number | ''
}

function buildGradingPayload(value: GradingFormState) {
  return {
    minScore: value.minScore === '' ? undefined : value.minScore,
    maxScore: value.maxScore === '' ? undefined : value.maxScore,
    passingGrade: value.passingGrade === '' ? undefined : value.passingGrade,
    remedialRule: value.remedialRule === '' ? undefined : value.remedialRule,
    remedialMaxScore:
      value.remedialRule === 'batas_maksimal'
        ? value.remedialMaxScore === ''
          ? null
          : value.remedialMaxScore
        : null,
  }
}

// Halaman pengaturan penilaian: rentang nilai, batas ketuntasan, dan aturan remedial (tanpa nilai bawaan)
export function GradingSettingsForm({ returnTo }: GradingSettingsFormProps) {
  const navigate = useNavigate()
  const backTarget = sanitizeRedirectPath(returnTo, '/pengaturan')
  const { data: settings, isLoading, isError, error, refetch } = useSchoolSettingsQuery()

  const handleBack = () => {
    void navigate({ href: backTarget })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Penilaian"
        description="Tetapkan rentang nilai, batas ketuntasan, dan aturan nilai remedial sesuai kebijakan sekolah."
        onBack={handleBack}
      />

      {isLoading ? (
        <div className="max-w-2xl">
          <LoadingState variant="form" rows={4} label="Memuat pengaturan penilaian..." />
        </div>
      ) : isError || !settings ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat pengaturan penilaian"
          description={getErrorMessage(error, 'Data pengaturan penilaian belum dapat diambil.')}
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
        <GradingSettingsFormContent
          key={settings.updatedAt ?? 'empty'}
          settings={settings}
          backTarget={backTarget}
        />
      )}
    </div>
  )
}

function GradingSettingsFormContent({
  settings,
  backTarget,
}: {
  settings: SchoolSettingsDto
  backTarget: string
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const updateMutation = useUpdateGradingSettingsMutation()
  const [serverError, setServerError] = useState<string | null>(null)

  const isUnconfigured =
    settings.minScore === null ||
    settings.maxScore === null ||
    settings.passingGrade === null ||
    settings.remedialRule === null

  const form = useForm({
    defaultValues: {
      minScore: settings.minScore ?? ('' as number | ''),
      maxScore: settings.maxScore ?? ('' as number | ''),
      passingGrade: settings.passingGrade ?? ('' as number | ''),
      remedialRule: settings.remedialRule ?? ('' as RemedialRule | ''),
      remedialMaxScore: settings.remedialMaxScore ?? ('' as number | ''),
    } satisfies GradingFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = gradingSettingsSchema.safeParse(buildGradingPayload(value))
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof GradingFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof GradingFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = gradingSettingsSchema.safeParse(buildGradingPayload(value))
      if (!parsed.success) {
        return
      }

      try {
        const result = await updateMutation.mutateAsync(parsed.data)
        toast.success(result.message, 'Tersimpan')
        await navigate({ href: backTarget, replace: true })
      } catch (err) {
        const message = getErrorMessage(err, 'Gagal menyimpan pengaturan penilaian.')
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
            Pengaturan penilaian belum diisi. Aplikasi sengaja tidak memakai angka bawaan agar
            sesuai dengan aturan sekolah Anda.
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
        className="space-y-5"
        noValidate
      >
        <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
          {(hasSubmitted) => (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <form.Field name="minScore">
                  {(field) => (
                    <NumberField
                      field={field}
                      label="Nilai Terendah"
                      placeholder="Contoh: 0"
                      min={0}
                      max={1000}
                      step="any"
                      required
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>

                <form.Field name="maxScore">
                  {(field) => (
                    <NumberField
                      field={field}
                      label="Nilai Tertinggi"
                      placeholder="Contoh: 100"
                      min={1}
                      max={1000}
                      step="any"
                      required
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>
              </div>

              <form.Field name="passingGrade">
                {(field) => (
                  <NumberField
                    field={field}
                    label="Batas Ketuntasan"
                    placeholder="Contoh: 75"
                    helperText="Nilai minimal siswa agar dinyatakan tuntas pada capaian pembelajaran."
                    min={0}
                    max={1000}
                    step="any"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="remedialRule">
                {(field) => {
                  const rawError = extractFieldError(field.state.meta.errors)
                  const errorMessage =
                    hasSubmitted || field.state.meta.isTouched ? rawError : undefined

                  return (
                    <fieldset className="space-y-2.5">
                      <legend className="text-sm font-medium text-base-content">
                        Aturan Nilai Remedial
                        <span className="ml-1 text-error" aria-hidden="true">
                          *
                        </span>
                      </legend>

                      <div className="space-y-2.5">
                        {REMEDIAL_RULE_OPTIONS.map((option) => {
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
                                onChange={() => {
                                  field.handleChange(option.value)
                                  if (option.value !== 'batas_maksimal') {
                                    form.setFieldValue('remedialMaxScore', '')
                                  }
                                }}
                                onBlur={field.handleBlur}
                                className="radio radio-primary radio-sm mt-0.5 shrink-0"
                              />
                              <span className="text-sm leading-relaxed text-base-content">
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

              <form.Subscribe selector={(state) => state.values.remedialRule}>
                {(remedialRule) =>
                  remedialRule === 'batas_maksimal' ? (
                    <form.Field name="remedialMaxScore">
                      {(field) => (
                        <NumberField
                          field={field}
                          label="Nilai Maksimal Remedial"
                          placeholder="Contoh: 75"
                          helperText="Nilai akhir setelah remedial tidak akan melebihi angka ini."
                          min={0}
                          max={1000}
                          step="any"
                          required
                          showErrorAlways={hasSubmitted}
                        />
                      )}
                    </form.Field>
                  ) : null
                }
              </form.Subscribe>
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
