import { useForm } from '@tanstack/react-form'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, RefreshCw, Save } from 'lucide-react'
import { useState } from 'react'
import { RadioField, SelectField, SubmitButton, TextField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useSchoolSettingsQuery,
  useUpdateSchoolIdentityMutation,
} from '@/features/settings/queries/settings-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  normalizeSchoolDaysPerWeek,
  SCHOOL_DAYS_PER_WEEK_OPTIONS,
} from '@/shared/constants/calendar'
import { EDUCATION_LEVEL_OPTIONS, schoolIdentitySchema } from '@/shared/schemas/settings'
import { sanitizeRedirectPath } from '@/shared/types/auth'
import type { SchoolSettingsDto } from '@/shared/types/settings'

export interface SchoolSettingsFormProps {
  returnTo?: string
}

interface SchoolIdentityFormState {
  schoolName: string
  educationLevel: string
  schoolDaysPerWeek: '5' | '6'
}

// Halaman pengaturan identitas sekolah: nama sekolah, jenjang pendidikan, dan pola hari masuk sekolah
export function SchoolSettingsForm({ returnTo }: SchoolSettingsFormProps) {
  const navigate = useNavigate()
  const backTarget = sanitizeRedirectPath(returnTo, '/pengaturan')
  const { data: settings, isLoading, isError, error, refetch } = useSchoolSettingsQuery()

  const handleBack = () => {
    void navigate({ to: backTarget })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Identitas Sekolah"
        description="Atur nama sekolah, jenjang pendidikan, dan pola hari masuk sekolah (5 hari atau 6 hari)."
        onBack={handleBack}
      />

      {isLoading ? (
        <div className="max-w-2xl">
          <LoadingState variant="form" rows={3} label="Memuat pengaturan identitas sekolah..." />
        </div>
      ) : isError || !settings ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat identitas sekolah"
          description={getErrorMessage(error, 'Data identitas sekolah belum dapat diambil.')}
          action={
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => void refetch()}>
              Coba Muat Ulang
            </Button>
          }
        />
      ) : (
        <SchoolSettingsFormContent
          key={`${settings.updatedAt ?? 'initial'}-${settings.schoolDaysPerWeek}`}
          settings={settings}
          backTarget={backTarget}
        />
      )}
    </div>
  )
}

function SchoolSettingsFormContent({
  settings,
  backTarget,
}: {
  settings: SchoolSettingsDto
  backTarget: string
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const updateMutation = useUpdateSchoolIdentityMutation()
  const [serverError, setServerError] = useState<string | null>(null)

  const form = useForm({
    defaultValues: {
      schoolName: settings.schoolName ?? '',
      educationLevel: settings.educationLevel ?? '',
      schoolDaysPerWeek: String(normalizeSchoolDaysPerWeek(settings.schoolDaysPerWeek)) as '5' | '6',
    } satisfies SchoolIdentityFormState,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = schoolIdentitySchema.safeParse({
          schoolName: value.schoolName,
          educationLevel: value.educationLevel,
          schoolDaysPerWeek: Number(value.schoolDaysPerWeek),
        })
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof SchoolIdentityFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof SchoolIdentityFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = schoolIdentitySchema.safeParse({
        schoolName: value.schoolName,
        educationLevel: value.educationLevel,
        schoolDaysPerWeek: Number(value.schoolDaysPerWeek),
      })
      if (!parsed.success) {
        return
      }

      try {
        const result = await updateMutation.mutateAsync(parsed.data)
        toast.success(result.message, 'Tersimpan')
        await navigate({ to: backTarget, replace: true })
      } catch (err) {
        const message = getErrorMessage(err, 'Gagal menyimpan identitas sekolah.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  return (
    <div className="max-w-2xl rounded-box border border-base-300 bg-base-100 p-5 sm:p-6">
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
        className="space-y-4"
        noValidate
      >
        <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
          {(hasSubmitted) => (
            <>
              <form.Field name="schoolName">
                {(field) => (
                  <TextField
                    field={field}
                    label="Nama Sekolah"
                    placeholder="Contoh: SMA Negeri 1 Nusantara"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="educationLevel">
                {(field) => (
                  <SelectField
                    field={field}
                    label="Jenjang Pendidikan"
                    options={EDUCATION_LEVEL_OPTIONS}
                    placeholder="Pilih jenjang pendidikan..."
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="schoolDaysPerWeek">
                {(field) => (
                  <RadioField
                    field={field}
                    label="Hari Masuk Sekolah"
                    options={SCHOOL_DAYS_PER_WEEK_OPTIONS}
                    variant="card"
                    columns={2}
                    helperText="Pengaturan ini otomatis menyesuaikan perhitungan hari efektif Kalender Akademik, minggu efektif Prota/Prosem, dan pilihan hari pada Jadwal Mengajar."
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </>
          )}
        </form.Subscribe>

        <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => void navigate({ to: backTarget })}>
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
