import { useNavigate } from '@tanstack/react-router'
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Download,
  FileCheck2,
  Lock,
  Paperclip,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react'
import { type ChangeEvent, type FormEvent, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useCreateTeachingDocumentMutation,
  useTeachingDocumentDetailQuery,
  useTeachingDocumentOptionsQuery,
  useUpdateTeachingDocumentMutation,
} from '@/features/teaching-document/queries/teaching-document-queries'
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
  type CurriculumPhase,
  isActiveTeachingDocumentType,
  PROFIL_PELAJAR_PANCASILA_DIMENSIONS,
  TEACHING_DOCUMENT_STATUS_LABELS,
  TEACHING_DOCUMENT_TYPE_LABELS,
  TEACHING_DOCUMENT_TYPES,
} from '@/shared/constants/teaching-document'
import {
  type CpAtpContent,
  type CpAtpObjectiveItem,
  type ModulAjarContent,
  type ProsemContent,
  type ProtaContent,
  type TeachingDocumentFormSearchParams,
  type TeachingDocumentPayload,
  teachingDocumentPayloadSchema,
} from '@/shared/schemas/teaching-document'
import { sanitizeRedirectPath } from '@/shared/types/auth'
import type { MaterialStorageInfoDto } from '@/shared/types/material'
import type {
  TeachingDocumentAssignmentOptionDto,
  TeachingDocumentCalendarContextDto,
  TeachingDocumentDetailDto,
} from '@/shared/types/teaching-document'
import { ProsemFormSection, ProtaFormSection } from './prota-prosem-form-sections'

export interface TeachingDocumentFormViewProps {
  searchState: TeachingDocumentFormSearchParams
  onSearchStateChange: (next: TeachingDocumentFormSearchParams) => void
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value)
}

function createEmptyCpAtpContent(): CpAtpContent {
  return {
    phase: 'Fase D',
    element: '',
    cpStatement: '',
    learningObjectives: [
      {
        code: 'TP-1',
        objective: '',
        jpAllocation: 2,
        topicScope: '',
      },
    ],
    notes: '',
  }
}

function createEmptyModulAjarContent(): ModulAjarContent {
  return {
    phase: 'Fase D',
    jpAllocation: 2,
    initialCompetency: '',
    pancasilaProfile: [],
    facilitiesAndInfrastructure: '',
    targetStudents: 'Peserta didik reguler',
    learningModel: 'Tatap Muka',
    learningObjectives: '',
    meaningfulUnderstanding: '',
    triggerQuestions: '',
    openingActivities: '',
    coreActivities: '',
    closingActivities: '',
    assessment: '',
    enrichmentAndRemedial: '',
    appendixNotes: '',
  }
}

function createEmptyProtaContent(
  scheduleHint?: TeachingDocumentAssignmentOptionDto['scheduleHint'] | null,
): ProtaContent {
  const jpPerWeek = scheduleHint?.hasSchedule && scheduleHint.suggestedJpPerWeek > 0 ? scheduleHint.suggestedJpPerWeek : 2
  const meetingsPerWeek =
    scheduleHint?.hasSchedule && scheduleHint.meetingsPerWeek > 0 ? scheduleHint.meetingsPerWeek : 1

  return {
    phase: 'Fase D',
    jpPerWeek,
    meetingsPerWeek,
    items: [
      {
        semester: 'ganjil',
        code: 'ATP-1',
        topic: '',
        jpAllocation: Math.max(2, jpPerWeek),
        notes: '',
      },
    ],
    notes: '',
  }
}

function createEmptyProsemContent(
  activeSemester: 'ganjil' | 'genap',
  scheduleHint?: TeachingDocumentAssignmentOptionDto['scheduleHint'] | null,
): ProsemContent {
  const jpPerWeek = scheduleHint?.hasSchedule && scheduleHint.suggestedJpPerWeek > 0 ? scheduleHint.suggestedJpPerWeek : 2
  const meetingsPerWeek =
    scheduleHint?.hasSchedule && scheduleHint.meetingsPerWeek > 0 ? scheduleHint.meetingsPerWeek : 1

  return {
    phase: 'Fase D',
    semester: activeSemester,
    jpPerWeek,
    meetingsPerWeek,
    items: [
      {
        code: 'TP-1',
        topic: '',
        jpAllocation: Math.max(2, jpPerWeek),
        plannedMeetings: Math.max(1, meetingsPerWeek),
        scheduledWeeks: [],
        notes: '',
      },
    ],
    notes: '',
  }
}

// Halaman form buat / ubah Perangkat Ajar (CP/ATP, Modul Ajar, Prota, Prosem) khusus Guru
export function TeachingDocumentFormView({
  searchState,
  onSearchStateChange,
}: TeachingDocumentFormViewProps) {
  const navigate = useNavigate()
  const backTarget = sanitizeRedirectPath(searchState.redirect, '/perangkat-ajar')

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
    void navigate({ href: backTarget })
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
          key={isEditMode && detail ? `edit-${detail.id}-${detail.updatedAt}` : `create-${searchState.type}`}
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
          backTarget={backTarget}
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
  backTarget: string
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
  backTarget,
  onTypeChange,
}: TeachingDocumentFormContentProps) {
  const navigate = useNavigate()
  const toast = useToast()
  const createMutation = useCreateTeachingDocumentMutation()
  const updateMutation = useUpdateTeachingDocumentMutation()

  const [docType, setDocType] = useState<ActiveTeachingDocumentType>(defaultType)
  const [subjectAssignmentId, setSubjectAssignmentId] = useState<string>(defaultAssignmentId)
  const [title, setTitle] = useState<string>(existingDoc?.title ?? '')

  const initialAssignment = assignments.find((a) => a.id === defaultAssignmentId) ?? null
  const selectedAssignment = assignments.find((a) => a.id === subjectAssignmentId) ?? null

  // State khusus CP & ATP
  const [cpAtp, setCpAtp] = useState<CpAtpContent>(() => {
    if (existingDoc && existingDoc.type === 'cp_atp') {
      return {
        ...createEmptyCpAtpContent(),
        ...existingDoc.content,
        learningObjectives:
          existingDoc.content.learningObjectives?.length > 0
            ? existingDoc.content.learningObjectives.map((item) => ({ ...item }))
            : createEmptyCpAtpContent().learningObjectives,
      }
    }
    return createEmptyCpAtpContent()
  })

  // State khusus Modul Ajar
  const [modulAjar, setModulAjar] = useState<ModulAjarContent>(() => {
    if (existingDoc && existingDoc.type === 'modul_ajar') {
      return {
        ...createEmptyModulAjarContent(),
        ...existingDoc.content,
        pancasilaProfile: [...(existingDoc.content.pancasilaProfile ?? [])],
      }
    }
    return createEmptyModulAjarContent()
  })

  // State khusus Program Tahunan (Prota) — otomatis isi bantuan dari Jadwal Mengajar saat buat baru
  const [prota, setProta] = useState<ProtaContent>(() => {
    if (existingDoc && existingDoc.type === 'prota') {
      return {
        ...createEmptyProtaContent(initialAssignment?.scheduleHint),
        ...existingDoc.content,
        items:
          existingDoc.content.items?.length > 0
            ? existingDoc.content.items.map((item) => ({ ...item }))
            : createEmptyProtaContent(initialAssignment?.scheduleHint).items,
      }
    }
    return createEmptyProtaContent(initialAssignment?.scheduleHint)
  })

  // State khusus Program Semester (Prosem) — otomatis isi bantuan dari Jadwal Mengajar saat buat baru
  const [prosem, setProsem] = useState<ProsemContent>(() => {
    if (existingDoc && existingDoc.type === 'prosem') {
      return {
        ...createEmptyProsemContent(activeSemester, initialAssignment?.scheduleHint),
        ...existingDoc.content,
        items:
          existingDoc.content.items?.length > 0
            ? existingDoc.content.items.map((item) => ({
                ...item,
                scheduledWeeks: [...(item.scheduledWeeks ?? [])],
              }))
            : createEmptyProsemContent(activeSemester, initialAssignment?.scheduleHint).items,
      }
    }
    return createEmptyProsemContent(activeSemester, initialAssignment?.scheduleHint)
  })

  // State lampiran file opsional (aktif jika penyimpanan file Tahap C tersedia)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string>('')
  const [removeAttachment, setRemoveAttachment] = useState<boolean>(false)

  // Error validasi per path field & error server
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)

  const isPending = createMutation.isPending || updateMutation.isPending

  const totalCpAtpJp = useMemo(
    () =>
      cpAtp.learningObjectives.reduce(
        (sum, item) => sum + (Number.isFinite(Number(item.jpAllocation)) ? Number(item.jpAllocation) : 0),
        0,
      ),
    [cpAtp.learningObjectives],
  )

  const clearFieldError = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[key]
        return next
      })
    }
  }

  const handleAddObjective = () => {
    const nextIndex = cpAtp.learningObjectives.length + 1
    setCpAtp((prev) => ({
      ...prev,
      learningObjectives: [
        ...prev.learningObjectives,
        {
          code: `TP-${nextIndex}`,
          objective: '',
          jpAllocation: 2,
          topicScope: '',
        },
      ],
    }))
    clearFieldError('content.learningObjectives')
  }

  const handleRemoveObjective = (index: number) => {
    if (cpAtp.learningObjectives.length <= 1) return
    setCpAtp((prev) => ({
      ...prev,
      learningObjectives: prev.learningObjectives.filter((_, idx) => idx !== index),
    }))
  }

  const handleUpdateObjective = <K extends keyof CpAtpObjectiveItem>(
    index: number,
    field: K,
    value: CpAtpObjectiveItem[K],
  ) => {
    setCpAtp((prev) => ({
      ...prev,
      learningObjectives: prev.learningObjectives.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row,
      ),
    }))
    clearFieldError(`content.learningObjectives.${index}.${String(field)}`)
  }

  const handleTogglePancasilaDimension = (dimension: string) => {
    setModulAjar((prev) => {
      const exists = prev.pancasilaProfile.includes(dimension)
      return {
        ...prev,
        pancasilaProfile: exists
          ? prev.pancasilaProfile.filter((item) => item !== dimension)
          : [...prev.pancasilaProfile, dimension],
      }
    })
  }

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
    setRemoveAttachment(false)
  }

  const handleApplyScheduleHint = () => {
    const hint = selectedAssignment?.scheduleHint
    if (!hint?.hasSchedule) return
    if (docType === TEACHING_DOCUMENT_TYPES.PROTA) {
      setProta((prev) => ({
        ...prev,
        jpPerWeek: hint.suggestedJpPerWeek > 0 ? hint.suggestedJpPerWeek : prev.jpPerWeek,
        meetingsPerWeek: hint.meetingsPerWeek > 0 ? hint.meetingsPerWeek : prev.meetingsPerWeek,
      }))
      toast.info(
        `Alokasi diterapkan dari Jadwal Mengajar (${hint.suggestedJpPerWeek} JP · ${hint.meetingsPerWeek} pertemuan/minggu).`,
      )
    } else if (docType === TEACHING_DOCUMENT_TYPES.PROSEM) {
      setProsem((prev) => ({
        ...prev,
        jpPerWeek: hint.suggestedJpPerWeek > 0 ? hint.suggestedJpPerWeek : prev.jpPerWeek,
        meetingsPerWeek: hint.meetingsPerWeek > 0 ? hint.meetingsPerWeek : prev.meetingsPerWeek,
      }))
      toast.info(
        `Alokasi diterapkan dari Jadwal Mengajar (${hint.suggestedJpPerWeek} JP · ${hint.meetingsPerWeek} pertemuan/minggu).`,
      )
    }
  }

  const handleAssignmentChange = (nextAssignmentId: string) => {
    setSubjectAssignmentId(nextAssignmentId)
    clearFieldError('subjectAssignmentId')
    // Saat membuat Prota/Prosem baru, isi bantuan otomatis dari Jadwal Mengajar (tetap boleh diubah guru)
    if (!isEditMode) {
      const picked = assignments.find((a) => a.id === nextAssignmentId)
      const hint = picked?.scheduleHint
      if (hint?.hasSchedule) {
        if (hint.suggestedJpPerWeek > 0 || hint.meetingsPerWeek > 0) {
          setProta((prev) => ({
            ...prev,
            jpPerWeek: hint.suggestedJpPerWeek > 0 ? hint.suggestedJpPerWeek : prev.jpPerWeek,
            meetingsPerWeek:
              hint.meetingsPerWeek > 0 ? hint.meetingsPerWeek : prev.meetingsPerWeek,
          }))
          setProsem((prev) => ({
            ...prev,
            jpPerWeek: hint.suggestedJpPerWeek > 0 ? hint.suggestedJpPerWeek : prev.jpPerWeek,
            meetingsPerWeek:
              hint.meetingsPerWeek > 0 ? hint.meetingsPerWeek : prev.meetingsPerWeek,
          }))
        }
      }
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setServerError(null)

    if (fileError) {
      toast.error(fileError, 'File Lampiran Tidak Valid')
      return
    }

    const rawPayload =
      docType === TEACHING_DOCUMENT_TYPES.CP_ATP
        ? {
            subjectAssignmentId,
            type: TEACHING_DOCUMENT_TYPES.CP_ATP,
            title,
            content: cpAtp,
            removeAttachment,
          }
        : docType === TEACHING_DOCUMENT_TYPES.MODUL_AJAR
          ? {
              subjectAssignmentId,
              type: TEACHING_DOCUMENT_TYPES.MODUL_AJAR,
              title,
              content: modulAjar,
              removeAttachment,
            }
          : docType === TEACHING_DOCUMENT_TYPES.PROTA
            ? {
                subjectAssignmentId,
                type: TEACHING_DOCUMENT_TYPES.PROTA,
                title,
                content: prota,
                removeAttachment,
              }
            : {
                subjectAssignmentId,
                type: TEACHING_DOCUMENT_TYPES.PROSEM,
                title,
                content: prosem,
                removeAttachment,
              }

    const parsed = teachingDocumentPayloadSchema.safeParse(rawPayload)
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const pathKey = issue.path.join('.')
        if (pathKey && !nextErrors[pathKey]) {
          nextErrors[pathKey] = issue.message
        }
      }
      setFieldErrors(nextErrors)
      toast.error(
        'Masih ada kolom wajib yang belum lengkap. Periksa tanda merah pada formulir.',
        'Periksa Isian',
      )
      return
    }

    setFieldErrors({})
    const validatedPayload: TeachingDocumentPayload = parsed.data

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
      await navigate({ href: backTarget, replace: true })
    } catch (error) {
      const message = getErrorMessage(
        error,
        'Gagal menyimpan perangkat ajar. Isian Anda tidak dihapus, silakan periksa kembali.',
      )
      setServerError(message)
      toast.error(message, 'Gagal Menyimpan')
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-6" noValidate>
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

      {/* Bagian 1: Identitas & Jenis Perangkat Ajar */}
      <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-base-300 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-base-content">
              Identitas Perangkat Ajar
            </h2>
            <p className="mt-0.5 text-xs text-base-content/65">
              Pilih jenis dokumen, kelas dan mata pelajaran yang Anda ampu, lalu beri judul yang jelas.
            </p>
          </div>
          <Badge variant="neutral" size="sm">
            Status: {TEACHING_DOCUMENT_STATUS_LABELS[existingDoc?.status ?? 'draft']}
          </Badge>
        </div>

        <div className="space-y-4">
          {/* Jenis Dokumen */}
          <div>
            <p className="mb-1.5 text-sm font-medium text-base-content">
              Jenis Dokumen <span className="text-error">*</span>
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ACTIVE_DOCUMENT_TYPE_OPTIONS.map((option) => {
                const isSelected = docType === option.value
                return (
                  <button
                    key={option.value}
                    type="button"
                    disabled={isEditMode || isPending}
                    onClick={() => {
                      setDocType(option.value)
                      setFieldErrors({})
                      onTypeChange(option.value)
                    }}
                    className={`flex items-start gap-3 rounded-field border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-primary bg-primary/10 text-base-content'
                        : 'border-base-300 bg-base-100 text-base-content/80 hover:bg-base-200/60'
                    } ${isEditMode ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}
                  >
                    <FileCheck2
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        isSelected ? 'text-primary' : 'text-base-content/50'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-base-content">{option.label}</p>
                      <p className="mt-0.5 text-xs text-base-content/65">{option.description}</p>
                    </div>
                  </button>
                )
              })}
            </div>
            {isEditMode ? (
              <p className="mt-1 text-xs text-base-content/60">
                Jenis dokumen tidak dapat diubah saat mengedit. Buat dokumen baru jika ingin jenis lain.
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Penugasan Mengajar */}
            <div>
              <label
                htmlFor="td-assignment"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Kelas &amp; Mata Pelajaran <span className="text-error">*</span>
              </label>
              <select
                id="td-assignment"
                value={subjectAssignmentId}
                disabled={isPending}
                onChange={(event) => handleAssignmentChange(event.target.value)}
                className={`select min-h-11 w-full bg-base-100 text-base-content sm:min-h-10 ${
                  fieldErrors.subjectAssignmentId ? 'select-error' : 'border-base-300'
                }`}
              >
                <option value="">Pilih penugasan mengajar Anda...</option>
                {assignments.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
              {fieldErrors.subjectAssignmentId ? (
                <p className="mt-1 text-xs font-medium text-error">
                  {fieldErrors.subjectAssignmentId}
                </p>
              ) : null}
            </div>

            {/* Judul Dokumen */}
            <div>
              <label
                htmlFor="td-title"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Judul {TEACHING_DOCUMENT_TYPE_LABELS[docType]} <span className="text-error">*</span>
              </label>
              <input
                id="td-title"
                type="text"
                maxLength={200}
                value={title}
                disabled={isPending}
                onChange={(event) => {
                  setTitle(event.target.value)
                  clearFieldError('title')
                }}
                placeholder={
                  docType === 'cp_atp'
                    ? 'Contoh: CP & ATP Matematika Fase D — Semester Ganjil'
                    : docType === 'modul_ajar'
                      ? 'Contoh: Modul Ajar Bab 1 — Bilangan Bulat dan Pecahan'
                      : docType === 'prota'
                        ? 'Contoh: Program Tahunan Matematika Kelas VII — 2025/2026'
                        : 'Contoh: Program Semester Matematika Kelas VII — Semester Ganjil'
                }
                className={`input min-h-11 w-full bg-base-100 text-base-content sm:min-h-10 ${
                  fieldErrors.title ? 'input-error' : 'border-base-300'
                }`}
              />
              {fieldErrors.title ? (
                <p className="mt-1 text-xs font-medium text-error">{fieldErrors.title}</p>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Bagian 2: Isi Terstruktur Kurikulum Merdeka sesuai Jenis Dokumen */}
      {docType === TEACHING_DOCUMENT_TYPES.PROTA ? (
        <ProtaFormSection
          value={prota}
          onChange={setProta}
          calendarContext={calendarContext}
          selectedAssignment={selectedAssignment}
          fieldErrors={fieldErrors}
          clearFieldError={clearFieldError}
          onApplyScheduleHint={handleApplyScheduleHint}
          disabled={isPending}
        />
      ) : docType === TEACHING_DOCUMENT_TYPES.PROSEM ? (
        <ProsemFormSection
          value={prosem}
          onChange={setProsem}
          calendarContext={calendarContext}
          selectedAssignment={selectedAssignment}
          fieldErrors={fieldErrors}
          clearFieldError={clearFieldError}
          onApplyScheduleHint={handleApplyScheduleHint}
          disabled={isPending}
        />
      ) : docType === TEACHING_DOCUMENT_TYPES.CP_ATP ? (
        <section className="space-y-5 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
          <div className="border-b border-base-300 pb-3">
            <h2 className="text-sm font-semibold text-base-content">
              Komponen Capaian Pembelajaran (CP) &amp; Alur Tujuan Pembelajaran (ATP)
            </h2>
            <p className="mt-0.5 text-xs text-base-content/65">
              Susun rumusan CP dan turunkan menjadi urutan Tujuan Pembelajaran (TP) beserta estimasi Jam Pelajaran (JP).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="cp-phase"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Fase Kurikulum Merdeka <span className="text-error">*</span>
              </label>
              <select
                id="cp-phase"
                value={cpAtp.phase}
                disabled={isPending}
                onChange={(event) => {
                  setCpAtp((prev) => ({ ...prev, phase: event.target.value as CurriculumPhase }))
                  clearFieldError('content.phase')
                }}
                className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
              >
                {CURRICULUM_PHASE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cp-element"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Elemen Capaian Pembelajaran <span className="text-error">*</span>
              </label>
              <input
                id="cp-element"
                type="text"
                maxLength={200}
                value={cpAtp.element}
                disabled={isPending}
                onChange={(event) => {
                  setCpAtp((prev) => ({ ...prev, element: event.target.value }))
                  clearFieldError('content.element')
                }}
                placeholder="Contoh: Bilangan, Aljabar, Membaca dan Memirsa"
                className={`input min-h-11 w-full bg-base-100 text-base-content sm:min-h-10 ${
                  fieldErrors['content.element'] ? 'input-error' : 'border-base-300'
                }`}
              />
              {fieldErrors['content.element'] ? (
                <p className="mt-1 text-xs font-medium text-error">
                  {fieldErrors['content.element']}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="cp-statement"
              className="mb-1.5 block text-sm font-medium text-base-content"
            >
              Rumusan Capaian Pembelajaran (CP) <span className="text-error">*</span>
            </label>
            <textarea
              id="cp-statement"
              rows={4}
              maxLength={4000}
              value={cpAtp.cpStatement}
              disabled={isPending}
              onChange={(event) => {
                setCpAtp((prev) => ({ ...prev, cpStatement: event.target.value }))
                clearFieldError('content.cpStatement')
              }}
              placeholder="Salin atau tulis rumusan Capaian Pembelajaran sesuai Keputusan BSKAP Kemendikbudristek..."
              className={`textarea w-full bg-base-100 text-sm text-base-content ${
                fieldErrors['content.cpStatement'] ? 'textarea-error' : 'textarea-bordered'
              }`}
            />
            {fieldErrors['content.cpStatement'] ? (
              <p className="mt-1 text-xs font-medium text-error">
                {fieldErrors['content.cpStatement']}
              </p>
            ) : null}
          </div>

          {/* Daftar dinamis Alur Tujuan Pembelajaran (ATP) */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-base-content">
                  Alur Tujuan Pembelajaran (ATP) <span className="text-error">*</span>
                </p>
                <p className="text-xs text-base-content/65">
                  Urutkan Tujuan Pembelajaran dari awal hingga akhir semester ({cpAtp.learningObjectives.length}{' '}
                  TP · Total {totalCpAtpJp} JP).
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={Plus}
                disabled={isPending || cpAtp.learningObjectives.length >= 50}
                onClick={handleAddObjective}
              >
                Tambah TP
              </Button>
            </div>

            {fieldErrors['content.learningObjectives'] ? (
              <p className="text-xs font-medium text-error">
                {fieldErrors['content.learningObjectives']}
              </p>
            ) : null}

            <div className="space-y-3">
              {cpAtp.learningObjectives.map((item, idx) => (
                <div
                  key={`tp-row-${idx}`}
                  className="space-y-3 rounded-field border border-base-300 bg-base-200/35 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                      Tujuan Pembelajaran #{idx + 1}
                    </span>
                    {cpAtp.learningObjectives.length > 1 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        icon={Trash2}
                        disabled={isPending}
                        onClick={() => handleRemoveObjective(idx)}
                        className="text-error hover:bg-error/10 hover:text-error"
                      >
                        Hapus
                      </Button>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <label
                        htmlFor={`tp-code-${idx}`}
                        className="mb-1 block text-xs font-medium text-base-content"
                      >
                        Kode TP <span className="text-error">*</span>
                      </label>
                      <input
                        id={`tp-code-${idx}`}
                        type="text"
                        maxLength={30}
                        value={item.code}
                        disabled={isPending}
                        onChange={(event) => handleUpdateObjective(idx, 'code', event.target.value)}
                        placeholder="TP-1"
                        className={`input input-sm min-h-10 w-full bg-base-100 text-base-content ${
                          fieldErrors[`content.learningObjectives.${idx}.code`]
                            ? 'input-error'
                            : 'border-base-300'
                        }`}
                      />
                      {fieldErrors[`content.learningObjectives.${idx}.code`] ? (
                        <p className="mt-1 text-xs text-error">
                          {fieldErrors[`content.learningObjectives.${idx}.code`]}
                        </p>
                      ) : null}
                    </div>

                    <div className="sm:col-span-6">
                      <label
                        htmlFor={`tp-scope-${idx}`}
                        className="mb-1 block text-xs font-medium text-base-content"
                      >
                        Lingkup Materi (Opsional)
                      </label>
                      <input
                        id={`tp-scope-${idx}`}
                        type="text"
                        maxLength={300}
                        value={item.topicScope}
                        disabled={isPending}
                        onChange={(event) =>
                          handleUpdateObjective(idx, 'topicScope', event.target.value)
                        }
                        placeholder="Contoh: Operasi hitung bilangan bulat"
                        className="input input-sm min-h-10 w-full border-base-300 bg-base-100 text-base-content"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label
                        htmlFor={`tp-jp-${idx}`}
                        className="mb-1 block text-xs font-medium text-base-content"
                      >
                        Alokasi JP <span className="text-error">*</span>
                      </label>
                      <input
                        id={`tp-jp-${idx}`}
                        type="number"
                        min={1}
                        max={200}
                        value={item.jpAllocation}
                        disabled={isPending}
                        onChange={(event) =>
                          handleUpdateObjective(idx, 'jpAllocation', Number(event.target.value))
                        }
                        className={`input input-sm min-h-10 w-full bg-base-100 tabular-nums text-base-content ${
                          fieldErrors[`content.learningObjectives.${idx}.jpAllocation`]
                            ? 'input-error'
                            : 'border-base-300'
                        }`}
                      />
                      {fieldErrors[`content.learningObjectives.${idx}.jpAllocation`] ? (
                        <p className="mt-1 text-xs text-error">
                          {fieldErrors[`content.learningObjectives.${idx}.jpAllocation`]}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor={`tp-objective-${idx}`}
                      className="mb-1 block text-xs font-medium text-base-content"
                    >
                      Rumusan Tujuan Pembelajaran <span className="text-error">*</span>
                    </label>
                    <textarea
                      id={`tp-objective-${idx}`}
                      rows={2}
                      maxLength={1000}
                      value={item.objective}
                      disabled={isPending}
                      onChange={(event) =>
                        handleUpdateObjective(idx, 'objective', event.target.value)
                      }
                      placeholder="Contoh: Peserta didik mampu membaca, menulis, dan membandingkan bilangan bulat dalam konteks kehidupan sehari-hari."
                      className={`textarea w-full bg-base-100 text-sm text-base-content ${
                        fieldErrors[`content.learningObjectives.${idx}.objective`]
                          ? 'textarea-error'
                          : 'textarea-bordered'
                      }`}
                    />
                    {fieldErrors[`content.learningObjectives.${idx}.objective`] ? (
                      <p className="mt-1 text-xs text-error">
                        {fieldErrors[`content.learningObjectives.${idx}.objective`]}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="cp-notes"
              className="mb-1.5 block text-sm font-medium text-base-content"
            >
              Catatan Penyesuaian / Referensi (Opsional)
            </label>
            <textarea
              id="cp-notes"
              rows={2}
              maxLength={2000}
              value={cpAtp.notes}
              disabled={isPending}
              onChange={(event) => setCpAtp((prev) => ({ ...prev, notes: event.target.value }))}
              placeholder="Catatan tambahan terkait penyesuaian ATP dengan kalender sekolah atau kebutuhan belajar siswa..."
              className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
            />
          </div>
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
                Identitas fase, alokasi waktu, profil pelajar Pancasila, sarana prasarana, dan model pembelajaran.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label
                  htmlFor="ma-phase"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Fase Kurikulum Merdeka <span className="text-error">*</span>
                </label>
                <select
                  id="ma-phase"
                  value={modulAjar.phase}
                  disabled={isPending}
                  onChange={(event) =>
                    setModulAjar((prev) => ({
                      ...prev,
                      phase: event.target.value as CurriculumPhase,
                    }))
                  }
                  className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
                >
                  {CURRICULUM_PHASE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="ma-jp"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Alokasi Waktu (JP) <span className="text-error">*</span>
                </label>
                <input
                  id="ma-jp"
                  type="number"
                  min={1}
                  max={200}
                  value={modulAjar.jpAllocation}
                  disabled={isPending}
                  onChange={(event) => {
                    setModulAjar((prev) => ({ ...prev, jpAllocation: Number(event.target.value) }))
                    clearFieldError('content.jpAllocation')
                  }}
                  className={`input min-h-11 w-full bg-base-100 tabular-nums text-base-content sm:min-h-10 ${
                    fieldErrors['content.jpAllocation'] ? 'input-error' : 'border-base-300'
                  }`}
                />
                {fieldErrors['content.jpAllocation'] ? (
                  <p className="mt-1 text-xs font-medium text-error">
                    {fieldErrors['content.jpAllocation']}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="ma-model"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Model Pembelajaran
                </label>
                <input
                  id="ma-model"
                  type="text"
                  maxLength={300}
                  value={modulAjar.learningModel}
                  disabled={isPending}
                  onChange={(event) =>
                    setModulAjar((prev) => ({ ...prev, learningModel: event.target.value }))
                  }
                  placeholder="Contoh: Problem Based Learning (Tatap Muka)"
                  className="input min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
                />
              </div>
            </div>

            {/* Profil Pelajar Pancasila */}
            <div>
              <p className="mb-2 text-sm font-medium text-base-content">
                Dimensi Profil Pelajar Pancasila (Pilih yang relevan)
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PROFIL_PELAJAR_PANCASILA_DIMENSIONS.map((dimension) => {
                  const checked = modulAjar.pancasilaProfile.includes(dimension)
                  return (
                    <label
                      key={dimension}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-field border px-3 py-2 text-sm transition-colors ${
                        checked
                          ? 'border-primary bg-primary/10 text-base-content'
                          : 'border-base-300 bg-base-100 text-base-content/80 hover:bg-base-200/50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isPending}
                        onChange={() => handleTogglePancasilaDimension(dimension)}
                        className="checkbox checkbox-primary checkbox-sm"
                      />
                      <span>{dimension}</span>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="ma-initial-comp"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Kompetensi Awal (Opsional)
                </label>
                <textarea
                  id="ma-initial-comp"
                  rows={2}
                  maxLength={1500}
                  value={modulAjar.initialCompetency}
                  disabled={isPending}
                  onChange={(event) =>
                    setModulAjar((prev) => ({ ...prev, initialCompetency: event.target.value }))
                  }
                  placeholder="Pengetahuan atau keterampilan prasyarat yang perlu dimiliki peserta didik..."
                  className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
                />
              </div>

              <div>
                <label
                  htmlFor="ma-facilities"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Sarana dan Prasarana (Opsional)
                </label>
                <textarea
                  id="ma-facilities"
                  rows={2}
                  maxLength={1500}
                  value={modulAjar.facilitiesAndInfrastructure}
                  disabled={isPending}
                  onChange={(event) =>
                    setModulAjar((prev) => ({
                      ...prev,
                      facilitiesAndInfrastructure: event.target.value,
                    }))
                  }
                  placeholder="Buku paket, LKPD, proyektor, papan tulis, alat peraga..."
                  className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ma-target"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Target Peserta Didik (Opsional)
              </label>
              <input
                id="ma-target"
                type="text"
                maxLength={500}
                value={modulAjar.targetStudents}
                disabled={isPending}
                onChange={(event) =>
                  setModulAjar((prev) => ({ ...prev, targetStudents: event.target.value }))
                }
                placeholder="Contoh: Peserta didik reguler / tipikal (32 siswa)"
                className="input min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
              />
            </div>
          </section>

          {/* Modul Ajar — 2. Komponen Inti */}
          <section className="space-y-4 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
            <div className="border-b border-base-300 pb-3">
              <h2 className="text-sm font-semibold text-base-content">
                2. Komponen Inti (Modul Ajar)
              </h2>
              <p className="mt-0.5 text-xs text-base-content/65">
                Tujuan pembelajaran, pemahaman bermakna, langkah kegiatan (pendahuluan, inti, penutup), serta rencana asesmen.
              </p>
            </div>

            <div>
              <label
                htmlFor="ma-objectives"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Tujuan Pembelajaran <span className="text-error">*</span>
              </label>
              <textarea
                id="ma-objectives"
                rows={3}
                maxLength={3000}
                value={modulAjar.learningObjectives}
                disabled={isPending}
                onChange={(event) => {
                  setModulAjar((prev) => ({ ...prev, learningObjectives: event.target.value }))
                  clearFieldError('content.learningObjectives')
                }}
                placeholder="Tuliskan tujuan pembelajaran yang ingin dicapai pada modul ini..."
                className={`textarea w-full bg-base-100 text-sm text-base-content ${
                  fieldErrors['content.learningObjectives'] ? 'textarea-error' : 'textarea-bordered'
                }`}
              />
              {fieldErrors['content.learningObjectives'] ? (
                <p className="mt-1 text-xs font-medium text-error">
                  {fieldErrors['content.learningObjectives']}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="ma-meaningful"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Pemahaman Bermakna (Opsional)
                </label>
                <textarea
                  id="ma-meaningful"
                  rows={2}
                  maxLength={2000}
                  value={modulAjar.meaningfulUnderstanding}
                  disabled={isPending}
                  onChange={(event) =>
                    setModulAjar((prev) => ({
                      ...prev,
                      meaningfulUnderstanding: event.target.value,
                    }))
                  }
                  placeholder="Manfaat kontekstual yang akan diperoleh peserta didik setelah belajar..."
                  className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
                />
              </div>

              <div>
                <label
                  htmlFor="ma-trigger"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Pertanyaan Pemantik (Opsional)
                </label>
                <textarea
                  id="ma-trigger"
                  rows={2}
                  maxLength={2000}
                  value={modulAjar.triggerQuestions}
                  disabled={isPending}
                  onChange={(event) =>
                    setModulAjar((prev) => ({ ...prev, triggerQuestions: event.target.value }))
                  }
                  placeholder="Pertanyaan terbuka untuk menumbuhkan rasa ingin tahu peserta didik..."
                  className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="ma-opening"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Kegiatan Pendahuluan <span className="text-error">*</span>
              </label>
              <textarea
                id="ma-opening"
                rows={3}
                maxLength={3000}
                value={modulAjar.openingActivities}
                disabled={isPending}
                onChange={(event) => {
                  setModulAjar((prev) => ({ ...prev, openingActivities: event.target.value }))
                  clearFieldError('content.openingActivities')
                }}
                placeholder="Salam, doa, apersepsi, motivasi, dan penyampaian tujuan pembelajaran..."
                className={`textarea w-full bg-base-100 text-sm text-base-content ${
                  fieldErrors['content.openingActivities'] ? 'textarea-error' : 'textarea-bordered'
                }`}
              />
              {fieldErrors['content.openingActivities'] ? (
                <p className="mt-1 text-xs font-medium text-error">
                  {fieldErrors['content.openingActivities']}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="ma-core"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Kegiatan Inti <span className="text-error">*</span>
              </label>
              <textarea
                id="ma-core"
                rows={4}
                maxLength={5000}
                value={modulAjar.coreActivities}
                disabled={isPending}
                onChange={(event) => {
                  setModulAjar((prev) => ({ ...prev, coreActivities: event.target.value }))
                  clearFieldError('content.coreActivities')
                }}
                placeholder="Langkah-langkah pembelajaran utama (eksplorasi, diskusi, praktik, presentasi)..."
                className={`textarea w-full bg-base-100 text-sm text-base-content ${
                  fieldErrors['content.coreActivities'] ? 'textarea-error' : 'textarea-bordered'
                }`}
              />
              {fieldErrors['content.coreActivities'] ? (
                <p className="mt-1 text-xs font-medium text-error">
                  {fieldErrors['content.coreActivities']}
                </p>
              ) : null}
            </div>

            <div>
              <label
                htmlFor="ma-closing"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Kegiatan Penutup <span className="text-error">*</span>
              </label>
              <textarea
                id="ma-closing"
                rows={2}
                maxLength={3000}
                value={modulAjar.closingActivities}
                disabled={isPending}
                onChange={(event) => {
                  setModulAjar((prev) => ({ ...prev, closingActivities: event.target.value }))
                  clearFieldError('content.closingActivities')
                }}
                placeholder="Kesimpulan bersama, refleksi peserta didik, tindak lanjut, dan doa penutup..."
                className={`textarea w-full bg-base-100 text-sm text-base-content ${
                  fieldErrors['content.closingActivities'] ? 'textarea-error' : 'textarea-bordered'
                }`}
              />
              {fieldErrors['content.closingActivities'] ? (
                <p className="mt-1 text-xs font-medium text-error">
                  {fieldErrors['content.closingActivities']}
                </p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="ma-assessment"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Rencana Asesmen <span className="text-error">*</span>
                </label>
                <textarea
                  id="ma-assessment"
                  rows={3}
                  maxLength={3000}
                  value={modulAjar.assessment}
                  disabled={isPending}
                  onChange={(event) => {
                    setModulAjar((prev) => ({ ...prev, assessment: event.target.value }))
                    clearFieldError('content.assessment')
                  }}
                  placeholder="Asesmen diagnostik, formatif (observasi/LKPD), dan sumatif..."
                  className={`textarea w-full bg-base-100 text-sm text-base-content ${
                    fieldErrors['content.assessment'] ? 'textarea-error' : 'textarea-bordered'
                  }`}
                />
                {fieldErrors['content.assessment'] ? (
                  <p className="mt-1 text-xs font-medium text-error">
                    {fieldErrors['content.assessment']}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="ma-enrichment"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Pengayaan dan Remedial (Opsional)
                </label>
                <textarea
                  id="ma-enrichment"
                  rows={3}
                  maxLength={2000}
                  value={modulAjar.enrichmentAndRemedial}
                  disabled={isPending}
                  onChange={(event) =>
                    setModulAjar((prev) => ({
                      ...prev,
                      enrichmentAndRemedial: event.target.value,
                    }))
                  }
                  placeholder="Tindak lanjut bagi peserta didik yang sudah melampaui atau belum mencapai tujuan..."
                  className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
                />
              </div>
            </div>
          </section>

          {/* Modul Ajar — 3. Lampiran Teks */}
          <section className="space-y-3 rounded-box border border-base-300 bg-base-100 p-4 sm:p-6">
            <div className="border-b border-base-300 pb-3">
              <h2 className="text-sm font-semibold text-base-content">
                3. Lampiran (Bahan Bacaan, Glosarium, &amp; Daftar Pustaka)
              </h2>
              <p className="mt-0.5 text-xs text-base-content/65">
                Opsional — tuliskan ringkasan bahan bacaan guru/siswa, glosarium istilah penting, atau daftar pustaka.
              </p>
            </div>

            <textarea
              id="ma-appendix"
              rows={3}
              maxLength={3000}
              value={modulAjar.appendixNotes}
              disabled={isPending}
              onChange={(event) =>
                setModulAjar((prev) => ({ ...prev, appendixNotes: event.target.value }))
              }
              placeholder="Contoh: Buku Matematika Kelas VII Kemendikbudristek (2022), LKPD terlampir..."
              className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
            />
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
                Format: {storageInfo.allowedFormatsLabel} · Maksimal {storageInfo.maxFileSizeLabel}.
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
                  className="btn btn-outline btn-xs gap-1"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Unduh</span>
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  icon={Trash2}
                  disabled={isPending}
                  onClick={() => {
                    setRemoveAttachment(true)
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
                onClick={() => setRemoveAttachment(false)}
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
                disabled={isPending}
                onChange={handleFileChange}
                className="file-input file-input-bordered w-full bg-base-100 text-sm text-base-content"
              />
              {selectedFile ? (
                <p className="text-xs text-base-content/75">
                  File siap diunggah: <strong className="font-medium">{selectedFile.name}</strong> (
                  {formatMaterialFileSize(selectedFile.size)})
                </p>
              ) : null}
              {fileError ? <p className="text-xs font-medium text-error">{fileError}</p> : null}
            </div>
          ) : storageInfo.disabledByAdmin ? (
            <p className="text-xs text-base-content/70">
              Unggah lampiran baru sedang dinonaktifkan oleh Admin sekolah. Lampiran yang sudah ada
              tetap dapat diunduh atau dihapus jika tidak diperlukan.
            </p>
          ) : null}
        </section>
      ) : null}

      {/* Tombol Aksi */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={isPending}
          onClick={() => void navigate({ href: backTarget })}
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={Save}
          loading={isPending}
          loadingLabel="Menyimpan perangkat ajar..."
        >
          {isEditMode ? 'Simpan Perubahan Draft' : 'Simpan sebagai Draft'}
        </Button>
      </div>
    </form>
  )
}
