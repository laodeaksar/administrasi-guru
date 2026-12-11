import { useForm } from '@tanstack/react-form'
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  HardDrive,
  Info,
  Link2,
  Save,
  Upload,
} from 'lucide-react'
import { type ChangeEvent, useId, useMemo, useState } from 'react'
import { SubmitButton, TextareaField } from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import {
  useCreateMaterialFileMutation,
  useCreateMaterialLinkMutation,
  useUpdateMaterialFileMutation,
  useUpdateMaterialLinkMutation,
} from '@/features/material/queries/material-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  type AllowedMaterialFileExtension,
  formatMaterialFileSize,
  MATERIAL_SOURCE_TYPES,
  MATERIAL_STORAGE_PROVIDER_LABELS,
  MATERIAL_TYPE_OPTIONS,
  MATERIAL_TYPES,
  type MaterialSourceType,
} from '@/shared/constants/material'
import {
  teachingMaterialLinkPayloadSchema,
  teachingMaterialMetadataSchema,
} from '@/shared/schemas/material'
import type {
  MaterialStorageInfoDto,
  MaterialSubjectOptionDto,
  TeachingMaterialDto,
} from '@/shared/types/material'

export interface MaterialModalProps {
  open: boolean
  initialData: TeachingMaterialDto | null
  subjects: MaterialSubjectOptionDto[]
  storageInfo: MaterialStorageInfoDto
  defaultSubjectId?: string
  onClose: () => void
}

interface MaterialFormState {
  subjectId: string
  title: string
  type: string
  externalUrl: string
  description: string
}

function validateSelectedFileClient(
  file: File,
  storageInfo: MaterialStorageInfoDto,
): string | null {
  if (file.size <= 0) {
    return 'File yang dipilih kosong. Pilih file materi yang valid.'
  }
  if (file.size > storageInfo.maxFileSizeBytes) {
    return `Ukuran file melebihi batas maksimal ${storageInfo.maxFileSizeLabel}.`
  }

  const trimmed = file.name.trim()
  const dotIdx = trimmed.lastIndexOf('.')
  const ext = dotIdx >= 0 ? trimmed.slice(dotIdx).toLowerCase() : ''
  if (!storageInfo.allowedExtensions.includes(ext as AllowedMaterialFileExtension)) {
    return `Jenis file tidak diizinkan. Gunakan format ${storageInfo.allowedFormatsLabel}.`
  }

  return null
}

// Modal tambah & ubah Bank Materi Ajar (mendukung Tautan Online dan Unggah File ke Supabase/R2)
export function MaterialModal({
  open,
  initialData,
  subjects,
  storageInfo,
  defaultSubjectId,
  onClose,
}: MaterialModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialData ? 'Ubah Materi Ajar' : 'Tambah Materi Ajar'}
      description="Simpan presentasi, modul PDF, tautan video, atau LKPD melalui tautan online maupun unggahan file."
      size="lg"
    >
      {open ? (
        <MaterialModalBody
          key={initialData?.id ?? `create-${defaultSubjectId ?? 'all'}`}
          initialData={initialData}
          subjects={subjects}
          storageInfo={storageInfo}
          defaultSubjectId={defaultSubjectId}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function MaterialModalBody({
  initialData,
  subjects,
  storageInfo,
  defaultSubjectId,
  onClose,
}: Omit<MaterialModalProps, 'open'>) {
  const formId = useId()
  const fileInputId = `${formId}-file-upload`
  const toast = useToast()

  const createLinkMutation = useCreateMaterialLinkMutation()
  const createFileMutation = useCreateMaterialFileMutation()
  const updateLinkMutation = useUpdateMaterialLinkMutation()
  const updateFileMutation = useUpdateMaterialFileMutation()

  const isEditing = Boolean(initialData)
  const isEditingExistingFile = initialData?.sourceType === MATERIAL_SOURCE_TYPES.FILE

  const [sourceMode, setSourceMode] = useState<MaterialSourceType>(
    initialData?.sourceType ?? MATERIAL_SOURCE_TYPES.LINK,
  )
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  const isPending =
    createLinkMutation.isPending ||
    createFileMutation.isPending ||
    updateLinkMutation.isPending ||
    updateFileMutation.isPending

  const subjectOptions = useMemo(() => {
    const options = subjects.map((subject) => ({
      value: subject.id,
      label: subject.label,
    }))
    if (initialData && !options.some((opt) => opt.value === initialData.subjectId)) {
      options.unshift({
        value: initialData.subjectId,
        label: `${initialData.subjectName} (${initialData.subjectCode})`,
      })
    }
    return options
  }, [initialData, subjects])

  const typeOptions = useMemo(
    () =>
      MATERIAL_TYPE_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    [],
  )

  const initialSubjectValue =
    initialData?.subjectId ??
    (defaultSubjectId && subjects.some((s) => s.id === defaultSubjectId)
      ? defaultSubjectId
      : subjects.length === 1
        ? subjects[0].id
        : '')

  const defaultValues: MaterialFormState = {
    subjectId: initialSubjectValue,
    title: initialData?.title ?? '',
    type: initialData?.type ?? MATERIAL_TYPES.PRESENTATION,
    externalUrl: initialData?.externalUrl ?? '',
    description: initialData?.description ?? '',
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null
    setServerError(null)
    if (!picked) {
      setSelectedFile(null)
      setFileError(null)
      return
    }

    const validationMessage = validateSelectedFileClient(picked, storageInfo)
    if (validationMessage) {
      setSelectedFile(null)
      setFileError(validationMessage)
      event.target.value = ''
      return
    }

    setSelectedFile(picked)
    setFileError(null)
  }

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) => {
        const schema =
          sourceMode === MATERIAL_SOURCE_TYPES.LINK
            ? teachingMaterialLinkPayloadSchema
            : teachingMaterialMetadataSchema

        const parsed = schema.safeParse(value)
        if (parsed.success) {
          return undefined
        }

        const fields: Partial<Record<keyof MaterialFormState, string>> = {}
        for (const issue of parsed.error.issues) {
          const fieldKey = issue.path[0] as keyof MaterialFormState | undefined
          if (fieldKey && !fields[fieldKey]) {
            fields[fieldKey] = issue.message
          }
        }
        return { fields }
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)

      if (sourceMode === MATERIAL_SOURCE_TYPES.LINK) {
        const parsed = teachingMaterialLinkPayloadSchema.safeParse(value)
        if (!parsed.success) {
          return
        }

        try {
          if (initialData) {
            const result = await updateLinkMutation.mutateAsync({
              id: initialData.id,
              payload: parsed.data,
            })
            toast.success(result.message, 'Tersimpan')
          } else {
            const result = await createLinkMutation.mutateAsync(parsed.data)
            toast.success(result.message, 'Berhasil')
          }
          onClose()
        } catch (err) {
          const message = getErrorMessage(err, 'Gagal menyimpan materi ajar.')
          setServerError(message)
          toast.error(message, 'Gagal')
        }
        return
      }

      // Mode Unggah File
      const parsedMeta = teachingMaterialMetadataSchema.safeParse(value)
      if (!parsedMeta.success) {
        return
      }

      if (fileError) {
        return
      }

      if (!selectedFile && !(isEditing && isEditingExistingFile)) {
        setFileError('Pilih file materi yang akan diunggah terlebih dahulu.')
        return
      }

      if ((selectedFile || !isEditingExistingFile) && !storageInfo.fileUploadEnabled) {
        const msg = storageInfo.disabledByAdmin
          ? 'Unggah file baru sedang dinonaktifkan oleh Admin sekolah. Gunakan mode Tautan Online.'
          : 'Penyimpanan file (Supabase Storage atau Cloudflare R2) belum diaktifkan di server. Gunakan mode Tautan Online.'
        setServerError(msg)
        toast.error(msg, storageInfo.disabledByAdmin ? 'Unggah Dinonaktifkan' : 'Penyimpanan Belum Aktif')
        return
      }

      try {
        if (initialData) {
          const result = await updateFileMutation.mutateAsync({
            id: initialData.id,
            metadata: parsedMeta.data,
            file: selectedFile,
          })
          toast.success(result.message, 'Tersimpan')
        } else if (selectedFile) {
          const result = await createFileMutation.mutateAsync({
            metadata: parsedMeta.data,
            file: selectedFile,
          })
          toast.success(result.message, 'Berhasil')
        }
        onClose()
      } catch (err) {
        const message = getErrorMessage(err, 'Gagal mengunggah file materi ajar.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  const needsStorageToSubmitFile =
    sourceMode === MATERIAL_SOURCE_TYPES.FILE &&
    !storageInfo.fileUploadEnabled &&
    (!isEditingExistingFile || Boolean(selectedFile))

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

      {/* Pemilih sumber materi: Tautan Online (selalu aktif) vs Unggah File (mengikuti kebijakan Admin) */}
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-base-content">Sumber Materi</span>
        {storageInfo.disabledByAdmin && !isEditingExistingFile ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-field border border-info/30 bg-info/10 px-3.5 py-2.5 text-xs leading-relaxed text-base-content"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
            <span>
              Unggah file baru sedang dinonaktifkan oleh Admin sekolah. Simpan materi menggunakan{' '}
              <strong>Tautan Online</strong> (file yang sudah pernah diunggah tetap bisa diunduh).
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setSourceMode(MATERIAL_SOURCE_TYPES.LINK)
                setFileError(null)
                setServerError(null)
              }}
              className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-field border px-3 py-2 text-sm font-medium transition-colors ${
                sourceMode === MATERIAL_SOURCE_TYPES.LINK
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-base-300 bg-base-100 text-base-content/75 hover:bg-base-200/70'
              }`}
            >
              <Link2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Tautan Online</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setSourceMode(MATERIAL_SOURCE_TYPES.FILE)
                setServerError(null)
              }}
              className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-field border px-3 py-2 text-sm font-medium transition-colors ${
                sourceMode === MATERIAL_SOURCE_TYPES.FILE
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-base-300 bg-base-100 text-base-content/75 hover:bg-base-200/70'
              }`}
            >
              <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Unggah File</span>
            </button>
          </div>
        )}
      </div>

      <form.Subscribe selector={(state) => state.submissionAttempts > 0}>
        {(hasSubmitted) => (
          <>
            <form.Field name="title">
              {(field) => (
                <Input
                  field={field}
                  label="Judul Materi"
                  placeholder="Contoh: Modul Persamaan Linear Dua Variabel"
                  required
                  showErrorAlways={hasSubmitted}
                />
              )}
            </form.Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <form.Field name="subjectId">
                {(field) => (
                  <Select
                    field={field}
                    label="Mata Pelajaran"
                    options={subjectOptions}
                    placeholder="Pilih mata pelajaran..."
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <form.Field name="type">
                {(field) => (
                  <Select
                    field={field}
                    label="Jenis Materi"
                    options={typeOptions}
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </div>

            {sourceMode === MATERIAL_SOURCE_TYPES.LINK ? (
              <form.Field name="externalUrl">
                {(field) => (
                  <Input
                    field={field}
                    label="Tautan Materi (URL)"
                    type="url"
                    placeholder="https://drive.google.com/... atau https://youtube.com/..."
                    helperText="Gunakan alamat web yang diawali https:// atau http:// (misalnya Google Drive, Canva, atau YouTube)."
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            ) : (
              <div className="space-y-3">
                {/* Ringkasan penyedia penyimpanan & aturan file */}
                <div
                  className={`flex items-start gap-2.5 rounded-field border px-3.5 py-3 text-xs leading-relaxed ${
                    storageInfo.fileUploadEnabled
                      ? 'border-info/30 bg-info/10 text-base-content'
                      : 'border-warning/40 bg-warning/10 text-base-content'
                  }`}
                >
                  {storageInfo.fileUploadEnabled ? (
                    <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
                  ) : (
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                  )}
                  <div className="space-y-1">
                    <p className="font-medium">
                      {storageInfo.disabledByAdmin
                        ? 'Unggah File Baru Dinonaktifkan Admin'
                        : `Penyimpanan aktif: ${MATERIAL_STORAGE_PROVIDER_LABELS[storageInfo.activeProvider]}`}
                    </p>
                    {storageInfo.fileUploadEnabled ? (
                      <p className="text-base-content/75">
                        Format yang diizinkan: <strong>{storageInfo.allowedFormatsLabel}</strong> ·
                        Ukuran maksimal: <strong>{storageInfo.maxFileSizeLabel}</strong> per file.
                      </p>
                    ) : storageInfo.disabledByAdmin ? (
                      <p className="text-base-content/90">
                        Admin menonaktifkan unggah file baru. Anda tetap dapat memperbarui judul,
                        mata pelajaran, atau keterangan — file yang sudah tersimpan tetap bisa
                        diunduh.
                      </p>
                    ) : (
                      <p className="text-base-content/90">
                        Unggah file baru belum dapat digunakan sebelum pengaturan Supabase Storage
                        atau Cloudflare R2 diisi di server. Silakan pilih mode{' '}
                        <strong>Tautan Online</strong>.
                      </p>
                    )}
                  </div>
                </div>

                {isEditing && isEditingExistingFile && initialData?.fileName ? (
                  <div className="flex items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/50 px-3 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="text-base-content/65">File tersimpan saat ini:</p>
                      <p className="truncate font-medium text-base-content">
                        {initialData.fileName}
                        {initialData.fileSizeBytes
                          ? ` (${formatMaterialFileSize(initialData.fileSizeBytes)})`
                          : ''}
                      </p>
                    </div>
                  </div>
                ) : null}

                {!storageInfo.disabledByAdmin ? (
                  <div className="space-y-1.5">
                    <label
                      htmlFor={fileInputId}
                      className="block text-sm font-medium text-base-content"
                    >
                      {isEditing && isEditingExistingFile
                        ? 'Ganti File Materi (Opsional)'
                        : 'Pilih File Materi'}
                      {!(isEditing && isEditingExistingFile) ? (
                        <span className="ml-0.5 text-error">*</span>
                      ) : null}
                    </label>
                    <label
                      htmlFor={fileInputId}
                      className={`flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-field border border-dashed px-4 py-3 text-center transition-colors ${
                        !storageInfo.fileUploadEnabled
                          ? 'cursor-not-allowed border-base-300 bg-base-200/40 opacity-60'
                          : fileError
                            ? 'border-error bg-error/5 hover:bg-error/10'
                            : 'border-base-300 bg-base-100 hover:border-primary/60 hover:bg-primary/5'
                      }`}
                    >
                      <input
                        id={fileInputId}
                        type="file"
                        accept={storageInfo.allowedAcceptAttr}
                        disabled={!storageInfo.fileUploadEnabled || isPending}
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                      {selectedFile ? (
                        <div className="flex items-center gap-2 text-sm font-medium text-success">
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span className="max-w-xs truncate">{selectedFile.name}</span>
                          <span className="text-xs text-base-content/65">
                            ({formatMaterialFileSize(selectedFile.size)})
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-sm font-medium text-base-content/80">
                          <FileUp className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>
                            {isEditing && isEditingExistingFile
                              ? `Klik untuk memilih file pengganti (${storageInfo.allowedFormatsLabel})`
                              : `Klik untuk memilih file (maksimal ${storageInfo.maxFileSizeLabel})`}
                          </span>
                        </div>
                      )}
                      <span className="text-xs text-base-content/60">
                        {isEditing && isEditingExistingFile
                          ? 'Biarkan kosong jika hanya ingin memperbarui judul, mapel, atau keterangan.'
                          : `Mendukung ${storageInfo.allowedFormatsLabel}`}
                      </span>
                    </label>

                    {fileError ? (
                      <p role="alert" className="text-xs font-medium text-error">
                        {fileError}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )}

            <form.Field name="description">
              {(field) => (
                <TextareaField
                  field={field}
                  label="Keterangan (Opsional)"
                  placeholder="Catatan singkat isi materi, kelas sasaran, atau petunjuk penggunaan bagi siswa..."
                  rows={3}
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
              disabled={needsStorageToSubmitFile}
              loadingLabel={
                sourceMode === MATERIAL_SOURCE_TYPES.FILE ? 'Mengunggah...' : 'Menyimpan...'
              }
              icon={Save}
            >
              {isEditing ? 'Simpan Perubahan' : 'Simpan Materi'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
