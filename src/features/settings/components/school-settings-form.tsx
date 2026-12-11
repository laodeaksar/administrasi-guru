import { useForm } from '@tanstack/react-form'
import { AlertCircle, AlertTriangle, Info, RefreshCw, Save } from 'lucide-react'
import { useState } from 'react'
import { RadioField, SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import {
  useSchoolSettingsQuery,
  useUpdateSchoolIdentityMutation,
} from '@/features/settings/queries/settings-queries'
import { type NavigateBackFn, useBackNavigation } from '@/hooks/use-back-navigation'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  normalizeSchoolDaysPerWeek,
  SCHOOL_DAYS_PER_WEEK_OPTIONS,
} from '@/shared/constants/calendar'
import { EDUCATION_LEVEL_OPTIONS, schoolIdentitySchema } from '@/shared/schemas/settings'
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
          onBack={goBack}
        />
      )}
    </div>
  )
}

function SchoolSettingsFormContent({
  settings,
  onBack,
}: {
  settings: SchoolSettingsDto
  onBack: NavigateBackFn
}) {
  const toast = useToast()
  const confirm = useConfirm()
  const updateMutation = useUpdateSchoolIdentityMutation()
  const [serverError, setServerError] = useState<string | null>(null)

  const currentSchoolDays = normalizeSchoolDaysPerWeek(settings.schoolDaysPerWeek)
  const saturdayScheduleCount = settings.schoolDaysImpact?.saturdayScheduleCount ?? 0
  const activeAcademicYearLabel = settings.schoolDaysImpact?.activeAcademicYearLabel ?? null

  const form = useForm({
    defaultValues: {
      schoolName: settings.schoolName ?? '',
      educationLevel: settings.educationLevel ?? '',
      schoolDaysPerWeek: String(currentSchoolDays) as '5' | '6',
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

      // Konfirmasi khusus saat berpindah dari 6 hari ke 5 hari sementara masih ada jadwal hari Sabtu pada tahun ajaran aktif
      if (
        currentSchoolDays === 6 &&
        parsed.data.schoolDaysPerWeek === 5 &&
        saturdayScheduleCount > 0
      ) {
        const yearSuffix = activeAcademicYearLabel ? ` (${activeAcademicYearLabel})` : ''
        const accepted = await confirm({
          variant: 'warning',
          title: 'Pindah ke Pola 5 Hari Masuk Sekolah?',
          description: `Terdapat ${saturdayScheduleCount} jadwal mengajar pada hari Sabtu di tahun ajaran aktif${yearSuffix}. Jadwal tersebut tidak akan dihapus, melainkan ditandai Nonaktif dan dapat dipindahkan ke Senin–Jumat atau dihapus di halaman Jadwal Mengajar.`,
          confirmLabel: 'Ya, Simpan Pola 5 Hari',
          cancelLabel: 'Batal',
        })
        if (!accepted) {
          return
        }
      }

      try {
        const result = await updateMutation.mutateAsync(parsed.data)
        toast.success(result.message, 'Tersimpan')
        await onBack({ replace: true })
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
                  <Input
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
                  <Select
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
                    helperText="Pengaturan ini berlaku untuk seluruh sekolah dan otomatis menyesuaikan Kalender Akademik, minggu efektif Prota/Prosem, pilihan hari Jadwal Mengajar, serta jadwal aktif di Dasbor."
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              {saturdayScheduleCount > 0 ? (
                <form.Subscribe selector={(state) => state.values.schoolDaysPerWeek}>
                  {(selectedDays) => {
                    const yearSuffix = activeAcademicYearLabel
                      ? ` (${activeAcademicYearLabel})`
                      : ''
                    if (selectedDays === '5') {
                      return (
                        <div
                          role="status"
                          className="flex items-start gap-2.5 rounded-field border border-warning/45 bg-warning/10 px-3.5 py-3 text-xs text-base-content"
                        >
                          <AlertTriangle
                            className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                            aria-hidden="true"
                          />
                          <p className="leading-relaxed">
                            {currentSchoolDays === 6 ? (
                              <>
                                Terdapat{' '}
                                <span className="font-semibold tabular-nums">
                                  {saturdayScheduleCount} jadwal
                                </span>{' '}
                                di hari Sabtu pada tahun ajaran aktif{yearSuffix}. Saat disimpan ke
                                pola 5 hari, jadwal tersebut tidak dihapus melainkan ditandai{' '}
                                <span className="font-semibold">Nonaktif</span> di Jadwal Mengajar.
                              </>
                            ) : (
                              <>
                                Saat ini masih terdapat{' '}
                                <span className="font-semibold tabular-nums">
                                  {saturdayScheduleCount} jadwal lama
                                </span>{' '}
                                di hari Sabtu pada tahun ajaran aktif{yearSuffix} yang berstatus{' '}
                                <span className="font-semibold">Nonaktif</span>. Anda dapat
                                memindahkan atau menghapusnya di halaman Jadwal Mengajar.
                              </>
                            )}
                          </p>
                        </div>
                      )
                    }

                    if (currentSchoolDays === 5 && selectedDays === '6') {
                      return (
                        <div
                          role="status"
                          className="flex items-start gap-2.5 rounded-field border border-info/35 bg-info/10 px-3.5 py-3 text-xs text-base-content"
                        >
                          <Info
                            className="mt-0.5 h-4 w-4 shrink-0 text-info"
                            aria-hidden="true"
                          />
                          <p className="leading-relaxed">
                            Sebanyak{' '}
                            <span className="font-semibold tabular-nums">
                              {saturdayScheduleCount} jadwal hari Sabtu
                            </span>{' '}
                            pada tahun ajaran aktif{yearSuffix} yang sebelumnya berstatus Nonaktif
                            akan otomatis aktif kembali setelah disimpan ke pola 6 hari.
                          </p>
                        </div>
                      )
                    }

                    return null
                  }}
                </form.Subscribe>
              ) : null}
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
