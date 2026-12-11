import {
  AlertCircle,
  BookOpen,
  Calendar,
  Download,
  Lock,
  Paperclip,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react'
import { type ChangeEvent, useMemo, useState } from 'react'
import {
  CheckboxField,
  extractFieldError,
  FieldError,
  RadioField,
  SubmitButton,
  TextareaField,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getButtonClasses } from '@/components/ui/button-styles'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import {
  useCreateTeachingDocumentMutation,
  useTeachingDocumentDetailQuery,
  useTeachingDocumentOptionsQuery,
  useUpdateTeachingDocumentMutation,
} from '@/features/teaching-document/queries/teaching-document-queries'
import { type NavigateBackFn, useBackNavigation } from '@/hooks/use-back-navigation'
import { getErrorMessage } from '@/lib/api-error'
import { DEFAULT_SCHOOL_DAYS_PER_WEEK } from '@/shared/constants/calendar'
import {
  ALLOWED_MATERIAL_ACCEPT_ATTR,
  ALLOWED_MATERIAL_FILE_EXTENSIONS,
  ALLOWED_MATERIAL_FORMAT_SUMMARY,
  type AllowedMaterialFileExtension,
  formatMaterialFileSize,
  MATERIAL_STORAGE_PROVIDER_LABELS,
  MAX_MATERIAL_FILE_SIZE_BYTES,
  MAX_MATERIAL_FILE_SIZE_LABEL,
  UPLOAD_FORMAT_GROUP_KEYS,
} from '@/shared/constants/material'
import {
  ACTIVE_DOCUMENT_TYPE_OPTIONS,
  type ActiveTeachingDocumentType,
  CURRICULUM_PHASE_OPTIONS,
  isActiveTeachingDocumentType,
  PROFIL_PELAJAR_PANCASILA_DIMENSIONS,
  TEACHING_DOCUMENT_STATUS_LABELS,
  TEACHING_DOCUMENT_TYPE_LABELS,
  TEACHING_DOCUMENT_TYPES,
} from '@/shared/constants/teaching-document'
import type { TeachingDocumentFormSearchParams } from '@/shared/schemas/teaching-document'
import type { MaterialStorageInfoDto } from '@/shared/types/material'
import type {
  TeachingDocumentAssignmentOptionDto,
  TeachingDocumentCalendarContextDto,
  TeachingDocumentDetailDto,
} from '@/shared/types/teaching-document'
import { ProsemFormSection, ProtaFormSection } from './prota-prosem-form-sections'
import {
  buildInitialTeachingDocumentFormValues,
  toSafeNumber,
  useTeachingDocumentForm,
} from './teaching-document-form-helpers'

export interface TeachingDocumentFormViewProps {
  searchState: TeachingDocumentFormSearchParams
  onSearchStateChange: (next: TeachingDocumentFormSearchParams) => void
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

// Halaman form buat / ubah Perangkat Ajar (CP/ATP, Modul Ajar, Prota, Prosem) khusus Guru
export function TeachingDocumentFormView({
  searchState,
  onSearchStateChange,
}: TeachingDocumentFormViewProps) {
  const { goBack } = useBackNavigation({
    explicitReturnTo: searchState.redirect,
    fallbackTo: '/perangkat-ajar',
  })

  const isEditMode = isUuid(searchState.id)
  const optionsQuery = useTeachingDocumentOptionsQuery()
  const detailQuery = useTeachingDocumentDetailQuery(isEditMode ? searchState.id : null)

  const activeAcademicYear = optionsQuery.data?.activeAcademicYear ?? null
  const assignments = optionsQuery.data?.assignments ?? []
  const calendarContext: TeachingDocumentCalendarContextDto = optionsQuery.data
    ?.calendarContext ?? {
    schoolDaysPerWeek: DEFAULT_SCHOOL_DAYS_PER_WEEK,
    activeSemester: null,
    schoolYearSemesters: [],
    defaultJpDurationMinutes: 40,
    educationLevel: null,
  }
  const storageInfo: MaterialStorageInfoDto = optionsQuery.data?.storageInfo ?? {
    activeProvider: 'none',
    fileUploadEnabled: false,
    disabledByAdmin: false,
    maxFileSizeBytes: MAX_MATERIAL_FILE_SIZE_BYTES,
    maxFileSizeLabel: MAX_MATERIAL_FILE_SIZE_LABEL,
    allowedFormatGroups: [...UPLOAD_FORMAT_GROUP_KEYS],
    allowedExtensions: [...ALLOWED_MATERIAL_FILE_EXTENSIONS],
    allowedAcceptAttr: ALLOWED_MATERIAL_ACCEPT_ATTR,
    allowedFormatsLabel: ALLOWED_MATERIAL_FORMAT_SUMMARY,
  }

  const handleBack = () => {
    void goBack()
  }

  const detail = detailQuery.data ?? null

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditMode ? 'Ubah Perangkat Ajar' : 'Susun Perangkat Ajar'}
        description="Format Standar Kurikulum Merdeka (Kemendikbudristek). Dokumen tersimpan sebagai Draft sebelum diajukan ke Kepala Sekolah."
        onBack={handleBack}
        actions={
          activeAcademicYear ? (
            <Badge variant="primary" size="md" icon={Calendar}>
              {activeAcademicYear.name} · Semester{' '}
              {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
            </Badge>
          ) : undefined
        }
      />

      {optionsQuery.isLoading || (isEditMode && detailQuery.isLoading) ? (
        <LoadingState
          variant="form"
          rows={6}
          label={
            isEditMode
              ? 'Memuat detail perangkat ajar...'
              : 'Menyiapkan form perangkat ajar...'
          }
        />
      ) : optionsQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat data penugasan"
          description={getErrorMessage(
            optionsQuery.error,
            'Data penugasan mengajar belum dapat diambil.',
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void optionsQuery.refetch()}
            >
              Coba Lagi
            </Button>
          }
        />
      ) : isEditMode && (detailQuery.isError || !detail) ? (
        <EmptyState
          icon={AlertCircle}
          title="Perangkat ajar tidak ditemukan"
          description={getErrorMessage(
            detailQuery.error,
            'Dokumen tidak ditemukan atau bukan milik penugasan mengajar Anda.',
          )}
          action={
            <Button variant="outline" size="sm" onClick={handleBack}>
              Kembali ke Daftar
            </Button>
          }
        />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran aktif belum diatur"
          description="Admin sekolah belum mengaktifkan tahun ajaran. Hubungi Admin sebelum menyusun perangkat ajar."
        />
      ) : assignments.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Belum ada penugasan mengajar"
          description="Anda belum ditugaskan mengajar mata pelajaran di kelas mana pun pada tahun ajaran aktif."
        />
      ) : isEditMode && detail && detail.status !== 'draft' ? (
        <EmptyState
          icon={Lock}
          title={
            detail.status === 'disetujui'
              ? 'Dokumen sudah disetujui dan terkunci'
              : 'Dokumen sedang menunggu review'
          }
          description={
            detail.status === 'disetujui'
              ? `Dokumen "${detail.title}" berstatus Disetujui sehingga tidak dapat diubah. Minta Kepala Sekolah mengembalikannya ke Draft jika perlu direvisi.`
              : `Dokumen "${detail.title}" berstatus Menunggu Review. Tarik kembali ke Draft dari halaman daftar apabila Anda ingin memperbaruinya.`
          }
          action={
            <Button variant="primary" size="sm" onClick={handleBack}>
              Kembali ke Daftar Perangkat Ajar
            </Button>
          }
        />
      ) : (
        <TeachingDocumentFormContent
          key={isEditMode && detail ? `edit-${detail.id}-${detail.updatedAt}` : 'create'}
          isEditMode={isEditMode}
          existingDoc={detail}
          defaultType={
            isEditMode && detail && isActiveTeachingDocumentType(detail.type)
              ? detail.type
              : searchState.type
          }
          defaultAssignmentId={
            isEditMode && detail
              ? detail.subjectAssignmentId
              : searchState.assignmentId || (assignments.length === 1 ? assignments[0].id : '')
          }
          activeSemester={activeAcademicYear.semester}
          assignments={assignments}
          calendarContext={calendarContext}
          storageInfo={storageInfo}
          onBack={goBack}
          onTypeChange={(nextType) => {
            if (!isEditMode) {
              onSearchStateChange({
                ...searchState,
                type: nextType,
              })
            }
          }}
        />
      )}
    </div>
  )
}

interface TeachingDocumentFormContentProps {
  isEditMode: boolean
  existingDoc: TeachingDocumentDetailDto | null
  defaultType: ActiveTeachingDocumentType
  defaultAssignmentId: string
  activeSemester: 'ganjil' | 'genap'
  assignments: TeachingDocumentAssignmentOptionDto[]
  calendarContext: TeachingDocumentCalendarContextDto
  storageInfo: MaterialStorageInfoDto
  onBack: NavigateBackFn
  onTypeChange: (nextType: ActiveTeachingDocumentType) => void
}

function TeachingDocumentFormContent({
  isEditMode,
  existingDoc,
  defaultType,
  defaultAssignmentId,
  activeSemester,
  assignments,
  calendarContext,
  storageInfo,
  onBack,
  onTypeChange,
}: TeachingDocumentFormContentProps) {
  const toast = useToast()
  const createMutation = useCreateTeachingDocumentMutation()
  const updateMutation = useUpdateTeachingDocumentMutation()

  const initialAssignment = assignments.find((a) => a.id === defaultAssignmentId) ?? null
  const assignmentOptions = useMemo(
    () =>
      assignments.map((item) => ({
        value: item.id,
        label: item.label,
      })),
    [assignments],
  )
  const documentTypeRadioOptions = useMemo(
    () =>
      ACTIVE_DOCUMENT_TYPE_OPTIONS.map((option) => ({
        value: option.value,
        label: <span className="font-semibold">{option.label}</span>,
        description: option.description,
      })),
    [],
  )

  // State lampiran file opsional (file browser tidak dapat disimpan langsung dalam nilai JSON form)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string>('')
  const [serverError, setServerError] = useState<string | null>(null)

  const defaultValues = useMemo(
    () =>
      buildInitialTeachingDocumentFormValues({
        existingDoc,
        defaultType,
        defaultAssignmentId,
        activeSemester,
        initialScheduleHint: initialAssignment?.scheduleHint,
      }),
    [activeSemester, defaultAssignmentId, defaultType, existingDoc, initialAssignment?.scheduleHint],
  )

  const form = useTeachingDocumentForm({
    defaultValues,
    onInvalidSubmit: () => {
      toast.error(
        'Masih ada kolom wajib yang belum lengkap. Periksa tanda merah pada formulir.',
        'Periksa Isian',
      )
    },
    onValidSubmit: async (validatedPayload) => {
      setServerError(null)
      if (fileError) {
        toast.error(fileError, 'File Lampiran Tidak Valid')
        return
      }

      try {
        if (isEditMode && existingDoc) {
          const res = await updateMutation.mutateAsync({
            id: existingDoc.id,
            payload: validatedPayload,
            file: selectedFile,
          })
          toast.success(res.message, 'Tersimpan')
        } else {
          const res = await createMutation.mutateAsync({
            payload: validatedPayload,
            file: selectedFile,
          })
          toast.success(res.message, 'Tersimpan')
        }
        await onBack({ replace: true })
      } catch (error) {
        const message = getErrorMessage(
          error,
          'Gagal menyimpan perangkat ajar. Isian Anda tidak dihapus, silakan periksa kembali.',
        )
        setServerError(message)
        toast.error(message, 'Gagal Menyimpan')
      }
    },
  })

  const isPending = createMutation.isPending || updateMutation.isPending

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    setFileError('')
    const file = event.target.files?.[0] ?? null
    if (!file) {
      setSelectedFile(null)
      return
    }
    if (file.size <= 0) {
      setFileError('File lampiran yang dipilih kosong.')
      setSelectedFile(null)
      event.target.value = ''
      return
    }
    if (file.size > storageInfo.maxFileSizeBytes) {
      setFileError(
        `Ukuran file melebihi batas maksimal ${storageInfo.maxFileSizeLabel}. Pilih file yang lebih kecil.`,
      )
      setSelectedFile(null)
      event.target.value = ''
      return
    }
    const trimmed = file.name.trim()
    const dotIdx = trimmed.lastIndexOf('.')
    const ext = dotIdx >= 0 ? trimmed.slice(dotIdx).toLowerCase() : ''
    if (!storageInfo.allowedExtensions.includes(ext as AllowedMaterialFileExtension)) {
      setFileError(
        `Jenis file tidak diizinkan. Gunakan format ${storageInfo.allowedFormatsLabel}.`,
      )
      setSelectedFile(null)
      event.target.value = ''
      return
    }
    setSelectedFile(file)
    form.setFieldValue('removeAttachment', false)
  }

  const handleAssignmentChange = (nextAssignmentId: string) => {
    // Saat membuat Prota/Prosem baru, isi bantuan otomatis dari Jadwal Mengajar (tetap boleh diubah guru)
    if (!isEditMode) {
      const picked = assignments.find((a) => a.id === nextAssignmentId)
      const hint = picked?.scheduleHint
      if (hint?.hasSchedule) {
        if (hint.suggestedJpPerWeek > 0) {
          form.setFieldValue('prota.jpPerWeek', hint.suggestedJpPerWeek)
          form.setFieldValue('prosem.jpPerWeek', hint.suggestedJpPerWeek)
        }
        if (hint.meetingsPerWeek > 0) {
          form.setFieldValue('prota.meetingsPerWeek', hint.meetingsPerWeek)
          form.setFieldValue('prosem.meetingsPerWeek', hint.meetingsPerWeek)
        }
      }
    }
  }

  const handleApplyScheduleHint = () => {
    const currentAssignmentId = form.getFieldValue('subjectAssignmentId')
    const currentDocType = form.getFieldValue('type')
    const picked = assignments.find((a) => a.id === currentAssignmentId)
    const hint = picked?.scheduleHint
    if (!hint?.hasSchedule) return

    if (currentDocType === TEACHING_DOCUMENT_TYPES.PROTA) {
      if (hint.suggestedJpPerWeek > 0) {
        form.setFieldValue('prota.jpPerWeek', hint.suggestedJpPerWeek)
      }
      if (hint.meetingsPerWeek > 0) {
        form.setFieldValue('prota.meetingsPerWeek', hint.meetingsPerWeek)
      }
      toast.info(
        `Alokasi diterapkan dari Jadwal Mengajar (${hint.suggestedJpPerWeek} JP · ${hint.meetingsPerWeek} pertemuan/minggu).`,
      )
    } else if (currentDocType === TEACHING_DOCUMENT_TYPES.PROSEM) {
      if (hint.suggestedJpPerWeek > 0) {
        form.setFieldValue('prosem.jpPerWeek', hint.suggestedJpPerWeek)
      }
      if (hint.meetingsPerWeek > 0) {
        form.setFieldValue('prosem.meetingsPerWeek', hint.meetingsPerWeek)
      }
      toast.info(
        `Alokasi diterapkan dari Jadwal Mengajar (${hint.suggestedJpPerWeek} JP · ${hint.meetingsPerWeek} pertemuan/minggu).`,
      )
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        if (fileError) {
          toast.error(fileError, 'File Lampiran Tidak Valid')
          return
        }
        void form.handleSubmit()
      }}
      className="space-y-6"
      noValidate
    >
      {/* Catatan revisi dari Kepala Sekolah jika dokumen dikembalikan ke Draft */}
      {existingDoc?.reviewNotes ? (
        <div
          role="status"
          className="rounded-field border border-info/40 bg-info/10 p-4 text-sm text-base-content"
        >
          <p className="text-xs font-semibold tracking-wide text-base-content/75 uppercase">
            Catatan Revisi dari Kepala Sekolah
          </p>
          <p className="mt-1 whitespace-pre-wrap leading-relaxed">{existingDoc.reviewNotes}</p>
        </div>
      ) : null}

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/35 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form.Subscribe
        selector={(state) => ({
          docType: state.values.type,
          subjectAssignmentId: state.values.subjectAssignmentId,
          removeAttachment: state.values.removeAttachment,
          hasSubmitted: state.submissionAttempts > 0,
          isSubmitting: state.isSubmitting,
        })}
      >
        {({ docType, subjectAssignmentId, removeAttachment, hasSubmitted, isSubmitting }) => {
          const selectedAssignment =
            assignments.find((a) => a.id === subjectAssignmentId) ?? null
          const busy = isPending || isSubmitting

          return (
            <>
              {/* Bagian 1: Identitas & Jenis Perangkat Ajar */}
              <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-base-300 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-base-content">
                      Identitas Perangkat Ajar
                    </h2>
                    <p className="mt-0.5 text-xs text-base-content/65">
                      Pilih jenis dokumen, kelas dan mata pelajaran yang Anda ampu, lalu beri judul
                      yang jelas.
                    </p>
                  </div>
                  <Badge variant="neutral" size="sm">
                    Status: {TEACHING_DOCUMENT_STATUS_LABELS[existingDoc?.status ?? 'draft']}
                  </Badge>
                </div>

                <div className="space-y-4">
                  {/* Jenis Dokumen menggunakan RadioField standar */}
                  <form.Field name="type">
                    {(field) => (
                      <RadioField
                        field={field}
                        label="Jenis Dokumen"
                        options={documentTypeRadioOptions}
                        variant="card"
                        columns={4}
                        required
                        disabled={isEditMode || busy}
                        showErrorAlways={hasSubmitted}
                        helperText={
                          isEditMode
                            ? 'Jenis dokumen tidak dapat diubah saat mengedit. Buat dokumen baru jika ingin jenis lain.'
                            : undefined
                        }
                        onValueChange={(nextType) => {
                          onTypeChange(nextType)
                        }}
                      />
                    )}
                  </form.Field>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Penugasan Mengajar */}
                    <form.Field name="subjectAssignmentId">
                      {(field) => (
                        <Select
                          field={field}
                          label="Kelas & Mata Pelajaran"
                          options={assignmentOptions}
                          placeholder="Pilih penugasan mengajar Anda..."
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          onValueChange={handleAssignmentChange}
                        />
                      )}
                    </form.Field>

                    {/* Judul Dokumen */}
                    <form.Field name="title">
                      {(field) => (
                        <Input
                          field={field}
                          label={`Judul ${TEACHING_DOCUMENT_TYPE_LABELS[docType]}`}
                          maxLength={200}
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder={
                            docType === 'cp_atp'
                              ? 'Contoh: CP & ATP Matematika Fase D — Semester Ganjil'
                              : docType === 'modul_ajar'
                                ? 'Contoh: Modul Ajar Bab 1 — Bilangan Bulat dan Pecahan'
                                : docType === 'prota'
                                  ? 'Contoh: Program Tahunan Matematika Kelas VII — 2025/2026'
                                  : 'Contoh: Program Semester Matematika Kelas VII — Semester Ganjil'
                          }
                        />
                      )}
                    </form.Field>
                  </div>
                </div>
              </section>

              {/* Bagian 2: Isi Terstruktur Kurikulum Merdeka sesuai Jenis Dokumen */}
              {docType === TEACHING_DOCUMENT_TYPES.PROTA ? (
                <ProtaFormSection
                  form={form}
                  calendarContext={calendarContext}
                  selectedAssignment={selectedAssignment}
                  onApplyScheduleHint={handleApplyScheduleHint}
                  hasSubmitted={hasSubmitted}
                  disabled={busy}
                />
              ) : docType === TEACHING_DOCUMENT_TYPES.PROSEM ? (
                <ProsemFormSection
                  form={form}
                  calendarContext={calendarContext}
                  selectedAssignment={selectedAssignment}
                  onApplyScheduleHint={handleApplyScheduleHint}
                  hasSubmitted={hasSubmitted}
                  disabled={busy}
                />
              ) : docType === TEACHING_DOCUMENT_TYPES.CP_ATP ? (
                <section className="space-y-5 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
                  <div className="border-b border-base-300 pb-3">
                    <h2 className="text-sm font-semibold text-base-content">
                      Komponen Capaian Pembelajaran (CP) &amp; Alur Tujuan Pembelajaran (ATP)
                    </h2>
                    <p className="mt-0.5 text-xs text-base-content/65">
                      Susun rumusan CP dan turunkan menjadi urutan Tujuan Pembelajaran (TP) beserta
                      estimasi Jam Pelajaran (JP).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <form.Field name="cpAtp.phase">
                      {(field) => (
                        <Select
                          field={field}
                          label="Fase Kurikulum Merdeka"
                          options={CURRICULUM_PHASE_OPTIONS}
                          placeholder=""
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                        />
                      )}
                    </form.Field>

                    <form.Field name="cpAtp.element">
                      {(field) => (
                        <Input
                          field={field}
                          label="Elemen Capaian Pembelajaran"
                          maxLength={200}
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder="Contoh: Bilangan, Aljabar, Membaca dan Memirsa"
                        />
                      )}
                    </form.Field>
                  </div>

                  <form.Field name="cpAtp.cpStatement">
                    {(field) => (
                      <TextareaField
                        field={field}
                        label="Rumusan Capaian Pembelajaran (CP)"
                        rows={4}
                        maxLength={4000}
                        required
                        disabled={busy}
                        showErrorAlways={hasSubmitted}
                        placeholder="Salin atau tulis rumusan Capaian Pembelajaran sesuai Keputusan BSKAP Kemendikbudristek..."
                      />
                    )}
                  </form.Field>

                  {/* Daftar dinamis Alur Tujuan Pembelajaran (ATP) */}
                  <form.Field name="cpAtp.learningObjectives" mode="array">
                    {(objectivesField) => {
                      const objectives = objectivesField.state.value
                      const totalCpAtpJp = objectives.reduce(
                        (sum, item) => sum + toSafeNumber(item.jpAllocation),
                        0,
                      )
                      const arrayError = hasSubmitted
                        ? extractFieldError(objectivesField.state.meta.errors)
                        : undefined

                      return (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-base-content">
                                Alur Tujuan Pembelajaran (ATP) <span className="text-error">*</span>
                              </p>
                              <p className="text-xs text-base-content/65">
                                Urutkan Tujuan Pembelajaran dari awal hingga akhir semester (
                                {objectives.length} TP · Total {totalCpAtpJp} JP).
                              </p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              icon={Plus}
                              disabled={busy || objectives.length >= 50}
                              onClick={() =>
                                objectivesField.pushValue({
                                  code: `TP-${objectives.length + 1}`,
                                  objective: '',
                                  jpAllocation: 2,
                                  topicScope: '',
                                })
                              }
                            >
                              Tambah TP
                            </Button>
                          </div>

                          <FieldError message={arrayError} />

                          <div className="space-y-3">
                            {objectives.map((_, idx) => (
                              <div
                                key={`tp-row-${idx}`}
                                className="space-y-3 rounded-field border border-base-300 bg-base-200/35 p-3.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                                    Tujuan Pembelajaran #{idx + 1}
                                  </span>
                                  {objectives.length > 1 ? (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="xs"
                                      icon={Trash2}
                                      disabled={busy}
                                      onClick={() => objectivesField.removeValue(idx)}
                                      className="text-error hover:bg-error/10 hover:text-error"
                                    >
                                      Hapus
                                    </Button>
                                  ) : null}
                                </div>

                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                                  <div className="sm:col-span-3">
                                    <form.Field name={`cpAtp.learningObjectives[${idx}].code`}>
                                      {(field) => (
                                        <Input
                                          field={field}
                                          label="Kode TP"
                                          placeholder="TP-1"
                                          maxLength={30}
                                          size="sm"
                                          required
                                          disabled={busy}
                                          showErrorAlways={hasSubmitted}
                                        />
                                      )}
                                    </form.Field>
                                  </div>

                                  <div className="sm:col-span-6">
                                    <form.Field
                                      name={`cpAtp.learningObjectives[${idx}].topicScope`}
                                    >
                                      {(field) => (
                                        <Input
                                          field={field}
                                          label="Lingkup Materi (Opsional)"
                                          placeholder="Contoh: Operasi hitung bilangan bulat"
                                          maxLength={300}
                                          size="sm"
                                          disabled={busy}
                                          showErrorAlways={hasSubmitted}
                                        />
                                      )}
                                    </form.Field>
                                  </div>

                                  <div className="sm:col-span-3">
                                    <form.Field
                                      name={`cpAtp.learningObjectives[${idx}].jpAllocation`}
                                    >
                                      {(field) => (
                                        <Input
                                          type="number"
                                          field={field}
                                          label="Alokasi JP"
                                          min={1}
                                          max={200}
                                          step={1}
                                          size="sm"
                                          required
                                          disabled={busy}
                                          showErrorAlways={hasSubmitted}
                                        />
                                      )}
                                    </form.Field>
                                  </div>
                                </div>

                                <form.Field name={`cpAtp.learningObjectives[${idx}].objective`}>
                                  {(field) => (
                                    <TextareaField
                                      field={field}
                                      label="Rumusan Tujuan Pembelajaran"
                                      rows={2}
                                      maxLength={1000}
                                      size="sm"
                                      required
                                      disabled={busy}
                                      showErrorAlways={hasSubmitted}
                                      placeholder="Contoh: Peserta didik mampu membaca, menulis, dan membandingkan bilangan bulat dalam konteks kehidupan sehari-hari."
                                    />
                                  )}
                                </form.Field>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    }}
                  </form.Field>

                  <form.Field name="cpAtp.notes">
                    {(field) => (
                      <TextareaField
                        field={field}
                        label="Catatan Penyesuaian / Referensi (Opsional)"
                        rows={2}
                        maxLength={2000}
                        disabled={busy}
                        showErrorAlways={hasSubmitted}
                        placeholder="Catatan tambahan terkait penyesuaian ATP dengan kalender sekolah atau kebutuhan belajar siswa..."
                      />
                    )}
                  </form.Field>
                </section>
              ) : (
                <div className="space-y-6">
                  {/* Modul Ajar — 1. Informasi Umum */}
                  <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
                    <div className="border-b border-base-300 pb-3">
                      <h2 className="text-sm font-semibold text-base-content">
                        1. Informasi Umum (Modul Ajar)
                      </h2>
                      <p className="mt-0.5 text-xs text-base-content/65">
                        Identitas fase, alokasi waktu, profil pelajar Pancasila, sarana prasarana,
                        dan model pembelajaran.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                      <form.Field name="modulAjar.phase">
                        {(field) => (
                          <Select
                            field={field}
                            label="Fase Kurikulum Merdeka"
                            options={CURRICULUM_PHASE_OPTIONS}
                            placeholder=""
                            required
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                          />
                        )}
                      </form.Field>

                      <form.Field name="modulAjar.jpAllocation">
                        {(field) => (
                          <Input
                            type="number"
                            field={field}
                            label="Alokasi Waktu (JP)"
                            min={1}
                            max={200}
                            step={1}
                            required
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                          />
                        )}
                      </form.Field>

                      <form.Field name="modulAjar.learningModel">
                        {(field) => (
                          <Input
                            field={field}
                            label="Model Pembelajaran"
                            maxLength={300}
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                            placeholder="Contoh: Problem Based Learning (Tatap Muka)"
                          />
                        )}
                      </form.Field>
                    </div>

                    {/* Profil Pelajar Pancasila menggunakan CheckboxField standar */}
                    <form.Field name="modulAjar.pancasilaProfile">
                      {(field) => {
                        const selectedDimensions = field.state.value ?? []
                        const profileError = hasSubmitted
                          ? extractFieldError(field.state.meta.errors)
                          : undefined

                        return (
                          <div>
                            <p className="mb-2 text-sm font-medium text-base-content">
                              Dimensi Profil Pelajar Pancasila (Pilih yang relevan)
                            </p>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              {PROFIL_PELAJAR_PANCASILA_DIMENSIONS.map((dimension) => {
                                const checked = selectedDimensions.includes(dimension)
                                return (
                                  <CheckboxField
                                    key={dimension}
                                    variant="card"
                                    label={dimension}
                                    disabled={busy}
                                    field={{
                                      name: `${field.name}.${dimension}`,
                                      state: {
                                        value: checked,
                                        meta: {
                                          isTouched: field.state.meta.isTouched,
                                          errors: [],
                                        },
                                      },
                                      handleChange: (nextChecked) => {
                                        const nextValues = nextChecked
                                          ? [...selectedDimensions, dimension]
                                          : selectedDimensions.filter((item) => item !== dimension)
                                        field.handleChange(nextValues)
                                      },
                                      handleBlur: field.handleBlur,
                                    }}
                                  />
                                )
                              })}
                            </div>
                            <FieldError message={profileError} />
                          </div>
                        )
                      }}
                    </form.Field>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <form.Field name="modulAjar.initialCompetency">
                        {(field) => (
                          <TextareaField
                            field={field}
                            label="Kompetensi Awal (Opsional)"
                            rows={2}
                            maxLength={1500}
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                            placeholder="Pengetahuan atau keterampilan prasyarat yang perlu dimiliki peserta didik..."
                          />
                        )}
                      </form.Field>

                      <form.Field name="modulAjar.facilitiesAndInfrastructure">
                        {(field) => (
                          <TextareaField
                            field={field}
                            label="Sarana dan Prasarana (Opsional)"
                            rows={2}
                            maxLength={1500}
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                            placeholder="Buku paket, LKPD, proyektor, papan tulis, alat peraga..."
                          />
                        )}
                      </form.Field>
                    </div>

                    <form.Field name="modulAjar.targetStudents">
                      {(field) => (
                        <Input
                          field={field}
                          label="Target Peserta Didik (Opsional)"
                          maxLength={500}
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder="Contoh: Peserta didik reguler / tipikal (32 siswa)"
                        />
                      )}
                    </form.Field>
                  </section>

                  {/* Modul Ajar — 2. Komponen Inti */}
                  <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
                    <div className="border-b border-base-300 pb-3">
                      <h2 className="text-sm font-semibold text-base-content">
                        2. Komponen Inti (Modul Ajar)
                      </h2>
                      <p className="mt-0.5 text-xs text-base-content/65">
                        Tujuan pembelajaran, pemahaman bermakna, langkah kegiatan (pendahuluan,
                        inti, penutup), serta rencana asesmen.
                      </p>
                    </div>

                    <form.Field name="modulAjar.learningObjectives">
                      {(field) => (
                        <TextareaField
                          field={field}
                          label="Tujuan Pembelajaran"
                          rows={3}
                          maxLength={3000}
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder="Tuliskan tujuan pembelajaran yang ingin dicapai pada modul ini..."
                        />
                      )}
                    </form.Field>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <form.Field name="modulAjar.meaningfulUnderstanding">
                        {(field) => (
                          <TextareaField
                            field={field}
                            label="Pemahaman Bermakna (Opsional)"
                            rows={2}
                            maxLength={2000}
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                            placeholder="Manfaat kontekstual yang akan diperoleh peserta didik setelah belajar..."
                          />
                        )}
                      </form.Field>

                      <form.Field name="modulAjar.triggerQuestions">
                        {(field) => (
                          <TextareaField
                            field={field}
                            label="Pertanyaan Pemantik (Opsional)"
                            rows={2}
                            maxLength={2000}
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                            placeholder="Pertanyaan terbuka untuk menumbuhkan rasa ingin tahu peserta didik..."
                          />
                        )}
                      </form.Field>
                    </div>

                    <form.Field name="modulAjar.openingActivities">
                      {(field) => (
                        <TextareaField
                          field={field}
                          label="Kegiatan Pendahuluan"
                          rows={3}
                          maxLength={3000}
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder="Salam, doa, apersepsi, motivasi, dan penyampaian tujuan pembelajaran..."
                        />
                      )}
                    </form.Field>

                    <form.Field name="modulAjar.coreActivities">
                      {(field) => (
                        <TextareaField
                          field={field}
                          label="Kegiatan Inti"
                          rows={4}
                          maxLength={5000}
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder="Langkah-langkah pembelajaran utama (eksplorasi, diskusi, praktik, presentasi)..."
                        />
                      )}
                    </form.Field>

                    <form.Field name="modulAjar.closingActivities">
                      {(field) => (
                        <TextareaField
                          field={field}
                          label="Kegiatan Penutup"
                          rows={2}
                          maxLength={3000}
                          required
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder="Kesimpulan bersama, refleksi peserta didik, tindak lanjut, dan doa penutup..."
                        />
                      )}
                    </form.Field>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <form.Field name="modulAjar.assessment">
                        {(field) => (
                          <TextareaField
                            field={field}
                            label="Rencana Asesmen"
                            rows={3}
                            maxLength={3000}
                            required
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                            placeholder="Asesmen diagnostik, formatif (observasi/LKPD), dan sumatif..."
                          />
                        )}
                      </form.Field>

                      <form.Field name="modulAjar.enrichmentAndRemedial">
                        {(field) => (
                          <TextareaField
                            field={field}
                            label="Pengayaan dan Remedial (Opsional)"
                            rows={3}
                            maxLength={2000}
                            disabled={busy}
                            showErrorAlways={hasSubmitted}
                            placeholder="Tindak lanjut bagi peserta didik yang sudah melampaui atau belum mencapai tujuan..."
                          />
                        )}
                      </form.Field>
                    </div>
                  </section>

                  {/* Modul Ajar — 3. Lampiran Teks */}
                  <section className="space-y-3 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
                    <div className="border-b border-base-300 pb-3">
                      <h2 className="text-sm font-semibold text-base-content">
                        3. Lampiran (Bahan Bacaan, Glosarium, &amp; Daftar Pustaka)
                      </h2>
                      <p className="mt-0.5 text-xs text-base-content/65">
                        Opsional — tuliskan ringkasan bahan bacaan guru/siswa, glosarium istilah
                        penting, atau daftar pustaka.
                      </p>
                    </div>

                    <form.Field name="modulAjar.appendixNotes">
                      {(field) => (
                        <TextareaField
                          field={field}
                          label="Ringkasan Lampiran"
                          hideLabel
                          rows={3}
                          maxLength={3000}
                          disabled={busy}
                          showErrorAlways={hasSubmitted}
                          placeholder="Contoh: Buku Matematika Kelas VII Kemendikbudristek (2022), LKPD terlampir..."
                        />
                      )}
                    </form.Field>
                  </section>
                </div>
              )}

              {/* Bagian 3: Lampiran File Opsional — hanya aktif jika penyimpanan file Tahap C sudah dikonfigurasi */}
              {storageInfo.fileUploadEnabled || existingDoc?.attachment ? (
                <section className="space-y-3 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 pb-3">
                    <div>
                      <h2 className="flex items-center gap-2 text-sm font-semibold text-base-content">
                        <Paperclip className="h-4 w-4 text-primary" aria-hidden="true" />
                        <span>Lampiran File Pendukung (Opsional)</span>
                      </h2>
                      <p className="mt-0.5 text-xs text-base-content/65">
                        Format: {storageInfo.allowedFormatsLabel} · Maksimal{' '}
                        {storageInfo.maxFileSizeLabel}.
                      </p>
                    </div>
                    {storageInfo.fileUploadEnabled ? (
                      <Badge variant="info" size="xs">
                        {MATERIAL_STORAGE_PROVIDER_LABELS[storageInfo.activeProvider]}
                      </Badge>
                    ) : null}
                  </div>

                  {existingDoc?.attachment && !removeAttachment ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/40 p-3 text-sm">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-base-content">
                          {existingDoc.attachment.fileName}
                        </p>
                        {existingDoc.attachment.fileSizeBytes ? (
                          <p className="text-xs text-base-content/65">
                            Ukuran: {formatMaterialFileSize(existingDoc.attachment.fileSizeBytes)}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={existingDoc.attachment.downloadUrl}
                          download={existingDoc.attachment.fileName}
                          className={getButtonClasses({ variant: 'outline', size: 'xs' })}
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unduh</span>
                        </a>
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          icon={Trash2}
                          disabled={busy}
                          onClick={() => {
                            form.setFieldValue('removeAttachment', true)
                            setSelectedFile(null)
                          }}
                          className="text-error hover:bg-error/10 hover:text-error"
                        >
                          Hapus Lampiran
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {removeAttachment && existingDoc?.attachment ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-field border border-warning/45 bg-warning/10 px-3 py-2 text-xs text-base-content">
                      <span>Lampiran lama akan dihapus saat perubahan disimpan.</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={busy}
                        onClick={() => form.setFieldValue('removeAttachment', false)}
                      >
                        Batalkan Hapus
                      </Button>
                    </div>
                  ) : null}

                  {storageInfo.fileUploadEnabled ? (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="td-attachment"
                        className="flex items-center gap-1.5 text-sm font-medium text-base-content"
                      >
                        <Upload className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <span>
                          {existingDoc?.attachment && !removeAttachment
                            ? 'Ganti File Lampiran (Opsional)'
                            : 'Unggah File Lampiran (Opsional)'}
                        </span>
                      </label>
                      <input
                        id="td-attachment"
                        type="file"
                        accept={storageInfo.allowedAcceptAttr}
                        disabled={busy}
                        onChange={handleFileChange}
                        className="file-input file-input-bordered w-full bg-base-100 text-sm text-base-content"
                      />
                      {selectedFile ? (
                        <p className="text-xs text-base-content/75">
                          File siap diunggah:{' '}
                          <strong className="font-medium">{selectedFile.name}</strong> (
                          {formatMaterialFileSize(selectedFile.size)})
                        </p>
                      ) : null}
                      <FieldError message={fileError || undefined} />
                    </div>
                  ) : storageInfo.disabledByAdmin ? (
                    <p className="text-xs text-base-content/70">
                      Unggah lampiran baru sedang dinonaktifkan oleh Admin sekolah. Lampiran yang
                      sudah ada tetap dapat diunduh atau dihapus jika tidak diperlukan.
                    </p>
                  ) : null}
                </section>
              ) : null}

              {/* Tombol Aksi */}
              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void onBack()}
                >
                  Batal
                </Button>
                <SubmitButton
                  icon={Save}
                  isSubmitting={busy}
                  loadingLabel="Menyimpan perangkat ajar..."
                >
                  {isEditMode ? 'Simpan Perubahan Draft' : 'Simpan sebagai Draft'}
                </SubmitButton>
              </div>
            </>
          )
        }}
      </form.Subscribe>
    </form>
  )
}
