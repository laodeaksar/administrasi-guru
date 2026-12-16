import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  ClipboardList,
  Info,
  Lock,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  addMultipleChoiceOption,
  FormErrorAlert,
  MultipleChoiceOptionsEditor,
  removeMultipleChoiceOption,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import {
  useAssignmentDetailQuery,
  useAssignmentOptionsQuery,
  useCreateAssignmentMutation,
  useUpdateAssignmentMutation,
} from '@/features/assignment/queries/assignment-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  DEFAULT_ASSIGNMENT_QUESTION_MAX_SCORE,
  ONLINE_ASSIGNMENT_STATUS,
  type OnlineAssignmentStatus,
  ONLINE_ASSIGNMENT_STATUS_LABELS,
} from '@/shared/constants/assignment'
import {
  QUESTION_TYPE_LABELS,
  QUESTION_TYPE_VALUES,
  type QuestionType,
} from '@/shared/constants/question-bank'
import {
  onlineAssignmentPayloadSchema,
  onlineAssignmentQuestionInputSchema,
} from '@/shared/schemas/assignment'
import type {
  AssignmentBankQuestionOptionDto,
  OnlineAssignmentDetailDto,
  OnlineAssignmentQuestionOptionDto,
} from '@/shared/types/assignment'
import { isUuid } from '@/shared/utils/uuid'
import { BankQuestionPickerModal } from './bank-question-picker-modal'

type WizardStep = 1 | 2 | 3

const WIZARD_STEPS: ReadonlyArray<{ step: WizardStep; label: string; shortLabel: string }> = [
  { step: 1, label: 'Info & Jadwal', shortLabel: 'Info' },
  { step: 2, label: 'Daftar Soal', shortLabel: 'Soal' },
  { step: 3, label: 'Ringkasan', shortLabel: 'Ringkasan' },
]

const STEP_1_FIELD_KEYS = new Set([
  'subjectAssignmentId',
  'assessmentId',
  'title',
  'instructions',
  'openAt',
  'dueAt',
])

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

interface FormSnapshotValues {
  subjectAssignmentId: string
  assessmentId: string
  title: string
  instructions: string
  openAtInput: string
  dueAtInput: string
  questions: DraftQuestion[]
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

function formatReadableLocalDateTime(localValue: string): string {
  const trimmed = localValue.trim()
  if (!trimmed) return '—'
  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) return trimmed
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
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

function serializeFormSnapshot(values: FormSnapshotValues): string {
  return JSON.stringify({
    subjectAssignmentId: values.subjectAssignmentId,
    assessmentId: values.assessmentId,
    title: values.title,
    instructions: values.instructions,
    openAtInput: values.openAtInput,
    dueAtInput: values.dueAtInput,
    questions: values.questions.map((q) => ({
      id: q.id,
      questionItemId: q.questionItemId,
      questionType: q.questionType,
      questionText: q.questionText,
      options: q.questionType === 'pilihan_ganda' ? q.options : null,
      answerKey: q.answerKey,
      scoringRubric: q.scoringRubric,
      maxScore: q.maxScore,
    })),
  })
}

export interface AssignmentFormModalProps {
  open: boolean
  assignmentId?: string | null
  defaultSubjectAssignmentId?: string
  onClose: () => void
  onSaved?: () => void
}

// Modal bertahap (3 langkah: Info & Jadwal → Daftar Soal → Ringkasan) untuk Buat & Ubah Tugas Online
export function AssignmentFormModal({
  open,
  assignmentId = null,
  defaultSubjectAssignmentId,
  onClose,
  onSaved,
}: AssignmentFormModalProps) {
  const confirm = useConfirm()
  const toast = useToast()

  const isEditMode = isUuid(assignmentId)
  const optionsQuery = useAssignmentOptionsQuery()
  const detailQuery = useAssignmentDetailQuery(open && isEditMode ? assignmentId : null)

  const createMutation = useCreateAssignmentMutation()
  const updateMutation = useUpdateAssignmentMutation()

  const activeAcademicYear = optionsQuery.data?.activeAcademicYear ?? null
  const assignments = useMemo(
    () => optionsQuery.data?.assignments ?? [],
    [optionsQuery.data?.assignments],
  )
  const allAssessments = useMemo(
    () => optionsQuery.data?.assessments ?? [],
    [optionsQuery.data?.assessments],
  )
  const detail = detailQuery.data ?? null

  const [activeStep, setActiveStep] = useState<WizardStep>(1)
  const [initializedKey, setInitializedKey] = useState<string | null>(null)
  const [initialSnapshot, setInitialSnapshot] = useState<string>('')
  const [isConfirmingDialog, setIsConfirmingDialog] = useState(false)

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

  // Reset state inisialisasi ketika modal ditutup agar pembukaan berikutnya selalu segar di Langkah 1
  useEffect(() => {
    if (!open) {
      setInitializedKey(null)
      setInitialSnapshot('')
      setActiveStep(1)
      setFormError(null)
      setFieldErrors({})
      setBankPickerModal({ open: false, row: null })
      setIsConfirmingDialog(false)
    }
  }, [open])

  // Inisialisasi nilai formulir dari detail tugas (mode Ubah) atau nilai awal (mode Buat Baru)
  useEffect(() => {
    if (!open || optionsQuery.isLoading) return

    if (isEditMode) {
      if (!detail || detail.id !== assignmentId) return
      const key = `edit:${detail.id}:${detail.updatedAt}`
      if (initializedKey === key) return

      const initialValues: FormSnapshotValues = {
        subjectAssignmentId: detail.subjectAssignmentId,
        assessmentId: detail.assessmentId ?? '',
        title: detail.title,
        instructions: detail.instructions ?? '',
        openAtInput: isoToLocalDateTimeInput(detail.openAt),
        dueAtInput: isoToLocalDateTimeInput(detail.dueAt),
        questions: mapDetailToDraftQuestions(detail),
      }

      setSubjectAssignmentId(initialValues.subjectAssignmentId)
      setAssessmentId(initialValues.assessmentId)
      setTitle(initialValues.title)
      setInstructions(initialValues.instructions)
      setOpenAtInput(initialValues.openAtInput)
      setDueAtInput(initialValues.dueAtInput)
      setQuestions(initialValues.questions)
      setInitialSnapshot(serializeFormSnapshot(initialValues))
      setActiveStep(1)
      setFormError(null)
      setFieldErrors({})
      setInitializedKey(key)
      return
    }

    const key = `create:${defaultSubjectAssignmentId ?? ''}:${assignments.length}`
    if (initializedKey === key) return

    const preferredAssignment =
      defaultSubjectAssignmentId &&
      assignments.some((item) => item.id === defaultSubjectAssignmentId)
        ? defaultSubjectAssignmentId
        : assignments.length === 1
          ? assignments[0].id
          : ''

    const initialValues: FormSnapshotValues = {
      subjectAssignmentId: preferredAssignment,
      assessmentId: '',
      title: '',
      instructions: '',
      openAtInput: '',
      dueAtInput: '',
      questions: [],
    }

    setSubjectAssignmentId(initialValues.subjectAssignmentId)
    setAssessmentId('')
    setTitle('')
    setInstructions('')
    setOpenAtInput('')
    setDueAtInput('')
    setQuestions([])
    setInitialSnapshot(serializeFormSnapshot(initialValues))
    setActiveStep(1)
    setFormError(null)
    setFieldErrors({})
    setInitializedKey(key)
  }, [
    open,
    isEditMode,
    assignmentId,
    detail,
    optionsQuery.isLoading,
    assignments,
    defaultSubjectAssignmentId,
    initializedKey,
  ])

  const isQuestionsLocked = Boolean(isEditMode && detail?.isQuestionsLocked)
  const isPublished = Boolean(
    isEditMode && detail?.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED,
  )
  const isSubmitting = createMutation.isPending || updateMutation.isPending
  const isInitialLoading = optionsQuery.isLoading || (isEditMode && detailQuery.isLoading)

  const currentSnapshot = useMemo(
    () =>
      serializeFormSnapshot({
        subjectAssignmentId,
        assessmentId,
        title,
        instructions,
        openAtInput,
        dueAtInput,
        questions,
      }),
    [subjectAssignmentId, assessmentId, title, instructions, openAtInput, dueAtInput, questions],
  )

  const isDirty = Boolean(initializedKey && initialSnapshot && currentSnapshot !== initialSnapshot)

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
        questions.map((q) => q.questionItemId).filter((id): id is string => Boolean(id)),
      ),
    [questions],
  )

  const questionStats = useMemo(() => {
    let multipleChoiceCount = 0
    let essayCount = 0
    let maxScoreSum = 0

    for (const q of questions) {
      if (q.questionType === 'pilihan_ganda') {
        multipleChoiceCount += 1
      } else {
        essayCount += 1
      }
      const parsed = Number(q.maxScore)
      if (Number.isFinite(parsed) && parsed > 0) {
        maxScoreSum += parsed
      }
    }

    return {
      total: questions.length,
      multipleChoiceCount,
      essayCount,
      totalMaxScore: Number(maxScoreSum.toFixed(2)),
    }
  }, [questions])

  const selectedAssignmentLabel = useMemo(
    () => assignments.find((item) => item.id === subjectAssignmentId)?.label ?? 'Belum dipilih',
    [assignments, subjectAssignmentId],
  )

  const selectedAssessmentLabel = useMemo(() => {
    if (!assessmentId) return 'Tidak ditautkan ke asesmen'
    const matched = allAssessments.find((item) => item.id === assessmentId)
    return matched ? `${matched.title} — ${matched.categoryName} (${matched.date})` : '—'
  }, [allAssessments, assessmentId])

  // Permintaan menutup modal: minta konfirmasi lewat useConfirm jika ada perubahan belum disimpan
  const handleRequestClose = useCallback(async () => {
    if (isSubmitting || bankPickerModal.open || isConfirmingDialog) return

    if (!isDirty) {
      onClose()
      return
    }

    setIsConfirmingDialog(true)
    try {
      const confirmed = await confirm({
        variant: 'warning',
        title: 'Buang Perubahan Belum Disimpan?',
        description:
          'Anda sudah mengisi atau mengubah data tugas ini. Jika modal ditutup sekarang, perubahan yang belum disimpan akan hilang.',
        confirmLabel: 'Ya, Tutup & Buang',
        cancelLabel: 'Lanjutkan Mengisi',
      })
      if (confirmed) {
        onClose()
      }
    } finally {
      setIsConfirmingDialog(false)
    }
  }, [isSubmitting, bankPickerModal.open, isConfirmingDialog, isDirty, confirm, onClose])

  const handleAssignmentChange = (nextAssignmentId: string) => {
    if (isQuestionsLocked) return
    setSubjectAssignmentId(nextAssignmentId)
    const stillValidAssessment = allAssessments.some(
      (item) => item.id === assessmentId && item.subjectAssignmentId === nextAssignmentId,
    )
    if (!stillValidAssessment) {
      setAssessmentId('')
    }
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
        const opts = q.options.length >= 2 ? q.options : createDefaultMultipleChoiceOptions()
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
    updateQuestion(qIndex, (q) => ({
      ...q,
      options: addMultipleChoiceOption(q.options),
    }))
  }

  const handleRemoveOption = (qIndex: number, optIndex: number) => {
    updateQuestion(qIndex, (q) => {
      const next = removeMultipleChoiceOption(q.options, optIndex, q.answerKey)
      return {
        ...q,
        options: next.options,
        answerKey: next.answerKey,
      }
    })
  }

  // Validasi Langkah 1 (Info & Jadwal) memakai skema Zod yang sama dengan server
  const validateStep1 = (): boolean => {
    const parsed = onlineAssignmentPayloadSchema.safeParse({
      subjectAssignmentId,
      assessmentId: assessmentId || null,
      title,
      instructions,
      status: ONLINE_ASSIGNMENT_STATUS.DRAFT,
      openAt: localDateTimeInputToIso(openAtInput),
      dueAt: localDateTimeInputToIso(dueAtInput),
      questions: [],
    })

    if (parsed.success) {
      setFormError(null)
      setFieldErrors({})
      return true
    }

    const nextFieldErrors: Record<string, string> = {}
    let firstMessage: string | null = null
    for (const issue of parsed.error.issues) {
      const rootKey = String(issue.path[0] ?? '')
      if (!STEP_1_FIELD_KEYS.has(rootKey)) continue
      const key = issue.path.join('.')
      if (key && !nextFieldErrors[key]) {
        nextFieldErrors[key] = issue.message
      }
      if (!firstMessage) {
        firstMessage = issue.message
      }
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setFormError(firstMessage ?? 'Periksa kembali informasi dan jadwal tugas pada Langkah 1.')
      return false
    }

    setFormError(null)
    setFieldErrors({})
    return true
  }

  // Validasi Langkah 2 (Daftar Soal): seluruh soal yang sudah ditambahkan wajib lengkap dan valid
  const validateStep2 = (): boolean => {
    const nextFieldErrors: Record<string, string> = {}
    let firstMessage: string | null = null

    questions.forEach((q, index) => {
      const parsed = onlineAssignmentQuestionInputSchema.safeParse({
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
      })

      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const key = ['questions', String(index), ...issue.path.map(String)].join('.')
          if (!nextFieldErrors[key]) {
            nextFieldErrors[key] = issue.message
          }
          if (!firstMessage) {
            firstMessage = `Soal #${index + 1}: ${issue.message}`
          }
        }
      }
    })

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setFormError(firstMessage ?? 'Periksa kembali kelengkapan butir soal pada Langkah 2.')
      return false
    }

    setFormError(null)
    setFieldErrors({})
    return true
  }

  const handleGoToStep = (targetStep: WizardStep) => {
    if (isSubmitting || targetStep === activeStep) return

    // Pindah mundur selalu diizinkan tanpa menghilangkan isian
    if (targetStep < activeStep) {
      setFormError(null)
      setActiveStep(targetStep)
      return
    }

    // Pindah maju wajib melewati validasi langkah yang dilewati
    if (activeStep === 1) {
      if (!validateStep1()) return
      if (targetStep === 3 && !validateStep2()) {
        setActiveStep(2)
        return
      }
      setActiveStep(targetStep)
      return
    }

    if (activeStep === 2 && targetStep === 3) {
      if (!validateStep2()) return
      setActiveStep(3)
    }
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
      let firstIssueStep: WizardStep | null = null

      for (const issue of parsed.error.issues) {
        const key = issue.path.join('.')
        const rootKey = String(issue.path[0] ?? '')
        if (key && !nextFieldErrors[key]) {
          nextFieldErrors[key] = issue.message
        }
        if (firstIssueStep === null) {
          if (STEP_1_FIELD_KEYS.has(rootKey)) {
            firstIssueStep = 1
          } else if (rootKey === 'questions') {
            firstIssueStep = 2
          }
        }
      }

      setFieldErrors(nextFieldErrors)
      setFormError(parsed.error.issues[0]?.message ?? 'Periksa kembali isian formulir tugas.')
      if (firstIssueStep !== null && firstIssueStep !== activeStep) {
        setActiveStep(firstIssueStep)
      }
      return
    }

    // Konfirmasi sebelum menerbitkan tugas baru atau draft ke kelas
    if (
      targetStatus === ONLINE_ASSIGNMENT_STATUS.PUBLISHED &&
      (!isEditMode || !isPublished)
    ) {
      setIsConfirmingDialog(true)
      let confirmed = false
      try {
        confirmed = await confirm({
          variant: 'info',
          title: 'Simpan dan Terbitkan Tugas?',
          description: `Tugas "${parsed.data.title}" (${parsed.data.questions.length} soal) akan langsung diterbitkan ke ${selectedAssignmentLabel}. Soal tugas akan terkunci otomatis begitu ada siswa yang mulai mengerjakan.`,
          confirmLabel: 'Ya, Terbitkan',
          cancelLabel: 'Batal',
        })
      } finally {
        setIsConfirmingDialog(false)
      }
      if (!confirmed) return
    }

    try {
      if (isEditMode && assignmentId) {
        await updateMutation.mutateAsync({ id: assignmentId, payload: parsed.data })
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
      onSaved?.()
      onClose()
    } catch (error) {
      const msg = getErrorMessage(error, 'Gagal menyimpan tugas. Silakan periksa isian Anda.')
      setFormError(msg)
      toast.error(msg)
    }
  }

  const canInteractWithForm =
    !isInitialLoading &&
    Boolean(activeAcademicYear) &&
    assignments.length > 0 &&
    (!isEditMode || Boolean(detail && !detailQuery.isError))

  const missingPublishRequirements: string[] = []
  if (!dueAtInput.trim()) {
    missingPublishRequirements.push('tenggat pengumpulan (Langkah 1)')
  }
  if (questions.length < 1) {
    missingPublishRequirements.push('minimal 1 butir soal (Langkah 2)')
  }

  // Penunjuk 3 langkah tetap di bagian kepala modal
  const stepperHeader = canInteractWithForm ? (
    <nav aria-label="Tahapan formulir tugas">
      <ol className="flex items-center justify-between gap-2">
        {WIZARD_STEPS.map((item, idx) => {
          const isCurrent = activeStep === item.step
          const isCompleted = activeStep > item.step
          return (
            <li
              key={item.step}
              className={`flex items-center ${idx < WIZARD_STEPS.length - 1 ? 'flex-1' : 'shrink-0'}`}
            >
              <button
                type="button"
                disabled={isSubmitting}
                aria-current={isCurrent ? 'step' : undefined}
                onClick={() => handleGoToStep(item.step)}
                className={`group flex min-h-9 items-center gap-2 rounded-btn px-1.5 py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isCurrent
                    ? 'text-primary'
                    : isCompleted
                      ? 'text-base-content hover:text-primary'
                      : 'text-base-content/55 hover:text-base-content'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors ${
                    isCurrent
                      ? 'bg-primary text-primary-content'
                      : isCompleted
                        ? 'bg-success/15 text-success'
                        : 'border border-base-300 bg-base-100 text-base-content/65'
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" /> : item.step}
                </span>
                <span className="whitespace-nowrap text-xs font-medium sm:text-sm">
                  <span className="sm:hidden">{item.shortLabel}</span>
                  <span className="hidden sm:inline">{item.label}</span>
                </span>
              </button>

              {idx < WIZARD_STEPS.length - 1 ? (
                <div
                  aria-hidden="true"
                  className={`mx-2 h-px flex-1 transition-colors ${
                    activeStep > item.step ? 'bg-success/50' : 'bg-base-300'
                  }`}
                />
              ) : null}
            </li>
          )
        })}
      </ol>
    </nav>
  ) : undefined

  // Kaki modal adaptif per langkah
  const modalFooter = canInteractWithForm ? (
    <div className="flex w-full flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2">
        {activeStep === 1 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={isSubmitting}
            onClick={() => void handleRequestClose()}
            className="w-full sm:w-auto"
          >
            Batal
          </Button>
        ) : (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={ArrowLeft}
            disabled={isSubmitting}
            onClick={() => handleGoToStep((activeStep - 1) as WizardStep)}
            className="w-full sm:w-auto"
          >
            Kembali
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {activeStep === 1 ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isSubmitting}
            onClick={() => handleGoToStep(2)}
            className="w-full sm:w-auto"
          >
            <span>Lanjut: Daftar Soal</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Button>
        ) : activeStep === 2 ? (
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isSubmitting}
            onClick={() => handleGoToStep(3)}
            className="w-full sm:w-auto"
          >
            <span>Lanjut: Ringkasan</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Button>
        ) : !isPublished ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={Save}
              loading={isSubmitting}
              onClick={() => void handleSubmit(ONLINE_ASSIGNMENT_STATUS.DRAFT)}
              className="w-full sm:w-auto"
            >
              Simpan Draft
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={Send}
              loading={isSubmitting}
              onClick={() => void handleSubmit(ONLINE_ASSIGNMENT_STATUS.PUBLISHED)}
              className="w-full sm:w-auto"
            >
              Simpan & Terbitkan
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="primary"
            size="sm"
            icon={Save}
            loading={isSubmitting}
            onClick={() => void handleSubmit(ONLINE_ASSIGNMENT_STATUS.PUBLISHED)}
            className="w-full sm:w-auto"
          >
            Simpan Perubahan
          </Button>
        )}
      </div>
    </div>
  ) : (
    <Button type="button" variant="ghost" size="sm" onClick={onClose}>
      Tutup
    </Button>
  )

  return (
    <>
      <Modal
        open={open}
        onClose={() => void handleRequestClose()}
        size="2xl"
        title={isEditMode ? 'Ubah Tugas Online' : 'Buat Tugas Online'}
        description={
          isEditMode && detail
            ? `Status saat ini: ${ONLINE_ASSIGNMENT_STATUS_LABELS[detail.status]} · Perbarui info, jadwal, atau daftar soal secara bertahap.`
            : 'Ikuti 3 langkah ringkas untuk menyusun informasi tugas, soal, dan memeriksa ringkasan sebelum menyimpan.'
        }
        headerExtra={stepperHeader}
        scrollKey={activeStep}
        closeOnEscape={!bankPickerModal.open && !isConfirmingDialog && !isSubmitting}
        closeOnBackdrop={!bankPickerModal.open && !isConfirmingDialog && !isSubmitting}
        footer={modalFooter}
      >
        {isInitialLoading ? (
          <LoadingState variant="form" rows={5} />
        ) : !activeAcademicYear ? (
          <EmptyState
            icon={AlertCircle}
            title="Belum ada tahun ajaran aktif"
            description="Hubungi Admin sekolah untuk mengaktifkan tahun ajaran sebelum membuat tugas."
            compact
          />
        ) : isEditMode && (detailQuery.isError || !detail) ? (
          <EmptyState
            icon={AlertCircle}
            title="Tugas tidak ditemukan"
            description="Tugas mungkin sudah dihapus atau Anda tidak memiliki akses untuk membukanya."
            compact
          />
        ) : assignments.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada penugasan mengajar"
            description="Anda belum terdaftar mengampu mata pelajaran pada tahun ajaran aktif."
            compact
          />
        ) : (
          <div className="space-y-4">
            <FormErrorAlert message={formError} />

            {/* Peringatan soal terkunci apabila sudah ada siswa yang mulai mengerjakan */}
            {isQuestionsLocked && detail ? (
              <div className="flex items-start gap-3 rounded-box border border-warning/50 bg-warning/10 p-3.5 text-sm text-base-content">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                <div className="space-y-0.5">
                  <p className="font-semibold">Soal Tugas Sudah Terkunci</p>
                  <p className="text-xs leading-relaxed text-base-content/80">
                    Sudah ada{' '}
                    <span className="font-semibold tabular-nums">{detail.startedAttemptCount}</span>{' '}
                    siswa yang mulai mengerjakan. Susunan soal, isi soal, pilihan jawaban, kunci, dan
                    skor maksimal tidak dapat diubah lagi. Anda masih dapat memperbarui judul,
                    petunjuk, tenggat, atau tautan asesmen.
                  </p>
                </div>
              </div>
            ) : null}

            {/* LANGKAH 1: INFORMASI & JADWAL */}
            {activeStep === 1 ? (
              <div className="space-y-4">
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
                    htmlFor="modal-assignment-instructions"
                    className="mb-1.5 block text-sm font-medium text-base-content"
                  >
                    Petunjuk Pengerjaan (Opsional)
                  </label>
                  <textarea
                    id="modal-assignment-instructions"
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
                    <strong>Ketentuan Tugas Online:</strong> Setiap siswa memiliki{' '}
                    <strong>1 kali kesempatan</strong> mengerjakan, tidak dapat mengumpulkan melewati
                    tenggat, dan nilai beserta kunci jawaban baru dapat dilihat siswa setelah Anda
                    menerbitkan hasil penilaian.
                  </p>
                </div>
              </div>
            ) : null}

            {/* LANGKAH 2: DAFTAR SOAL */}
            {activeStep === 2 ? (
              <div className="space-y-4">
                <div className="flex flex-col gap-3 border-b border-base-300 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-semibold text-base-content sm:text-base">
                      Daftar Soal Tugas
                    </h3>
                    <p className="text-xs text-base-content/70 tabular-nums">
                      <span>{questionStats.total} soal</span>
                      <span aria-hidden="true"> · </span>
                      <span>{questionStats.multipleChoiceCount} Pilihan Ganda</span>
                      <span aria-hidden="true"> · </span>
                      <span>{questionStats.essayCount} Uraian</span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        Total skor maks{' '}
                        <strong className="text-base-content">{questionStats.totalMaxScore}</strong>
                      </span>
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
                    description="Ambil butir soal dari Bank Soal Anda atau tulis soal baru langsung di sini. Anda tetap dapat melanjutkan ke Ringkasan bila ingin menyimpan Draft terlebih dahulu."
                    compact
                    action={
                      !isQuestionsLocked ? (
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
                            <div className="flex items-center gap-2 text-xs text-base-content/70">
                              <span className="font-semibold text-base-content tabular-nums">
                                Soal #{index + 1}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{q.questionItemId ? 'Dari Bank Soal' : 'Tulis Langsung'}</span>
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
                              htmlFor={`modal-question-text-${q.clientKey}`}
                              className="mb-1 block text-xs font-medium text-base-content/80"
                            >
                              Isi Soal <span className="text-error">*</span>
                            </label>
                            <textarea
                              id={`modal-question-text-${q.clientKey}`}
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
                            <MultipleChoiceOptionsEditor
                              options={q.options}
                              answerKey={q.answerKey}
                              disabled={isSubmitting}
                              locked={isQuestionsLocked}
                              onAnswerKeyChange={(label) =>
                                updateQuestion(index, (prev) => ({
                                  ...prev,
                                  answerKey: label,
                                }))
                              }
                              onOptionTextChange={(optIdx, val) =>
                                handleOptionTextChange(index, optIdx, val)
                              }
                              onAddOption={() => handleAddOption(index)}
                              onRemoveOption={(optIdx) => handleRemoveOption(index, optIdx)}
                              optionErrors={q.options.map(
                                (_, optIdx) => fieldErrors[`${qPrefix}.options.${optIdx}.text`],
                              )}
                              optionsError={optionsError}
                              answerKeyError={answerKeyError}
                            />
                          ) : (
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                              <div>
                                <label
                                  htmlFor={`modal-answer-key-${q.clientKey}`}
                                  className="mb-1 block text-xs font-medium text-base-content/80"
                                >
                                  Pedoman / Kunci Jawaban <span className="text-error">*</span>
                                </label>
                                <textarea
                                  id={`modal-answer-key-${q.clientKey}`}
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
                                  htmlFor={`modal-rubric-${q.clientKey}`}
                                  className="mb-1 block text-xs font-medium text-base-content/80"
                                >
                                  Pedoman Penskoran (Opsional)
                                </label>
                                <textarea
                                  id={`modal-rubric-${q.clientKey}`}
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
              </div>
            ) : null}

            {/* LANGKAH 3: RINGKASAN & SIMPAN */}
            {activeStep === 3 ? (
              <div className="space-y-4">
                {!isPublished && missingPublishRequirements.length > 0 ? (
                  <div className="flex items-start gap-3 rounded-box border border-warning/50 bg-warning/10 p-3.5 text-sm text-base-content">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                    <div className="space-y-0.5">
                      <p className="font-semibold">Belum Lengkap untuk Langsung Diterbitkan</p>
                      <p className="text-xs leading-relaxed text-base-content/80">
                        Untuk menerbitkan tugas ke kelas, lengkapi{' '}
                        <strong>{missingPublishRequirements.join(' dan ')}</strong>. Anda tetap dapat
                        menyimpannya sebagai <strong>Draft</strong> sekarang dan melengkapinya nanti.
                      </p>
                    </div>
                  </div>
                ) : null}

                {/* Ringkasan Informasi & Jadwal */}
                <div className="rounded-box border border-base-300 bg-base-100">
                  <div className="flex items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
                    <h3 className="text-sm font-semibold text-base-content">
                      1. Informasi & Jadwal Tugas
                    </h3>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      icon={Pencil}
                      disabled={isSubmitting}
                      onClick={() => handleGoToStep(1)}
                    >
                      Ubah Info
                    </Button>
                  </div>

                  <dl className="grid grid-cols-1 gap-x-6 gap-y-3 p-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-xs text-base-content/60">Kelas & Mata Pelajaran</dt>
                      <dd className="mt-0.5 font-medium text-base-content">
                        {selectedAssignmentLabel}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-base-content/60">Judul Tugas</dt>
                      <dd className="mt-0.5 font-medium text-base-content">
                        {title.trim() || '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-base-content/60">Waktu Buka</dt>
                      <dd className="mt-0.5 text-base-content tabular-nums">
                        {openAtInput.trim()
                          ? formatReadableLocalDateTime(openAtInput)
                          : 'Langsung saat diterbitkan'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-base-content/60">Tenggat Pengumpulan</dt>
                      <dd
                        className={`mt-0.5 tabular-nums ${
                          dueAtInput.trim()
                            ? 'font-medium text-base-content'
                            : 'text-warning'
                        }`}
                      >
                        {dueAtInput.trim()
                          ? formatReadableLocalDateTime(dueAtInput)
                          : 'Belum ditentukan'}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-xs text-base-content/60">Tautan Asesmen Nilai</dt>
                      <dd className="mt-0.5 text-base-content">{selectedAssessmentLabel}</dd>
                    </div>
                    {instructions.trim() ? (
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-base-content/60">Petunjuk Pengerjaan</dt>
                        <dd className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-base-content/85">
                          {instructions.trim()}
                        </dd>
                      </div>
                    ) : null}
                  </dl>
                </div>

                {/* Ringkasan Daftar Soal */}
                <div className="rounded-box border border-base-300 bg-base-100">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 px-4 py-3">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-semibold text-base-content">
                        2. Ringkasan Daftar Soal
                      </h3>
                      <p className="text-xs text-base-content/65 tabular-nums">
                        {questionStats.total} soal · {questionStats.multipleChoiceCount} Pilihan
                        Ganda · {questionStats.essayCount} Uraian · Total skor maks{' '}
                        <strong className="text-base-content">{questionStats.totalMaxScore}</strong>
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      icon={Pencil}
                      disabled={isSubmitting}
                      onClick={() => handleGoToStep(2)}
                    >
                      Ubah Soal
                    </Button>
                  </div>

                  {questions.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-base-content/65">
                      Belum ada soal yang ditambahkan. Klik <strong>Ubah Soal</strong> untuk
                      menambahkan soal dari Bank Soal atau menulis soal baru.
                    </div>
                  ) : (
                    <ol className="divide-y divide-base-300">
                      {questions.map((q, index) => (
                        <li
                          key={q.clientKey}
                          className="flex items-start justify-between gap-3 px-4 py-3 text-sm"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="line-clamp-2 text-base-content">
                              <span className="mr-1.5 font-semibold tabular-nums">
                                {index + 1}.
                              </span>
                              {q.questionText.trim() || '(Isi soal kosong)'}
                            </p>
                            <p className="text-xs text-base-content/65 tabular-nums">
                              {QUESTION_TYPE_LABELS[q.questionType]}
                              {q.questionType === 'pilihan_ganda'
                                ? ` · Kunci: ${q.answerKey.trim().toUpperCase() || '—'}`
                                : ''}
                              {q.questionItemId ? ' · Bank Soal' : ' · Tulis Langsung'}
                            </p>
                          </div>
                          <span className="shrink-0 text-xs font-medium text-base-content/80 tabular-nums">
                            Skor {q.maxScore}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {isEditMode && detail ? (
                  <div className="flex items-center justify-between rounded-box border border-base-300 bg-base-200/40 px-4 py-2.5 text-xs text-base-content/75">
                    <span>Status Tugas Saat Ini</span>
                    <Badge
                      variant={
                        detail.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED ? 'success' : 'warning'
                      }
                      size="sm"
                    >
                      {ONLINE_ASSIGNMENT_STATUS_LABELS[detail.status]}
                    </Badge>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </Modal>

      <BankQuestionPickerModal
        open={bankPickerModal.open}
        subjectAssignmentId={bankPickerModal.row}
        existingQuestionItemIds={existingQuestionItemIds}
        onClose={() => setBankPickerModal({ open: false, row: null })}
        onAddQuestions={handleAddFromBank}
      />
    </>
  )
}
