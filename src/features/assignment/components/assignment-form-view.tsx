import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  BookOpen,
  ClipboardList,
  Info,
  Lock,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { FormErrorAlert } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import {
  useAssignmentDetailQuery,
  useAssignmentOptionsQuery,
  useCreateAssignmentMutation,
  useUpdateAssignmentMutation,
} from '@/features/assignment/queries/assignment-queries'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  DEFAULT_ASSIGNMENT_QUESTION_MAX_SCORE,
  ONLINE_ASSIGNMENT_STATUS,
  type OnlineAssignmentStatus,
  ONLINE_ASSIGNMENT_STATUS_LABELS,
} from '@/shared/constants/assignment'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  type MultipleChoiceOptionLabel,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPE_VALUES,
  type QuestionType,
} from '@/shared/constants/question-bank'
import {
  type OnlineAssignmentFormSearchParams,
  onlineAssignmentPayloadSchema,
} from '@/shared/schemas/assignment'
import type {
  AssignmentBankQuestionOptionDto,
  OnlineAssignmentDetailDto,
  OnlineAssignmentQuestionOptionDto,
} from '@/shared/types/assignment'
import { isUuid } from '@/shared/utils/uuid'
import { BankQuestionPickerModal } from './bank-question-picker-modal'

interface DraftQuestion {
  clientKey: string
  id: string | null
  questionItemId: string | null
  questionType: QuestionType
  questionText: string
  options: OnlineAssignmentQuestionOptionDto[]
  answerKey: string
  scoringRubric: string
  maxScore: string
}

function createClientKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function createDefaultMultipleChoiceOptions(): OnlineAssignmentQuestionOptionDto[] {
  return [
    { label: 'A', text: '' },
    { label: 'B', text: '' },
    { label: 'C', text: '' },
    { label: 'D', text: '' },
  ]
}

function createEmptyQuestion(type: QuestionType = 'pilihan_ganda'): DraftQuestion {
  return {
    clientKey: createClientKey(),
    id: null,
    questionItemId: null,
    questionType: type,
    questionText: '',
    options: createDefaultMultipleChoiceOptions(),
    answerKey: type === 'pilihan_ganda' ? 'A' : '',
    scoringRubric: '',
    maxScore: String(DEFAULT_ASSIGNMENT_QUESTION_MAX_SCORE),
  }
}

function isoToLocalDateTimeInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function localDateTimeInputToIso(localValue: string): string | null {
  const trimmed = localValue.trim()
  if (!trimmed) return null
  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString()
}

function mapDetailToDraftQuestions(detail: OnlineAssignmentDetailDto): DraftQuestion[] {
  return detail.questions.map((q) => ({
    clientKey: q.id || createClientKey(),
    id: q.id,
    questionItemId: q.questionItemId,
    questionType: q.questionType,
    questionText: q.questionText,
    options:
      q.options && q.options.length >= 2
        ? q.options.map((opt) => ({ label: opt.label, text: opt.text }))
        : createDefaultMultipleChoiceOptions(),
    answerKey: q.answerKey,
    scoringRubric: q.scoringRubric ?? '',
    maxScore: String(q.maxScore),
  }))
}

export interface AssignmentFormViewProps {
  searchState: OnlineAssignmentFormSearchParams
}

// Halaman formulir buat / ubah Tugas Online (/tugas/form) — khusus Guru
export function AssignmentFormView({ searchState }: AssignmentFormViewProps) {
  const { goBack } = useBackNavigation({
    explicitReturnTo: searchState.redirect,
    fallbackTo: '/tugas',
  })
  const confirm = useConfirm()
  const toast = useToast()

  const isEditMode = isUuid(searchState.id)
  const optionsQuery = useAssignmentOptionsQuery()
  const detailQuery = useAssignmentDetailQuery(isEditMode ? (searchState.id ?? null) : null)

  const createMutation = useCreateAssignmentMutation()
  const updateMutation = useUpdateAssignmentMutation()

  const activeAcademicYear = optionsQuery.data?.activeAcademicYear ?? null
  const assignments = optionsQuery.data?.assignments ?? []
  const allAssessments = optionsQuery.data?.assessments ?? []
  const detail = detailQuery.data ?? null

  const [initializedKey, setInitializedKey] = useState<string | null>(null)
  const [subjectAssignmentId, setSubjectAssignmentId] = useState('')
  const [assessmentId, setAssessmentId] = useState('')
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [openAtInput, setOpenAtInput] = useState('')
  const [dueAtInput, setDueAtInput] = useState('')
  const [questions, setQuestions] = useState<DraftQuestion[]>([])
  const [formError, setFormError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  const [bankPickerModal, setBankPickerModal] = useState<{
    open: boolean
    row: string | null
  }>({ open: false, row: null })

  // Inisialisasi nilai formulir dari data detail (mode ubah) atau default penugasan (mode buat baru)
  useEffect(() => {
    if (optionsQuery.isLoading) return

    if (isEditMode) {
      if (!detail) return
      const key = `edit:${detail.id}:${detail.updatedAt}`
      if (initializedKey === key) return

      setSubjectAssignmentId(detail.subjectAssignmentId)
      setAssessmentId(detail.assessmentId ?? '')
      setTitle(detail.title)
      setInstructions(detail.instructions ?? '')
      setOpenAtInput(isoToLocalDateTimeInput(detail.openAt))
      setDueAtInput(isoToLocalDateTimeInput(detail.dueAt))
      setQuestions(mapDetailToDraftQuestions(detail))
      setFormError(null)
      setFieldErrors({})
      setInitializedKey(key)
      return
    }

    const key = `create:${searchState.subjectAssignmentId ?? ''}:${assignments.length}`
    if (initializedKey === key) return

    const preferredAssignment =
      searchState.subjectAssignmentId &&
      assignments.some((a) => a.id === searchState.subjectAssignmentId)
        ? searchState.subjectAssignmentId
        : assignments.length === 1
          ? assignments[0].id
          : ''

    setSubjectAssignmentId(preferredAssignment)
    setAssessmentId('')
    setTitle('')
    setInstructions('')
    setOpenAtInput('')
    setDueAtInput('')
    setQuestions([])
    setFormError(null)
    setFieldErrors({})
    setInitializedKey(key)
  }, [
    isEditMode,
    detail,
    optionsQuery.isLoading,
    assignments,
    searchState.subjectAssignmentId,
    initializedKey,
  ])

  const isQuestionsLocked = Boolean(isEditMode && detail?.isQuestionsLocked)
  const isPublished = Boolean(
    isEditMode && detail?.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED,
  )
  const isSubmitting = createMutation.isPending || updateMutation.isPending

  const assignmentSelectOptions = useMemo(
    () =>
      assignments.map((item) => ({
        value: item.id,
        label: item.label,
      })),
    [assignments],
  )

  const filteredAssessmentOptions = useMemo(() => {
    const matched = allAssessments.filter(
      (item) => item.subjectAssignmentId === subjectAssignmentId,
    )
    return [
      { value: '', label: 'Tidak ditautkan ke asesmen (opsional)' },
      ...matched.map((item) => ({
        value: item.id,
        label: `${item.title} — ${item.categoryName} (${item.date})`,
      })),
    ]
  }, [allAssessments, subjectAssignmentId])

  const questionTypeSelectOptions = useMemo(
    () =>
      QUESTION_TYPE_VALUES.map((type) => ({
        value: type,
        label: QUESTION_TYPE_LABELS[type],
      })),
    [],
  )

  const existingQuestionItemIds = useMemo(
    () =>
      new Set(
        questions
          .map((q) => q.questionItemId)
          .filter((id): id is string => Boolean(id)),
      ),
    [questions],
  )

  const totalMaxScore = useMemo(() => {
    const sum = questions.reduce((acc, q) => {
      const parsed = Number(q.maxScore)
      return acc + (Number.isFinite(parsed) && parsed > 0 ? parsed : 0)
    }, 0)
    return Number(sum.toFixed(2))
  }, [questions])

  const handleAssignmentChange = (nextAssignmentId: string) => {
    if (isQuestionsLocked) return
    setSubjectAssignmentId(nextAssignmentId)
    // Kosongkan asesmen bila tidak cocok dengan penugasan baru
    const stillValidAssessment = allAssessments.some(
      (item) => item.id === assessmentId && item.subjectAssignmentId === nextAssignmentId,
    )
    if (!stillValidAssessment) {
      setAssessmentId('')
    }
    // Lepaskan tautan butir_soal_id agar tidak merujuk ke penugasan lain (isi soal tetap aman)
    setQuestions((prev) => prev.map((q) => ({ ...q, questionItemId: null })))
  }

  const handleAddManualQuestion = () => {
    if (isQuestionsLocked) return
    setQuestions((prev) => [...prev, createEmptyQuestion('pilihan_ganda')])
  }

  const handleAddFromBank = (picked: AssignmentBankQuestionOptionDto[]) => {
    if (isQuestionsLocked) return
    const nextItems: DraftQuestion[] = picked.map((item) => ({
      clientKey: createClientKey(),
      id: null,
      questionItemId: item.id,
      questionType: item.questionType,
      questionText: item.questionText,
      options:
        item.options && item.options.length >= 2
          ? item.options.map((opt) => ({ label: opt.label, text: opt.text }))
          : createDefaultMultipleChoiceOptions(),
      answerKey: item.answerKey,
      scoringRubric: item.scoringRubric ?? '',
      maxScore: String(DEFAULT_ASSIGNMENT_QUESTION_MAX_SCORE),
    }))
    setQuestions((prev) => [...prev, ...nextItems])
  }

  const updateQuestion = (index: number, updater: (prev: DraftQuestion) => DraftQuestion) => {
    if (isQuestionsLocked) return
    setQuestions((prev) => prev.map((item, i) => (i === index ? updater(item) : item)))
  }

  const moveQuestion = (index: number, direction: -1 | 1) => {
    if (isQuestionsLocked) return
    const target = index + direction
    if (target < 0 || target >= questions.length) return
    setQuestions((prev) => {
      const copy = [...prev]
      const temp = copy[index]
      copy[index] = copy[target]
      copy[target] = temp
      return copy
    })
  }

  const removeQuestion = (index: number) => {
    if (isQuestionsLocked) return
    setQuestions((prev) => prev.filter((_, i) => i !== index))
  }

  const handleQuestionTypeChange = (index: number, nextType: QuestionType) => {
    updateQuestion(index, (q) => {
      if (q.questionType === nextType) return q
      if (nextType === 'pilihan_ganda') {
        const opts =
          q.options.length >= 2 ? q.options : createDefaultMultipleChoiceOptions()
        return {
          ...q,
          questionType: nextType,
          options: opts,
          answerKey: opts[0]?.label ?? 'A',
        }
      }
      return {
        ...q,
        questionType: nextType,
        answerKey: '',
      }
    })
  }

  const handleOptionTextChange = (qIndex: number, optIndex: number, text: string) => {
    updateQuestion(qIndex, (q) => ({
      ...q,
      options: q.options.map((opt, idx) => (idx === optIndex ? { ...opt, text } : opt)),
    }))
  }

  const handleAddOption = (qIndex: number) => {
    updateQuestion(qIndex, (q) => {
      if (q.options.length >= MULTIPLE_CHOICE_OPTION_LABELS.length) return q
      const nextLabel = MULTIPLE_CHOICE_OPTION_LABELS[q.options.length]
      return {
        ...q,
        options: [...q.options, { label: nextLabel, text: '' }],
      }
    })
  }

  const handleRemoveOption = (qIndex: number, optIndex: number) => {
    updateQuestion(qIndex, (q) => {
      if (q.options.length <= 2) return q
      const filtered = q.options.filter((_, idx) => idx !== optIndex)
      const reindexed: OnlineAssignmentQuestionOptionDto[] = filtered.map((opt, idx) => ({
        label: MULTIPLE_CHOICE_OPTION_LABELS[idx] as MultipleChoiceOptionLabel,
        text: opt.text,
      }))
      const validLabels = new Set(reindexed.map((o) => o.label))
      return {
        ...q,
        options: reindexed,
        answerKey: validLabels.has(q.answerKey as MultipleChoiceOptionLabel)
          ? q.answerKey
          : reindexed[0].label,
      }
    })
  }

  const handleSubmit = async (targetStatus: OnlineAssignmentStatus) => {
    setFormError(null)
    setFieldErrors({})

    const candidatePayload = {
      subjectAssignmentId,
      assessmentId: assessmentId || null,
      title,
      instructions,
      status: targetStatus,
      openAt: localDateTimeInputToIso(openAtInput),
      dueAt: localDateTimeInputToIso(dueAtInput),
      questions: questions.map((q) => ({
        id: q.id,
        questionItemId: q.questionItemId,
        questionType: q.questionType,
        questionText: q.questionText,
        options:
          q.questionType === 'pilihan_ganda'
            ? q.options.map((opt) => ({ label: opt.label, text: opt.text }))
            : null,
        answerKey: q.answerKey,
        scoringRubric: q.scoringRubric,
        maxScore: Number(q.maxScore),
      })),
    }

    const parsed = onlineAssignmentPayloadSchema.safeParse(candidatePayload)
    if (!parsed.success) {
      const nextFieldErrors: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.')
        if (key && !nextFieldErrors[key]) {
          nextFieldErrors[key] = issue.message
        }
      }
      setFieldErrors(nextFieldErrors)
      setFormError(parsed.error.issues[0]?.message ?? 'Periksa kembali isian formulir tugas.')
      return
    }

    // Konfirmasi sebelum menerbitkan tugas baru atau draft ke kelas
    if (
      targetStatus === ONLINE_ASSIGNMENT_STATUS.PUBLISHED &&
      (!isEditMode || !isPublished)
    ) {
      const selectedAssignment = assignments.find((a) => a.id === parsed.data.subjectAssignmentId)
      const confirmed = await confirm({
        variant: 'info',
        title: 'Simpan dan Terbitkan Tugas?',
        description: `Tugas "${parsed.data.title}" (${parsed.data.questions.length} soal) akan langsung diterbitkan ke ${selectedAssignment?.label ?? 'kelas terpilih'}. Soal tugas akan terkunci otomatis begitu ada siswa yang mulai mengerjakan.`,
        confirmLabel: 'Ya, Terbitkan',
        cancelLabel: 'Batal',
      })
      if (!confirmed) return
    }

    try {
      if (isEditMode && searchState.id) {
        await updateMutation.mutateAsync({ id: searchState.id, payload: parsed.data })
        toast.success(
          targetStatus === ONLINE_ASSIGNMENT_STATUS.PUBLISHED && !isPublished
            ? 'Tugas berhasil disimpan dan diterbitkan ke kelas.'
            : 'Perubahan tugas berhasil disimpan.',
        )
      } else {
        await createMutation.mutateAsync(parsed.data)
        toast.success(
          targetStatus === ONLINE_ASSIGNMENT_STATUS.PUBLISHED
            ? 'Tugas baru berhasil dibuat dan diterbitkan ke kelas.'
            : 'Tugas baru berhasil disimpan sebagai Draft.',
        )
      }
      void goBack()
    } catch (error) {
      const msg = getErrorMessage(error, 'Gagal menyimpan tugas. Silakan periksa isian Anda.')
      setFormError(msg)
      toast.error(msg)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditMode ? 'Ubah Tugas Online' : 'Buat Tugas Online'}
        description={
          isEditMode
            ? 'Perbarui pengaturan jadwal, informasi tugas, atau daftar soal sebelum dikerjakan siswa.'
            : 'Susun soal dari Bank Soal atau tulis langsung, atur urutan dan skor, lalu simpan sebagai Draft atau langsung terbitkan.'
        }
        onBack={() => void goBack()}
        backLabel="Kembali ke Daftar Tugas"
        actions={
          isEditMode && detail ? (
            <Badge
              variant={
                detail.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED ? 'success' : 'warning'
              }
              size="md"
            >
              {ONLINE_ASSIGNMENT_STATUS_LABELS[detail.status]}
            </Badge>
          ) : undefined
        }
      />

      {optionsQuery.isLoading || (isEditMode && detailQuery.isLoading) ? (
        <LoadingState variant="form" rows={6} />
      ) : !activeAcademicYear ? (
        <Card>
          <EmptyState
            icon={AlertCircle}
            title="Belum ada tahun ajaran aktif"
            description="Hubungi Admin sekolah untuk mengaktifkan tahun ajaran sebelum membuat tugas."
          />
        </Card>
      ) : isEditMode && (detailQuery.isError || !detail) ? (
        <Card>
          <EmptyState
            icon={AlertCircle}
            title="Tugas tidak ditemukan"
            description="Tugas mungkin sudah dihapus atau Anda tidak memiliki akses untuk membukanya."
            action={
              <Button type="button" variant="outline" onClick={() => void goBack()}>
                Kembali ke Daftar Tugas
              </Button>
            }
          />
        </Card>
      ) : assignments.length === 0 ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Belum ada penugasan mengajar"
            description="Anda belum terdaftar mengampu mata pelajaran pada tahun ajaran aktif."
          />
        </Card>
      ) : (
        <div className="space-y-6">
          <FormErrorAlert message={formError} />

          {/* Peringatan soal terkunci apabila sudah ada siswa yang mulai mengerjakan */}
          {isQuestionsLocked && detail ? (
            <div className="flex items-start gap-3 rounded-box border border-warning/50 bg-warning/10 p-4 text-sm text-base-content">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div className="space-y-1">
                <p className="font-semibold">Soal Tugas Sudah Terkunci</p>
                <p className="text-xs leading-relaxed text-base-content/80">
                  Sudah ada{' '}
                  <span className="font-semibold tabular-nums">{detail.startedAttemptCount}</span>{' '}
                  siswa yang mulai atau mengumpulkan tugas ini. Susunan soal, isi soal, pilihan
                  jawaban, kunci jawaban, dan skor maksimal tidak dapat diubah lagi. Anda masih
                  dapat memperbarui judul, petunjuk pengerjaan, tenggat, atau tautan asesmen.
                </p>
              </div>
            </div>
          ) : null}

          {/* Bagian 1: Informasi & Jadwal Tugas */}
          <Card className="space-y-4">
            <div className="border-b border-base-300 pb-3">
              <h2 className="text-base font-semibold text-base-content">
                1. Informasi & Jadwal Tugas
              </h2>
              <p className="text-xs text-base-content/65">
                Pilih kelas dan mata pelajaran, tulis petunjuk singkat, dan atur tenggat pengumpulan.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Select
                label="Kelas & Mata Pelajaran"
                required
                placeholder="Pilih kelas dan mata pelajaran..."
                options={assignmentSelectOptions}
                value={subjectAssignmentId}
                disabled={isQuestionsLocked || isSubmitting}
                error={fieldErrors.subjectAssignmentId}
                onChange={handleAssignmentChange}
              />

              <Select
                label="Tautkan ke Asesmen di Menu Nilai (Opsional)"
                options={filteredAssessmentOptions}
                value={assessmentId}
                disabled={!subjectAssignmentId || isSubmitting}
                error={fieldErrors.assessmentId}
                helperText="Opsional — agar nilai tugas nanti dapat diteruskan ke asesmen yang dipilih."
                onChange={setAssessmentId}
              />
            </div>

            <Input
              label="Judul Tugas"
              required
              placeholder="Contoh: Tugas Bab 2 — Persamaan Linear Satu Variabel"
              value={title}
              disabled={isSubmitting}
              error={fieldErrors.title}
              onChange={setTitle}
            />

            <div>
              <label
                htmlFor="assignment-instructions"
                className="mb-1.5 block text-sm font-medium text-base-content"
              >
                Petunjuk Pengerjaan (Opsional)
              </label>
              <textarea
                id="assignment-instructions"
                rows={3}
                className="textarea textarea-bordered w-full text-sm leading-relaxed"
                placeholder="Tuliskan arahan pengerjaan untuk siswa, misalnya: Kerjakan dengan teliti dan periksa kembali sebelum mengumpulkan..."
                value={instructions}
                disabled={isSubmitting}
                onChange={(e) => setInstructions(e.target.value)}
              />
              {fieldErrors.instructions ? (
                <p className="mt-1 text-xs text-error">{fieldErrors.instructions}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                type="datetime-local"
                label="Waktu Buka Tugas (Opsional)"
                value={openAtInput}
                disabled={isSubmitting}
                error={fieldErrors.openAt}
                helperText="Kosongkan bila tugas boleh langsung dikerjakan begitu diterbitkan."
                onChange={setOpenAtInput}
              />

              <Input
                type="datetime-local"
                label="Tenggat Pengumpulan"
                required
                value={dueAtInput}
                disabled={isSubmitting}
                error={fieldErrors.dueAt}
                helperText="Wajib diisi sebelum menerbitkan tugas. Pengumpulan lewat tenggat ditolak otomatis."
                onChange={setDueAtInput}
              />
            </div>

            <div className="flex items-start gap-2.5 rounded-box border border-base-300 bg-base-200/40 p-3 text-xs text-base-content/80">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
              <p>
                <strong>Ketentuan Tugas Online:</strong> Setiap siswa hanya memiliki{' '}
                <strong>1 kali kesempatan</strong> mengerjakan, tidak dapat mengumpulkan melewati
                tenggat, dan nilai beserta kunci jawaban baru dapat dilihat siswa setelah Anda
                menerbitkan hasil penilaian.
              </p>
            </div>
          </Card>

          {/* Bagian 2: Daftar Soal Tugas */}
          <Card className="space-y-4">
            <div className="flex flex-col gap-3 border-b border-base-300 pb-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-base-content">
                  2. Daftar Soal Tugas ({questions.length})
                </h2>
                <p className="text-xs text-base-content/65 tabular-nums">
                  Total Skor Maksimal:{' '}
                  <span className="font-semibold text-base-content">{totalMaxScore}</span> • Bisa
                  kombinasi Pilihan Ganda dan Uraian.
                </p>
              </div>

              {!isQuestionsLocked ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={BookOpen}
                    disabled={!subjectAssignmentId || isSubmitting}
                    onClick={() =>
                      setBankPickerModal({ open: true, row: subjectAssignmentId })
                    }
                  >
                    Ambil dari Bank Soal
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={Plus}
                    disabled={!subjectAssignmentId || isSubmitting}
                    onClick={handleAddManualQuestion}
                  >
                    Tulis Soal Baru
                  </Button>
                </div>
              ) : null}
            </div>

            {fieldErrors.questions ? (
              <p className="text-xs font-medium text-error">{fieldErrors.questions}</p>
            ) : null}

            {questions.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Belum ada soal di dalam tugas ini"
                description={
                  subjectAssignmentId
                    ? 'Ambil butir soal dari Bank Soal Anda atau tulis soal baru langsung di sini.'
                    : 'Pilih Kelas & Mata Pelajaran terlebih dahulu untuk mulai menambahkan soal.'
                }
                compact
                action={
                  subjectAssignmentId && !isQuestionsLocked ? (
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        icon={BookOpen}
                        onClick={() =>
                          setBankPickerModal({ open: true, row: subjectAssignmentId })
                        }
                      >
                        Ambil dari Bank Soal
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        icon={Plus}
                        onClick={handleAddManualQuestion}
                      >
                        Tulis Soal Baru
                      </Button>
                    </div>
                  ) : undefined
                }
              />
            ) : (
              <div className="space-y-4">
                {questions.map((q, index) => {
                  const qPrefix = `questions.${index}`
                  const questionTextError = fieldErrors[`${qPrefix}.questionText`]
                  const maxScoreError = fieldErrors[`${qPrefix}.maxScore`]
                  const answerKeyError = fieldErrors[`${qPrefix}.answerKey`]
                  const optionsError = fieldErrors[`${qPrefix}.options`]

                  return (
                    <div
                      key={q.clientKey}
                      className="space-y-3 rounded-box border border-base-300 bg-base-200/20 p-4"
                    >
                      {/* Header tiap soal: nomor urut, sumber, tombol urutan & hapus */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300/70 pb-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="neutral" size="sm" className="tabular-nums">
                            Soal #{index + 1}
                          </Badge>
                          <Badge variant="secondary" size="xs">
                            {q.questionItemId ? 'Dari Bank Soal' : 'Tulis Langsung'}
                          </Badge>
                        </div>

                        {!isQuestionsLocked ? (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              icon={ArrowUp}
                              aria-label="Naikkan urutan soal"
                              disabled={index === 0 || isSubmitting}
                              onClick={() => moveQuestion(index, -1)}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              icon={ArrowDown}
                              aria-label="Turunkan urutan soal"
                              disabled={index === questions.length - 1 || isSubmitting}
                              onClick={() => moveQuestion(index, 1)}
                            />
                            <Button
                              type="button"
                              variant="ghost"
                              size="xs"
                              icon={Trash2}
                              aria-label="Hapus soal ini"
                              className="text-error hover:bg-error/10"
                              disabled={isSubmitting}
                              onClick={() => removeQuestion(index)}
                            />
                          </div>
                        ) : null}
                      </div>

                      {/* Jenis soal & Skor maksimal */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <Select
                          label="Jenis Soal"
                          size="sm"
                          options={questionTypeSelectOptions}
                          value={q.questionType}
                          disabled={isQuestionsLocked || isSubmitting}
                          onChange={(val) =>
                            handleQuestionTypeChange(index, val as QuestionType)
                          }
                        />
                        <Input
                          type="number"
                          label="Skor Maksimal"
                          size="sm"
                          required
                          min={0.5}
                          max={1000}
                          step="any"
                          value={q.maxScore}
                          disabled={isQuestionsLocked || isSubmitting}
                          error={maxScoreError}
                          onChange={(val) =>
                            updateQuestion(index, (prev) => ({ ...prev, maxScore: val }))
                          }
                        />
                      </div>

                      {/* Isi Pertanyaan */}
                      <div>
                        <label
                          htmlFor={`question-text-${q.clientKey}`}
                          className="mb-1 block text-xs font-medium text-base-content/80"
                        >
                          Isi Soal <span className="text-error">*</span>
                        </label>
                        <textarea
                          id={`question-text-${q.clientKey}`}
                          rows={3}
                          className={`textarea textarea-bordered w-full text-sm ${
                            questionTextError ? 'textarea-error' : ''
                          }`}
                          placeholder="Tuliskan pertanyaan soal secara jelas..."
                          value={q.questionText}
                          disabled={isQuestionsLocked || isSubmitting}
                          onChange={(e) =>
                            updateQuestion(index, (prev) => ({
                              ...prev,
                              questionText: e.target.value,
                            }))
                          }
                        />
                        {questionTextError ? (
                          <p className="mt-1 text-xs text-error">{questionTextError}</p>
                        ) : null}
                      </div>

                      {/* Pilihan Ganda atau Pedoman Jawaban Uraian */}
                      {q.questionType === 'pilihan_ganda' ? (
                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-base-content/80">
                              Pilihan Jawaban & Kunci <span className="text-error">*</span>
                            </span>
                            {!isQuestionsLocked &&
                            q.options.length < MULTIPLE_CHOICE_OPTION_LABELS.length ? (
                              <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                icon={Plus}
                                disabled={isSubmitting}
                                onClick={() => handleAddOption(index)}
                              >
                                Tambah Pilihan
                              </Button>
                            ) : null}
                          </div>

                          <div className="space-y-2">
                            {q.options.map((opt, optIdx) => {
                              const optError =
                                fieldErrors[`${qPrefix}.options.${optIdx}.text`]
                              const isSelectedKey =
                                q.answerKey.trim().toUpperCase() === opt.label
                              return (
                                <div key={opt.label} className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-base-content">
                                      <input
                                        type="radio"
                                        name={`answer-key-${q.clientKey}`}
                                        className="radio radio-success radio-xs"
                                        checked={isSelectedKey}
                                        disabled={isQuestionsLocked || isSubmitting}
                                        onChange={() =>
                                          updateQuestion(index, (prev) => ({
                                            ...prev,
                                            answerKey: opt.label,
                                          }))
                                        }
                                      />
                                      <span className="w-4 text-center">{opt.label}.</span>
                                    </label>
                                    <Input
                                      size="sm"
                                      hideLabel
                                      ariaLabel={`Pilihan ${opt.label}`}
                                      placeholder={`Isi pilihan ${opt.label}...`}
                                      value={opt.text}
                                      disabled={isQuestionsLocked || isSubmitting}
                                      invalid={Boolean(optError)}
                                      onChange={(val) =>
                                        handleOptionTextChange(index, optIdx, val)
                                      }
                                    />
                                    {!isQuestionsLocked && q.options.length > 2 ? (
                                      <Button
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        icon={Trash2}
                                        aria-label={`Hapus pilihan ${opt.label}`}
                                        disabled={isSubmitting}
                                        onClick={() => handleRemoveOption(index, optIdx)}
                                      />
                                    ) : null}
                                  </div>
                                  {optError ? (
                                    <p className="pl-10 text-xs text-error">{optError}</p>
                                  ) : null}
                                </div>
                              )
                            })}
                          </div>

                          <p className="text-[11px] text-base-content/60">
                            Pilih lingkaran di sebelah kiri huruf pilihan untuk menandai kunci
                            jawaban yang benar.
                          </p>
                          {optionsError ? (
                            <p className="text-xs text-error">{optionsError}</p>
                          ) : null}
                          {answerKeyError ? (
                            <p className="text-xs text-error">{answerKeyError}</p>
                          ) : null}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          <div>
                            <label
                              htmlFor={`answer-key-${q.clientKey}`}
                              className="mb-1 block text-xs font-medium text-base-content/80"
                            >
                              Pedoman / Kunci Jawaban <span className="text-error">*</span>
                            </label>
                            <textarea
                              id={`answer-key-${q.clientKey}`}
                              rows={3}
                              className={`textarea textarea-bordered w-full text-sm ${
                                answerKeyError ? 'textarea-error' : ''
                              }`}
                              placeholder="Tuliskan pokok jawaban yang diharapkan..."
                              value={q.answerKey}
                              disabled={isQuestionsLocked || isSubmitting}
                              onChange={(e) =>
                                updateQuestion(index, (prev) => ({
                                  ...prev,
                                  answerKey: e.target.value,
                                }))
                              }
                            />
                            {answerKeyError ? (
                              <p className="mt-1 text-xs text-error">{answerKeyError}</p>
                            ) : null}
                          </div>

                          <div>
                            <label
                              htmlFor={`rubric-${q.clientKey}`}
                              className="mb-1 block text-xs font-medium text-base-content/80"
                            >
                              Pedoman Penskoran (Opsional)
                            </label>
                            <textarea
                              id={`rubric-${q.clientKey}`}
                              rows={3}
                              className="textarea textarea-bordered w-full text-sm"
                              placeholder="Misalnya: Jawaban lengkap & benar = skor penuh, langkah benar hasil kurang tepat = setengah skor..."
                              value={q.scoringRubric}
                              disabled={isQuestionsLocked || isSubmitting}
                              onChange={(e) =>
                                updateQuestion(index, (prev) => ({
                                  ...prev,
                                  scoringRubric: e.target.value,
                                }))
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}

                {/* Tombol tambah cepat di bagian bawah daftar soal */}
                {!isQuestionsLocked ? (
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={BookOpen}
                      disabled={!subjectAssignmentId || isSubmitting}
                      onClick={() =>
                        setBankPickerModal({ open: true, row: subjectAssignmentId })
                      }
                    >
                      Ambil dari Bank Soal
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={Plus}
                      disabled={!subjectAssignmentId || isSubmitting}
                      onClick={handleAddManualQuestion}
                    >
                      Tambah Soal Baru
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </Card>

          {/* Bilah aksi simpan */}
          <Card padding="sm">
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => void goBack()}
              >
                Batal
              </Button>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                {!isPublished ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      icon={Save}
                      loading={isSubmitting}
                      onClick={() => void handleSubmit(ONLINE_ASSIGNMENT_STATUS.DRAFT)}
                    >
                      Simpan Draft
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      icon={Send}
                      loading={isSubmitting}
                      onClick={() => void handleSubmit(ONLINE_ASSIGNMENT_STATUS.PUBLISHED)}
                    >
                      Simpan & Terbitkan
                    </Button>
                  </>
                ) : (
                  <Button
                    type="button"
                    variant="primary"
                    icon={Save}
                    loading={isSubmitting}
                    onClick={() => void handleSubmit(ONLINE_ASSIGNMENT_STATUS.PUBLISHED)}
                  >
                    Simpan Perubahan
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      <BankQuestionPickerModal
        open={bankPickerModal.open}
        subjectAssignmentId={bankPickerModal.row}
        existingQuestionItemIds={existingQuestionItemIds}
        onClose={() => setBankPickerModal({ open: false, row: null })}
        onAddQuestions={handleAddFromBank}
      />
    </div>
  )
}
