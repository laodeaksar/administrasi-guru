import { useNavigate } from '@tanstack/react-router'
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  FileType2,
  HardDrive,
  Info,
  RefreshCw,
  Save,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useSchoolSettingsQuery,
  useUpdateUploadSettingsMutation,
} from '@/features/settings/queries/settings-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  buildFormatsSummaryFromFormatGroups,
  MATERIAL_STORAGE_PROVIDER_LABELS,
  MAX_UPLOAD_FILE_SIZE_MB,
  normalizeUploadFormatGroups,
  UPLOAD_FORMAT_GROUPS,
  UPLOAD_MAX_SIZE_MB_OPTIONS,
  type UploadFormatGroupKey,
  type UploadProviderPreference,
} from '@/shared/constants/material'
import { uploadSettingsSchema } from '@/shared/schemas/settings'
import { sanitizeRedirectPath } from '@/shared/types/auth'
import type { SchoolSettingsDto } from '@/shared/types/settings'

export interface UploadSettingsFormProps {
  returnTo?: string
}

interface ProviderOptionCard {
  value: UploadProviderPreference
  title: string
  description: string
}

const PROVIDER_OPTIONS: ReadonlyArray<ProviderOptionCard> = [
  {
    value: 'auto',
    title: 'Otomatis (Ikuti Pengaturan Server)',
    description:
      'Memilih penyedia penyimpanan yang aktif di server secara otomatis (prioritas sesuai pengaturan server).',
  },
  {
    value: 'supabase',
    title: 'Supabase Storage',
    description: 'Menyimpan file unggahan baru di layanan Supabase Storage (paket gratis).',
  },
  {
    value: 'r2',
    title: 'Cloudflare R2',
    description: 'Menyimpan file unggahan baru di layanan Cloudflare R2 (paket gratis).',
  },
]

// Halaman Pengaturan Unggah File (/pengaturan/unggah-file) khusus Admin
export function UploadSettingsForm({ returnTo }: UploadSettingsFormProps) {
  const navigate = useNavigate()
  const backTarget = sanitizeRedirectPath(returnTo, '/pengaturan')
  const { data: settings, isLoading, isError, error, refetch } = useSchoolSettingsQuery()

  const handleBack = () => {
    void navigate({ href: backTarget })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pengaturan Unggah File"
        description="Atur kebijakan unggah file secara seragam untuk Bank Materi Ajar dan Perangkat Ajar."
        onBack={handleBack}
      />

      {isLoading ? (
        <div className="max-w-3xl">
          <LoadingState variant="form" rows={4} label="Memuat pengaturan unggah file..." />
        </div>
      ) : isError || !settings ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat pengaturan unggah file"
          description={getErrorMessage(error, 'Data pengaturan unggah file belum dapat diambil.')}
          action={
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => void refetch()}>
              Coba Muat Ulang
            </Button>
          }
        />
      ) : (
        <UploadSettingsFormContent
          key={settings.updatedAt ?? 'default-upload-settings'}
          settings={settings}
          backTarget={backTarget}
        />
      )}
    </div>
  )
}

function UploadSettingsFormContent({
  settings,
  backTarget,
}: {
  settings: SchoolSettingsDto
  backTarget: string
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const updateMutation = useUpdateUploadSettingsMutation()

  const storageStatus = settings.uploadStorageStatus
  const supabaseReady = storageStatus?.supabaseConfigured ?? false
  const r2Ready = storageStatus?.r2Configured ?? false
  const anyServerStorageReady = supabaseReady || r2Ready

  const initialUploadEnabled =
    settings.uploadEnabled !== null ? settings.uploadEnabled : anyServerStorageReady
  const initialProvider: UploadProviderPreference = settings.uploadProvider ?? 'auto'
  const initialMaxSizeMb =
    settings.uploadMaxSizeMb ?? storageStatus?.effectiveMaxSizeMb ?? MAX_UPLOAD_FILE_SIZE_MB
  const initialFormats: UploadFormatGroupKey[] = normalizeUploadFormatGroups(
    settings.uploadAllowedFormats ?? storageStatus?.effectiveAllowedFormats,
  )

  const [uploadEnabled, setUploadEnabled] = useState<boolean>(initialUploadEnabled)
  const [uploadProvider, setUploadProvider] = useState<UploadProviderPreference>(initialProvider)
  const [uploadMaxSizeMb, setUploadMaxSizeMb] = useState<number>(initialMaxSizeMb)
  const [uploadAllowedFormats, setUploadAllowedFormats] =
    useState<UploadFormatGroupKey[]>(initialFormats)

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)

  const isProviderAvailable = (provider: UploadProviderPreference): boolean => {
    if (provider === 'auto') return anyServerStorageReady
    if (provider === 'supabase') return supabaseReady
    return r2Ready
  }

  const handleToggleFormat = (key: UploadFormatGroupKey) => {
    setUploadAllowedFormats((prev) => {
      const exists = prev.includes(key)
      const next = exists ? prev.filter((item) => item !== key) : [...prev, key]
      return UPLOAD_FORMAT_GROUPS.filter((g) => next.includes(g.key)).map((g) => g.key)
    })
    if (fieldErrors.uploadAllowedFormats) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next.uploadAllowedFormats
        return next
      })
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError(null)

    const parsed = uploadSettingsSchema.safeParse({
      uploadEnabled,
      uploadProvider,
      uploadMaxSizeMb,
      uploadAllowedFormats,
    })

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form')
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message
        }
      }
      setFieldErrors(nextErrors)
      toast.error('Periksa kembali isian pengaturan unggah file.', 'Periksa Isian')
      return
    }

    // Validasi ringan di layar bila Admin mengaktifkan unggah pada penyedia yang belum siap
    if (parsed.data.uploadEnabled && !isProviderAvailable(parsed.data.uploadProvider)) {
      const message = !anyServerStorageReady
        ? 'Belum ada layanan penyimpanan file (Supabase Storage atau Cloudflare R2) yang terpasang di server.'
        : `Penyedia ${parsed.data.uploadProvider === 'supabase' ? 'Supabase Storage' : 'Cloudflare R2'} belum terpasang di server. Pilih penyedia yang berstatus Tersedia.`
      setServerError(message)
      toast.error(message, 'Penyedia Belum Tersedia')
      return
    }

    setFieldErrors({})

    try {
      const result = await updateMutation.mutateAsync(parsed.data)
      toast.success(result.message, 'Tersimpan')
      await navigate({ href: backTarget, replace: true })
    } catch (err) {
      const message = getErrorMessage(err, 'Gagal menyimpan pengaturan unggah file.')
      setServerError(message)
      toast.error(message, 'Gagal')
    }
  }

  const formatsSummary = buildFormatsSummaryFromFormatGroups(uploadAllowedFormats)

  return (
    <div className="max-w-3xl space-y-5">
      {/* Status Kesiapan Penyimpanan di Server (hanya status, tanpa menampilkan kunci rahasia) */}
      <section className="rounded-box border border-base-300 bg-base-100 p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="h-4 w-4 text-primary" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-base-content">
              Status Penyimpanan di Server
            </h2>
          </div>
          {storageStatus ? (
            <Badge
              variant={storageStatus.effectiveUploadEnabled ? 'success' : 'neutral'}
              size="sm"
            >
              {storageStatus.effectiveUploadEnabled
                ? `Aktif: ${MATERIAL_STORAGE_PROVIDER_LABELS[storageStatus.effectiveProvider]}`
                : 'Unggah File Baru Nonaktif'}
            </Badge>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/35 px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-base-content">Supabase Storage</p>
              <p className="text-xs text-base-content/65">Paket gratis (hingga 1 GB)</p>
            </div>
            <Badge variant={supabaseReady ? 'success' : 'neutral'} size="sm">
              {supabaseReady ? 'Tersedia' : 'Belum Dikonfigurasi'}
            </Badge>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/35 px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-base-content">Cloudflare R2</p>
              <p className="text-xs text-base-content/65">Paket gratis (hingga 10 GB)</p>
            </div>
            <Badge variant={r2Ready ? 'success' : 'neutral'} size="sm">
              {r2Ready ? 'Tersedia' : 'Belum Dikonfigurasi'}
            </Badge>
          </div>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-field border border-info/30 bg-info/10 px-3 py-2.5 text-xs text-base-content">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
          <span>
            Demi keamanan, kunci akses layanan penyimpanan hanya diatur pada pengaturan lingkungan
            server (<em>environment variables</em>) dan tidak pernah ditampilkan atau disimpan di
            halaman ini.
          </span>
        </div>
      </section>

      {/* Form Kebijakan Unggah File */}
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-6 rounded-box border border-base-300 bg-base-100 p-5 sm:p-6"
        noValidate
      >
        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-field border border-error/35 bg-error/10 px-3.5 py-3 text-sm text-error"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        {/* 1. Sakelar Aktif/Nonaktif Unggah File */}
        <div className="space-y-2.5">
          <label
            htmlFor="upload-enabled-toggle"
            className="flex cursor-pointer items-start justify-between gap-4 rounded-field border border-base-300 bg-base-200/30 p-4 transition-colors hover:border-primary/40"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {uploadEnabled ? (
                  <UploadCloud className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : (
                  <CloudOff className="h-4 w-4 text-base-content/55" aria-hidden="true" />
                )}
                <span className="text-sm font-semibold text-base-content">
                  Aktifkan Unggah File Baru
                </span>
              </div>
              <p className="text-xs leading-relaxed text-base-content/70">
                Berlaku seragam untuk <strong>Bank Materi Ajar</strong> dan{' '}
                <strong>Perangkat Ajar</strong>. Jika dimatikan, guru tidak dapat mengunggah file
                baru (tetap dapat menyimpan tautan online), sedangkan file yang sudah pernah
                diunggah <strong>tetap bisa diunduh</strong>.
              </p>
            </div>
            <input
              id="upload-enabled-toggle"
              type="checkbox"
              checked={uploadEnabled}
              disabled={updateMutation.isPending}
              onChange={(event) => {
                setUploadEnabled(event.target.checked)
                setServerError(null)
              }}
              className="toggle toggle-primary mt-0.5 shrink-0"
            />
          </label>

          {!anyServerStorageReady && uploadEnabled ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-field border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-xs text-base-content"
            >
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <span>
                Saat ini belum ada penyedia penyimpanan yang dikonfigurasi di server. Nonaktifkan
                sakelar di atas atau pasang pengaturan Supabase Storage / Cloudflare R2 di server
                terlebih dahulu sebelum mengaktifkan unggah file.
              </span>
            </div>
          ) : null}
        </div>

        {/* 2. Pilihan Penyedia Penyimpanan */}
        <fieldset className="space-y-2.5 border-t border-base-300 pt-5">
          <legend className="text-sm font-semibold text-base-content">
            Penyedia Penyimpanan Server
          </legend>
          <p className="text-xs text-base-content/65">
            Pilih layanan penyimpanan untuk file baru. Mengganti penyedia tidak mengganggu file lama
            yang sudah tersimpan.
          </p>

          <div className="space-y-2">
            {PROVIDER_OPTIONS.map((option) => {
              const selected = uploadProvider === option.value
              const available = isProviderAvailable(option.value)
              const disabledOption =
                updateMutation.isPending || (uploadEnabled && !available && option.value !== 'auto')

              return (
                <label
                  key={option.value}
                  className={`flex items-start gap-3 rounded-field border p-3.5 transition-colors ${
                    disabledOption
                      ? 'cursor-not-allowed border-base-300 bg-base-200/35 opacity-60'
                      : selected
                        ? 'cursor-pointer border-primary bg-primary/10'
                        : 'cursor-pointer border-base-300 bg-base-100 hover:bg-base-200/50'
                  }`}
                >
                  <input
                    type="radio"
                    name="uploadProvider"
                    value={option.value}
                    checked={selected}
                    disabled={disabledOption}
                    onChange={() => {
                      setUploadProvider(option.value)
                      setServerError(null)
                    }}
                    className="radio radio-primary radio-sm mt-0.5 shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-base-content">{option.title}</span>
                      {option.value !== 'auto' ? (
                        <Badge variant={available ? 'success' : 'neutral'} size="xs">
                          {available ? 'Tersedia' : 'Belum Dikonfigurasi'}
                        </Badge>
                      ) : storageStatus && storageStatus.envDefaultProvider !== 'none' ? (
                        <Badge variant="info" size="xs">
                          Bawaan:{' '}
                          {storageStatus.envDefaultProvider === 'supabase'
                            ? 'Supabase Storage'
                            : 'Cloudflare R2'}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-base-content/65">{option.description}</p>
                  </div>
                </label>
              )
            })}
          </div>
          {fieldErrors.uploadProvider ? (
            <p className="text-xs font-medium text-error">{fieldErrors.uploadProvider}</p>
          ) : null}
        </fieldset>

        {/* 3. Batas Ukuran Maksimal per File (1–4 MB) */}
        <fieldset className="space-y-2.5 border-t border-base-300 pt-5">
          <legend className="text-sm font-semibold text-base-content">
            Batas Ukuran Maksimal per File
          </legend>
          <p className="text-xs text-base-content/65">
            Pilih batas ukuran file antara 1 MB hingga 4 MB (batas aman server gratis adalah 4 MB
            per unggahan).
          </p>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {UPLOAD_MAX_SIZE_MB_OPTIONS.map((sizeMb) => {
              const selected = uploadMaxSizeMb === sizeMb
              return (
                <button
                  key={sizeMb}
                  type="button"
                  disabled={updateMutation.isPending}
                  onClick={() => setUploadMaxSizeMb(sizeMb)}
                  className={`flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-field border px-3 py-2 text-center transition-colors ${
                    selected
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-base-300 bg-base-100 text-base-content hover:bg-base-200/60'
                  }`}
                >
                  <span className="text-base font-bold tabular-nums">{sizeMb} MB</span>
                  <span className="text-[11px] text-base-content/65">
                    {sizeMb === 4 ? 'Batas maksimal' : sizeMb === 1 ? 'Hemat kuota' : 'Standar'}
                  </span>
                </button>
              )
            })}
          </div>
          {fieldErrors.uploadMaxSizeMb ? (
            <p className="text-xs font-medium text-error">{fieldErrors.uploadMaxSizeMb}</p>
          ) : null}
        </fieldset>

        {/* 4. Jenis Format File yang Diizinkan */}
        <fieldset className="space-y-2.5 border-t border-base-300 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <legend className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
                <FileType2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Jenis File yang Diizinkan</span>
              </legend>
              <p className="mt-0.5 text-xs text-base-content/65">
                Centang kelompok format yang boleh diunggah. Server tetap memeriksa keaslian isi
                file saat diunggah.
              </p>
            </div>
            {formatsSummary ? (
              <Badge variant="info" size="xs">
                Aktif: {formatsSummary}
              </Badge>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {UPLOAD_FORMAT_GROUPS.map((group) => {
              const checked = uploadAllowedFormats.includes(group.key)
              return (
                <label
                  key={group.key}
                  className={`flex cursor-pointer items-start gap-3 rounded-field border p-3.5 transition-colors ${
                    checked
                      ? 'border-primary bg-primary/10 text-base-content'
                      : 'border-base-300 bg-base-100 text-base-content/80 hover:bg-base-200/50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={updateMutation.isPending}
                    onChange={() => handleToggleFormat(group.key)}
                    className="checkbox checkbox-primary checkbox-sm mt-0.5 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-base-content">{group.label}</span>
                      {checked ? (
                        <CheckCircle2
                          className="h-3.5 w-3.5 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-xs text-base-content/65">{group.description}</p>
                  </div>
                </label>
              )
            })}
          </div>
          {fieldErrors.uploadAllowedFormats ? (
            <p role="alert" className="text-xs font-medium text-error">
              {fieldErrors.uploadAllowedFormats}
            </p>
          ) : null}
        </fieldset>

        {/* Tombol Simpan / Batal */}
        <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={updateMutation.isPending}
            onClick={() => void navigate({ href: backTarget })}
          >
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            icon={Save}
            loading={updateMutation.isPending}
            loadingLabel="Menyimpan..."
          >
            Simpan Pengaturan
          </Button>
        </div>
      </form>
    </div>
  )
}
