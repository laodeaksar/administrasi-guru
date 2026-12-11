import { useForm } from '@tanstack/react-form'
import { AlertCircle, Info, RefreshCw, Save } from 'lucide-react'
import { useState } from 'react'
import { RadioField, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useSchoolSettingsQuery,
  useUpdateGradingSettingsMutation,
} from '@/features/settings/queries/settings-queries'
import { type NavigateBackFn, useBackNavigation } from '@/hooks/use-back-navigation'
import { getErrorMessage } from '@/lib/api-error'
import {
  gradingSettingsSchema,
  REMEDIAL_RULE_OPTIONS,
} from '@/shared/schemas/settings'
import type { RemedialRule, SchoolSettingsDto } from '@/shared/types/settings'

export interface GradingSettingsFormProps {
  returnTo?: string
}

interface GradingFormState {
  minScore: number | ''
  maxScore: number | ''
  passingGrade: number | ''
  enrichmentThreshold: number | ''
  remedialRule: RemedialRule | ''
  remedialMaxScore: number | ''
}

function buildGradingPayload(value: GradingFormState) {
  return {
    minScore: value.minScore === '' ? undefined : value.minScore,
    maxScore: value.maxScore === '' ? undefined : value.maxScore,
    passingGrade: value.passingGrade === '' ? undefined : value.passingGrade,
    enrichmentThreshold: value.enrichmentThreshold === '' ? null : value.enrichmentThreshold,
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
  const { goBack } = useBackNavigation({
    explicitReturnTo: returnTo,
    fallbackTo: '/pengaturan',
  })
  const { data: settings, isLoading, isError, error, refetch } = useSchoolSettingsQuery()

  const handleBack = () => {
    void goBack()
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
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => void refetch()}>
              Coba Muat Ulang
            </Button>
          }
        />
      ) : (
        <GradingSettingsFormContent
          key={settings.updatedAt ?? 'empty'}
          settings={settings}
          onBack={goBack}
        />
      )}
    </div>
  )
}

function GradingSettingsFormContent({
  settings,
  onBack,
}: {
  settings: SchoolSettingsDto
  onBack: NavigateBackFn
}) {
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
      enrichmentThreshold: settings.enrichmentThreshold ?? ('' as number | ''),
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
        await onBack({ replace: true })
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
                    <Input
                      type="number"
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
                    <Input
                      type="number"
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <form.Field name="passingGrade">
                  {(field) => (
                    <Input
                      type="number"
                      field={field}
                      label="Batas Ketuntasan"
                      placeholder="Contoh: 75"
                      helperText="Nilai minimal siswa agar dinyatakan tuntas (di bawah ini masuk daftar Remedial)."
                      min={0}
                      max={1000}
                      step="any"
                      required
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>

                <form.Field name="enrichmentThreshold">
                  {(field) => (
                    <Input
                      type="number"
                      field={field}
                      label="Ambang Nilai Pengayaan"
                      placeholder="Contoh: 85"
                      helperText="Nilai minimal siswa untuk masuk daftar Pengayaan pada menu Analisis Soal (kosongkan bila belum ditetapkan)."
                      min={0}
                      max={1000}
                      step="any"
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>
              </div>

              <form.Field name="remedialRule">
                {(field) => (
                  <RadioField
                    field={field}
                    label="Aturan Nilai Remedial"
                    options={REMEDIAL_RULE_OPTIONS}
                    required
                    validatorHint="Pilih salah satu aturan nilai remedial"
                    showErrorAlways={hasSubmitted}
                    onValueChange={(value) => {
                      if (value !== 'batas_maksimal') {
                        form.setFieldValue('remedialMaxScore', '')
                      }
                    }}
                  />
                )}
              </form.Field>

              <form.Subscribe selector={(state) => state.values.remedialRule}>
                {(remedialRule) =>
                  remedialRule === 'batas_maksimal' ? (
                    <form.Field name="remedialMaxScore">
                      {(field) => (
                        <Input
                          type="number"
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
          <Button variant="outline" onClick={() => void onBack()}>
            Batal
          </Button>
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
