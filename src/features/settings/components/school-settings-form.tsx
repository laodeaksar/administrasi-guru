import { useForm } from '@tanstack/react-form'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, RefreshCw, Save } from 'lucide-react'
import { useState } from 'react'
import { SelectField, SubmitButton, TextField } from '@/components/form'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useSchoolSettingsQuery,
  useUpdateSchoolIdentityMutation,
} from '@/features/settings/queries/settings-queries'
import { getErrorMessage } from '@/lib/api-error'
import { EDUCATION_LEVEL_OPTIONS, schoolIdentitySchema } from '@/shared/schemas/settings'
import { sanitizeRedirectPath } from '@/shared/types/auth'
import type { SchoolSettingsDto } from '@/shared/types/settings'

export interface SchoolSettingsFormProps {
  returnTo?: string
}

// Halaman pengaturan identitas sekolah: nama sekolah dan jenjang pendidikan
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
        description="Atur nama sekolah dan jenjang pendidikan yang tampil pada aplikasi."
        onBack={handleBack}
      />

      {isLoading ? (
        <div className="max-w-2xl">
          <LoadingState variant="form" rows={2} label="Memuat pengaturan identitas sekolah..." />
        </div>
      ) : isError || !settings ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat identitas sekolah"
          description={getErrorMessage(error, 'Data identitas sekolah belum dapat diambil.')}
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
        <SchoolSettingsFormContent
          key={settings.updatedAt ?? 'initial'}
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
    },
    validators: {
      onSubmit: schoolIdentitySchema,
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      try {
        const result = await updateMutation.mutateAsync({
          schoolName: value.schoolName.trim(),
          educationLevel: value.educationLevel.trim(),
        })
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
            </>
          )}
        </form.Subscribe>

        <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => void navigate({ to: backTarget })}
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
