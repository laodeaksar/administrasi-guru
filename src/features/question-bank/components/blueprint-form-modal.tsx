import { useForm } from '@tanstack/react-form'
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  ClipboardList,
  Save,
  Square,
  Trash2,
} from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import {
  extractFieldError,
  FieldError,
  mapZodIssuesToFormFields,
  SubmitButton,
  TextareaField,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
import { SearchInput } from '@/components/ui/search-input'
import { useToast } from '@/components/ui/toast'
import {
  useAssignmentQuestionsQuery,
  useCreateBlueprintMutation,
  useQuestionBlueprintDetailQuery,
  useUpdateBlueprintMutation,
} from '@/features/question-bank/queries/question-bank-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  QUESTION_DIFFICULTY_LABELS,
  QUESTION_DIFFICULTY_OPTIONS,
  QUESTION_DIFFICULTY_VALUES,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPE_OPTIONS,
  QUESTION_TYPE_VALUES,
  type QuestionDifficulty,
  type QuestionType,
} from '@/shared/constants/question-bank'
import {
  type QuestionBlueprintPayload,
  questionBlueprintPayloadSchema,
} from '@/shared/schemas/question-bank'
import type {
  QuestionBankAssignmentOptionDto,
  QuestionBlueprintDetailDto,
  QuestionItemDto,
} from '@/shared/types/question-bank'

export interface BlueprintFormModalProps {
  open: boolean
  editingBlueprintId: string | null
  assignments: QuestionBankAssignmentOptionDto[]
  defaultAssignmentId?: string
  onClose: () => void
}

interface DraftBlueprintItem {
  questionItemId: string
  questionNumber: number | ''
  scoreWeight: number | ''
  indicator: string
  // Snapshot ringkas untuk pratinjau langsung sebelum tersimpan
  learningObjectiveCode: string | null
  learningObjective: string
  questionType: QuestionType
  difficulty: QuestionDifficulty
  questionText: string
}

interface BlueprintFormValues {
  subjectAssignmentId: string
  title: string
  assessmentLabel: string
  notes: string
  items: DraftBlueprintItem[]
}

function toBlueprintPayloadCandidate(value: BlueprintFormValues) {
  return {
    subjectAssignmentId: value.subjectAssignmentId,
    title: value.title,
    assessmentLabel: value.assessmentLabel,
    notes: value.notes,
    items: value.items.map((item) => ({
      questionItemId: item.questionItemId,
      questionNumber: item.questionNumber === '' ? 0 : item.questionNumber,
      indicator: item.indicator,
      scoreWeight: item.scoreWeight === '' ? 0 : item.scoreWeight,
    })),
  }
}

// Hook formulir TanStack React Form terpusat agar seluruh kolom Kisi-Kisi terinferensi otomatis tanpa tipe any
function useBlueprintForm({
  defaultValues,
  onValidSubmit,
}: {
  defaultValues: BlueprintFormValues
  onValidSubmit: (payload: QuestionBlueprintPayload) => Promise<void>
}) {
  return useForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) => {
        const parsed = questionBlueprintPayloadSchema.safeParse(
          toBlueprintPayloadCandidate(value),
        )
        if (!parsed.success) {
          const { fields, firstMessage } = mapZodIssuesToFormFields(parsed.error.issues)
          return {
            form: firstMessage ?? 'Periksa kembali isian kisi-kisi.',
            fields,
          }
        }

        return undefined
      },
    },
    onSubmit: async ({ value }) => {
      const parsed = questionBlueprintPayloadSchema.safeParse(toBlueprintPayloadCandidate(value))
      if (!parsed.success) return
      await onValidSubmit(parsed.data)
    },
  })
}

type BlueprintFormApi = ReturnType<typeof useBlueprintForm>

function getDifficultyVariant(difficulty: QuestionDifficulty): 'success' | 'warning' | 'error' {
  if (difficulty === 'mudah') return 'success'
  if (difficulty === 'sedang') return 'warning'
  return 'error'
}

function toDraftFromQuestion(question: QuestionItemDto, questionNumber: number): DraftBlueprintItem {
  return {
    questionItemId: question.id,
    questionNumber,
    scoreWeight: 1,
    indicator: '',
    learningObjectiveCode: question.learningObjectiveCode,
    learningObjective: question.learningObjective,
    questionType: question.questionType,
    difficulty: question.difficulty,
    questionText: question.questionText,
  }
}

function toDraftFromDetail(detail: QuestionBlueprintDetailDto): DraftBlueprintItem[] {
  return detail.items.map((item) => ({
    questionItemId: item.questionItemId,
    questionNumber: item.questionNumber,
    scoreWeight: item.scoreWeight,
    indicator: item.indicator ?? '',
    learningObjectiveCode: item.learningObjectiveCode,
    learningObjective: item.learningObjective,
    questionType: item.questionType,
    difficulty: item.difficulty,
    questionText: item.questionText,
  }))
}

function computeBlueprintLiveSummary(selectedItems: ReadonlyArray<DraftBlueprintItem>) {
  const totalQuestions = selectedItems.length
  const totalScoreWeight = selectedItems.reduce(
    (sum, item) => sum + (Number(item.scoreWeight) || 0),
    0,
  )

  const diffCounts: Record<QuestionDifficulty, number> = {
    mudah: 0,
    sedang: 0,
    sulit: 0,
  }
  const typeCounts: Record<QuestionType, number> = {
    pilihan_ganda: 0,
    uraian: 0,
  }

  const objectiveMap = new Map<
    string,
    {
      code: string | null
      objective: string
      easy: number
      medium: number
      hard: number
      total: number
      weight: number
      numbers: number[]
    }
  >()

  for (const item of selectedItems) {
    diffCounts[item.difficulty] += 1
    typeCounts[item.questionType] += 1
    const qNum = Number(item.questionNumber) || 0
    const weight = Number(item.scoreWeight) || 0
    const key = `${(item.learningObjectiveCode ?? '').trim().toLowerCase()}::${item.learningObjective.trim().toLowerCase()}`
    const existing = objectiveMap.get(key)
    if (existing) {
      existing.total += 1
      existing.weight += weight
      if (item.difficulty === 'mudah') existing.easy += 1
      if (item.difficulty === 'sedang') existing.medium += 1
      if (item.difficulty === 'sulit') existing.hard += 1
      if (qNum > 0) existing.numbers.push(qNum)
    } else {
      objectiveMap.set(key, {
        code: item.learningObjectiveCode,
        objective: item.learningObjective,
        easy: item.difficulty === 'mudah' ? 1 : 0,
        medium: item.difficulty === 'sedang' ? 1 : 0,
        hard: item.difficulty === 'sulit' ? 1 : 0,
        total: 1,
        weight,
        numbers: qNum > 0 ? [qNum] : [],
      })
    }
  }

  const byDifficulty = QUESTION_DIFFICULTY_VALUES.map((diff) => ({
    difficulty: diff,
    count: diffCounts[diff],
    percentage: totalQuestions > 0 ? Math.round((diffCounts[diff] / totalQuestions) * 100) : 0,
  }))

  const byType = QUESTION_TYPE_VALUES.map((type) => ({
    questionType: type,
    count: typeCounts[type],
    percentage: totalQuestions > 0 ? Math.round((typeCounts[type] / totalQuestions) * 100) : 0,
  }))

  const byObjective = Array.from(objectiveMap.values()).map((entry) => ({
    ...entry,
    numbers: [...entry.numbers].sort((a, b) => a - b),
  }))

  return {
    totalQuestions,
    totalScoreWeight,
    byDifficulty,
    byType,
    byObjective,
  }
}

// Modal Susun / Ubah Kisi-Kisi dari butir soal milik guru dengan ringkasan sebaran TP & kesulitan secara langsung
export function BlueprintFormModal({
  open,
  editingBlueprintId,
  assignments,
  defaultAssignmentId,
  onClose,
}: BlueprintFormModalProps) {
  const detailQuery = useQuestionBlueprintDetailQuery(open ? editingBlueprintId : null)

  if (!open) {
    return null
  }

  const title = editingBlueprintId ? 'Ubah Kisi-Kisi Penilaian' : 'Susun Kisi-Kisi Baru'
  const description =
    'Pilih butir soal dari Bank Soal Anda pada kelas dan mata pelajaran yang sama, atur nomor urut serta bobot skor, dan pantau sebaran Tujuan Pembelajaran secara otomatis.'

  if (editingBlueprintId && detailQuery.isLoading) {
    return (
      <Modal
        open
        onClose={onClose}
        title={title}
        description={description}
        size="xl"
        footer={
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        }
      >
        <LoadingState variant="card" rows={3} label="Memuat data kisi-kisi..." />
      </Modal>
    )
  }

  if (editingBlueprintId && detailQuery.isError) {
    return (
      <Modal
        open
        onClose={onClose}
        title={title}
        description={description}
        size="xl"
        footer={
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        }
      >
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{getErrorMessage(detailQuery.error, 'Gagal memuat data kisi-kisi.')}</span>
        </div>
      </Modal>
    )
  }

  return (
    <BlueprintFormDialog
      key={
        editingBlueprintId && detailQuery.data
          ? `edit-${detailQuery.data.id}`
          : `new-${defaultAssignmentId ?? ''}`
      }
      title={title}
      description={description}
      editingDetail={editingBlueprintId ? (detailQuery.data ?? null) : null}
      assignments={assignments}
      defaultAssignmentId={defaultAssignmentId}
      onClose={onClose}
    />
  )
}

function BlueprintFormDialog({
  title,
  description,
  editingDetail,
  assignments,
  defaultAssignmentId,
  onClose,
}: {
  title: string
  description: string
  editingDetail: QuestionBlueprintDetailDto | null
  assignments: QuestionBankAssignmentOptionDto[]
  defaultAssignmentId?: string
  onClose: () => void
}) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateBlueprintMutation()
  const updateMutation = useUpdateBlueprintMutation()
  const isPending = createMutation.isPending || updateMutation.isPending

  const [pickerSearch, setPickerSearch] = useState<string>('')
  const [pickerDifficulty, setPickerDifficulty] = useState<'all' | QuestionDifficulty>('all')
  const [pickerType, setPickerType] = useState<'all' | QuestionType>('all')
  const [serverError, setServerError] = useState<string | null>(null)

  const assignmentOptions = useMemo(
    () =>
      assignments.map((item) => ({
        value: item.id,
        label: item.label,
      })),
    [assignments],
  )

  const form = useBlueprintForm({
    defaultValues: {
      subjectAssignmentId:
        editingDetail?.subjectAssignmentId ?? defaultAssignmentId ?? assignments[0]?.id ?? '',
      title: editingDetail?.title ?? '',
      assessmentLabel: editingDetail?.assessmentLabel ?? '',
      notes: editingDetail?.notes ?? '',
      items: editingDetail ? toDraftFromDetail(editingDetail) : [],
    },
    onValidSubmit: async (payload) => {
      setServerError(null)
      try {
        if (editingDetail) {
          await updateMutation.mutateAsync({ id: editingDetail.id, payload })
          toast.success('Kisi-kisi penilaian berhasil diperbarui.', 'Tersimpan')
        } else {
          await createMutation.mutateAsync(payload)
          toast.success('Kisi-kisi penilaian berhasil disimpan.', 'Tersimpan')
        }
        onClose()
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal menyimpan kisi-kisi.')
        setServerError(msg)
        toast.error(msg, 'Gagal')
      }
    },
  })

  const handleToggleQuestion = (question: QuestionItemDto) => {
    const prev = form.getFieldValue('items')
    const exists = prev.some((item) => item.questionItemId === question.id)
    if (exists) {
      form.setFieldValue(
        'items',
        prev
          .filter((item) => item.questionItemId !== question.id)
          .map((item, idx) => ({ ...item, questionNumber: idx + 1 })),
      )
      return
    }
    form.setFieldValue('items', [...prev, toDraftFromQuestion(question, prev.length + 1)])
  }

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    const prev = form.getFieldValue('items')
    const targetIndex = index + direction
    if (targetIndex < 0 || targetIndex >= prev.length) return
    const next = [...prev]
    const [moved] = next.splice(index, 1)
    next.splice(targetIndex, 0, moved)
    form.setFieldValue(
      'items',
      next.map((item, idx) => ({ ...item, questionNumber: idx + 1 })),
    )
  }

  const handleRemoveItem = (index: number) => {
    const prev = form.getFieldValue('items')
    form.setFieldValue(
      'items',
      prev
        .filter((_, idx) => idx !== index)
        .map((item, idx) => ({ ...item, questionNumber: idx + 1 })),
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={description}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Batal
          </Button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <SubmitButton
                form={formId}
                isSubmitting={isSubmitting || isPending}
                loadingLabel="Menyimpan..."
                icon={Save}
              >
                {editingDetail ? 'Simpan Perubahan Kisi-Kisi' : 'Simpan Kisi-Kisi'}
              </SubmitButton>
            )}
          </form.Subscribe>
        </>
      }
    >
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

      <form.Subscribe
        selector={(state) => ({
          hasSubmitted: state.submissionAttempts > 0,
          subjectAssignmentId: state.values.subjectAssignmentId,
          selectedItems: state.values.items,
        })}
      >
        {({ hasSubmitted, subjectAssignmentId, selectedItems }) => (
          <BlueprintFormContent
            form={form}
            hasSubmitted={hasSubmitted}
            subjectAssignmentId={subjectAssignmentId}
            selectedItems={selectedItems}
            assignmentOptions={assignmentOptions}
            pickerSearch={pickerSearch}
            setPickerSearch={setPickerSearch}
            pickerDifficulty={pickerDifficulty}
            setPickerDifficulty={setPickerDifficulty}
            pickerType={pickerType}
            setPickerType={setPickerType}
            isPending={isPending}
            onToggleQuestion={handleToggleQuestion}
            onMoveItem={handleMoveItem}
            onRemoveItem={handleRemoveItem}
          />
        )}
      </form.Subscribe>

      </form>
    </Modal>
  )
}

function BlueprintFormContent({
  form,
  hasSubmitted,
  subjectAssignmentId,
  selectedItems,
  assignmentOptions,
  pickerSearch,
  setPickerSearch,
  pickerDifficulty,
  setPickerDifficulty,
  pickerType,
  setPickerType,
  isPending,
  onToggleQuestion,
  onMoveItem,
  onRemoveItem,
}: {
  form: BlueprintFormApi
  hasSubmitted: boolean
  subjectAssignmentId: string
  selectedItems: DraftBlueprintItem[]
  assignmentOptions: Array<{ value: string; label: string }>
  pickerSearch: string
  setPickerSearch: (value: string) => void
  pickerDifficulty: 'all' | QuestionDifficulty
  setPickerDifficulty: (value: 'all' | QuestionDifficulty) => void
  pickerType: 'all' | QuestionType
  setPickerType: (value: 'all' | QuestionType) => void
  isPending: boolean
  onToggleQuestion: (question: QuestionItemDto) => void
  onMoveItem: (index: number, direction: -1 | 1) => void
  onRemoveItem: (index: number) => void
}) {
  const assignmentQuestionsQuery = useAssignmentQuestionsQuery(
    subjectAssignmentId,
    Boolean(subjectAssignmentId),
  )
  const availableQuestions = useMemo(
    () => assignmentQuestionsQuery.data?.items ?? [],
    [assignmentQuestionsQuery.data?.items],
  )

  const selectedIds = useMemo(
    () => new Set(selectedItems.map((item) => item.questionItemId)),
    [selectedItems],
  )

  const filteredQuestions = useMemo(() => {
    const keyword = pickerSearch.trim().toLowerCase()
    return availableQuestions.filter((item) => {
      if (pickerDifficulty !== 'all' && item.difficulty !== pickerDifficulty) return false
      if (pickerType !== 'all' && item.questionType !== pickerType) return false
      if (!keyword) return true
      return (
        item.questionText.toLowerCase().includes(keyword) ||
        item.learningObjective.toLowerCase().includes(keyword) ||
        (item.learningObjectiveCode ?? '').toLowerCase().includes(keyword)
      )
    })
  }, [availableQuestions, pickerDifficulty, pickerSearch, pickerType])

  const liveSummary = useMemo(() => computeBlueprintLiveSummary(selectedItems), [selectedItems])

  return (
    <div className="space-y-5">
      {/* Identitas Kisi-Kisi */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <form.Field name="subjectAssignmentId">
            {(field) => (
              <Select
                field={field}
                label="Kelas & Mata Pelajaran"
                options={assignmentOptions}
                placeholder="Pilih kelas dan mata pelajaran..."
                required
                disabled={isPending}
                showErrorAlways={hasSubmitted}
                onValueChange={() => {
                  // Kosongkan soal terpilih karena seluruh soal kisi-kisi harus dari penugasan yang sama
                  form.setFieldValue('items', [])
                  setPickerSearch('')
                  setPickerDifficulty('all')
                  setPickerType('all')
                }}
              />
            )}
          </form.Field>
        </div>

        <form.Field name="title">
          {(field) => (
            <Input
              field={field}
              label="Judul Kisi-Kisi"
              required
              minLength={3}
              maxLength={200}
              disabled={isPending}
              placeholder="Contoh: Kisi-Kisi Asesmen Sumatif Tengah Semester"
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>

        <form.Field name="assessmentLabel">
          {(field) => (
            <Input
              field={field}
              label="Nama Asesmen / Ujian (opsional)"
              maxLength={120}
              disabled={isPending}
              placeholder="Contoh: Sumatif Bab 1 / STS Ganjil"
              showErrorAlways={hasSubmitted}
            />
          )}
        </form.Field>
      </div>

      {/* Pemilih Butir Soal dari Penugasan Terpilih */}
      <div className="space-y-3 rounded-field border border-base-300 bg-base-200/30 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-base-content">
              1. Pilih Butir Soal dari Bank Soal Anda
            </h3>
            <p className="text-xs text-base-content/65">
              Klik butir soal untuk memasukkan atau mengeluarkannya dari kisi-kisi.
            </p>
          </div>
          <Badge variant="primary" size="sm" className="tabular-nums">
            {selectedItems.length} Soal Dipilih
          </Badge>
        </div>

        {!subjectAssignmentId ? (
          <p className="text-xs text-base-content/65">
            Pilih kelas dan mata pelajaran terlebih dahulu untuk melihat daftar soal.
          </p>
        ) : assignmentQuestionsQuery.isLoading ? (
          <LoadingState variant="list" rows={3} label="Memuat daftar butir soal..." />
        ) : availableQuestions.length === 0 ? (
          <EmptyState
            title="Belum ada butir soal untuk kelas & mapel ini"
            description="Tambahkan butir soal terlebih dahulu di tab Butir Soal sebelum menyusun kisi-kisi."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <SearchInput
                value={pickerSearch}
                onChange={setPickerSearch}
                placeholder="Cari soal atau TP..."
                ariaLabel="Cari butir soal atau tujuan pembelajaran"
                size="sm"
              />

              <Select
                value={pickerDifficulty}
                onChange={(val) => setPickerDifficulty(val as 'all' | QuestionDifficulty)}
                ariaLabel="Filter tingkat kesulitan soal"
                size="sm"
                options={[
                  { value: 'all', label: 'Semua Tingkat Kesulitan' },
                  ...QUESTION_DIFFICULTY_OPTIONS,
                ]}
              />

              <Select
                value={pickerType}
                onChange={(val) => setPickerType(val as 'all' | QuestionType)}
                ariaLabel="Filter bentuk soal"
                size="sm"
                options={[
                  { value: 'all', label: 'Semua Bentuk Soal' },
                  ...QUESTION_TYPE_OPTIONS,
                ]}
              />
            </div>

            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {filteredQuestions.length === 0 ? (
                <p className="py-4 text-center text-xs text-base-content/60">
                  Tidak ada butir soal yang cocok dengan filter di atas.
                </p>
              ) : (
                filteredQuestions.map((question) => {
                  const checked = selectedIds.has(question.id)
                  return (
                    <button
                      key={question.id}
                      type="button"
                      disabled={isPending}
                      onClick={() => onToggleQuestion(question)}
                      className={`flex w-full cursor-pointer items-start gap-2.5 rounded-field border p-2.5 text-left transition-colors ${
                        checked
                          ? 'border-primary bg-primary/10'
                          : 'border-base-300 bg-base-100 hover:border-primary/40 hover:bg-base-200/40'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      ) : (
                        <Square
                          className="mt-0.5 h-4 w-4 shrink-0 text-base-content/45"
                          aria-hidden="true"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="line-clamp-2 text-xs font-medium text-base-content">
                          {question.questionText}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="neutral" size="xs">
                            {QUESTION_TYPE_LABELS[question.questionType]}
                          </Badge>
                          <Badge variant={getDifficultyVariant(question.difficulty)} size="xs">
                            {QUESTION_DIFFICULTY_LABELS[question.difficulty]}
                          </Badge>
                          <span className="truncate text-[11px] text-base-content/65">
                            {question.learningObjectiveCode ? `[${question.learningObjectiveCode}] ` : ''}
                            {question.learningObjective}
                          </span>
                        </div>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </>
        )}

        <form.Field name="items" mode="array">
          {(itemsField) => (
            <FieldError
              message={hasSubmitted ? extractFieldError(itemsField.state.meta.errors) : undefined}
            />
          )}
        </form.Field>
      </div>

      {/* Daftar Soal Terpilih & Urutan / Bobot / Indikator */}
      {selectedItems.length > 0 ? (
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-base-content">
            2. Urutan, Indikator &amp; Bobot Skor ({selectedItems.length} Soal)
          </h3>

          <div className="space-y-2">
            {selectedItems.map((item, idx) => (
              <div
                key={item.questionItemId}
                className="space-y-2 rounded-field border border-base-300 bg-base-100 p-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="primary" size="xs" className="tabular-nums">
                        No. {item.questionNumber || '?'}
                      </Badge>
                      <Badge variant="neutral" size="xs">
                        {QUESTION_TYPE_LABELS[item.questionType]}
                      </Badge>
                      <Badge variant={getDifficultyVariant(item.difficulty)} size="xs">
                        {QUESTION_DIFFICULTY_LABELS[item.difficulty]}
                      </Badge>
                    </div>
                    <p className="line-clamp-2 text-xs text-base-content">{item.questionText}</p>
                    <p className="text-[11px] text-base-content/65">
                      TP:{' '}
                      {item.learningObjectiveCode ? `[${item.learningObjectiveCode}] ` : ''}
                      {item.learningObjective}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="xs"
                      shape="square"
                      icon={ArrowUp}
                      disabled={isPending || idx === 0}
                      onClick={() => onMoveItem(idx, -1)}
                      aria-label="Naikkan urutan soal"
                    />
                    <Button
                      variant="ghost"
                      size="xs"
                      shape="square"
                      icon={ArrowDown}
                      disabled={isPending || idx === selectedItems.length - 1}
                      onClick={() => onMoveItem(idx, 1)}
                      aria-label="Turunkan urutan soal"
                    />
                    <Button
                      variant="ghost"
                      size="xs"
                      shape="square"
                      icon={Trash2}
                      disabled={isPending}
                      onClick={() => onRemoveItem(idx)}
                      aria-label="Keluarkan soal dari kisi-kisi"
                      className="text-base-content/60 hover:text-error"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <form.Field name={`items[${idx}].questionNumber`}>
                    {(field) => (
                      <Input
                        type="number"
                        field={field}
                        label="No. Soal"
                        size="xs"
                        min={1}
                        max={200}
                        step={1}
                        required
                        disabled={isPending}
                        showErrorAlways={hasSubmitted}
                        className="sm:col-span-1"
                      />
                    )}
                  </form.Field>

                  <form.Field name={`items[${idx}].scoreWeight`}>
                    {(field) => (
                      <Input
                        type="number"
                        field={field}
                        label="Bobot Skor"
                        size="xs"
                        min={1}
                        max={100}
                        step={1}
                        required
                        disabled={isPending}
                        showErrorAlways={hasSubmitted}
                        className="sm:col-span-1"
                      />
                    )}
                  </form.Field>

                  <form.Field name={`items[${idx}].indicator`}>
                    {(field) => (
                      <Input
                        field={field}
                        label="Indikator Soal (opsional)"
                        size="xs"
                        maxLength={500}
                        disabled={isPending}
                        placeholder="Contoh: Disajikan teks singkat, peserta didik dapat menentukan..."
                        showErrorAlways={hasSubmitted}
                        className="col-span-2 sm:col-span-4"
                      />
                    )}
                  </form.Field>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Pratinjau Ringkasan Sebaran TP & Tingkat Kesulitan secara langsung */}
      {selectedItems.length > 0 ? (
        <div className="space-y-3 rounded-field border border-primary/25 bg-primary/5 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
              <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
              Ringkasan Kisi-Kisi (Otomatis)
            </h3>
            <span className="text-xs font-medium text-base-content/75 tabular-nums">
              Total: {liveSummary.totalQuestions} soal · Total Bobot: {liveSummary.totalScoreWeight}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {liveSummary.byDifficulty.map((entry) => (
              <Badge
                key={entry.difficulty}
                variant={getDifficultyVariant(entry.difficulty)}
                size="sm"
                className="tabular-nums"
              >
                {QUESTION_DIFFICULTY_LABELS[entry.difficulty]}: {entry.count} ({entry.percentage}%)
              </Badge>
            ))}
            {liveSummary.byType.map((entry) => (
              <Badge key={entry.questionType} variant="info" size="sm" className="tabular-nums">
                {QUESTION_TYPE_LABELS[entry.questionType]}: {entry.count}
              </Badge>
            ))}
          </div>

          <div className="overflow-x-auto rounded-field border border-base-300 bg-base-100">
            <table className="table table-xs w-full">
              <thead>
                <tr className="bg-base-200/60 text-base-content/80">
                  <th>Tujuan Pembelajaran</th>
                  <th className="text-center">Mudah</th>
                  <th className="text-center">Sedang</th>
                  <th className="text-center">Sulit</th>
                  <th className="text-center">Total</th>
                  <th>No. Soal</th>
                </tr>
              </thead>
              <tbody>
                {liveSummary.byObjective.map((row, idx) => (
                  <tr key={idx}>
                    <td className="max-w-xs whitespace-normal">
                      {row.code ? <strong className="mr-1 text-primary">[{row.code}]</strong> : null}
                      {row.objective}
                    </td>
                    <td className="text-center tabular-nums">{row.easy}</td>
                    <td className="text-center tabular-nums">{row.medium}</td>
                    <td className="text-center tabular-nums">{row.hard}</td>
                    <td className="text-center font-semibold tabular-nums">{row.total}</td>
                    <td className="tabular-nums">{row.numbers.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {/* Catatan Opsional */}
      <form.Field name="notes">
        {(field) => (
          <TextareaField
            field={field}
            label="Catatan Tambahan (opsional)"
            rows={2}
            maxLength={2000}
            disabled={isPending}
            placeholder="Catatan pelaksanaan asesmen, alokasi waktu, atau petunjuk khusus..."
            showErrorAlways={hasSubmitted}
          />
        )}
      </form.Field>
    </div>
  )
}
