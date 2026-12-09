import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  CheckSquare,
  ClipboardList,
  Save,
  Search,
  Square,
  Trash2,
} from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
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
import { questionBlueprintPayloadSchema } from '@/shared/schemas/question-bank'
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
  questionNumber: number
  scoreWeight: number
  indicator: string
  // Snapshot ringkas untuk pratinjau langsung sebelum tersimpan
  learningObjectiveCode: string | null
  learningObjective: string
  questionType: QuestionType
  difficulty: QuestionDifficulty
  questionText: string
}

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

// Modal Susun / Ubah Kisi-Kisi dari butir soal milik guru dengan ringkasan sebaran TP & kesulitan secara langsung
export function BlueprintFormModal({
  open,
  editingBlueprintId,
  assignments,
  defaultAssignmentId,
  onClose,
}: BlueprintFormModalProps) {
  const detailQuery = useQuestionBlueprintDetailQuery(open ? editingBlueprintId : null)

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingBlueprintId ? 'Ubah Kisi-Kisi Penilaian' : 'Susun Kisi-Kisi Baru'}
      description="Pilih butir soal dari Bank Soal Anda pada kelas dan mata pelajaran yang sama, atur nomor urut serta bobot skor, dan pantau sebaran Tujuan Pembelajaran secara otomatis."
      size="xl"
    >
      {!open ? null : editingBlueprintId && detailQuery.isLoading ? (
        <LoadingState variant="card" rows={3} label="Memuat data kisi-kisi..." />
      ) : editingBlueprintId && detailQuery.isError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{getErrorMessage(detailQuery.error, 'Gagal memuat data kisi-kisi.')}</span>
        </div>
      ) : (
        <BlueprintFormBody
          key={
            editingBlueprintId && detailQuery.data
              ? `edit-${detailQuery.data.id}`
              : `new-${defaultAssignmentId ?? ''}`
          }
          editingDetail={editingBlueprintId ? (detailQuery.data ?? null) : null}
          assignments={assignments}
          defaultAssignmentId={defaultAssignmentId}
          onClose={onClose}
        />
      )}
    </Modal>
  )
}

function BlueprintFormBody({
  editingDetail,
  assignments,
  defaultAssignmentId,
  onClose,
}: {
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

  const [subjectAssignmentId, setSubjectAssignmentId] = useState<string>(
    editingDetail?.subjectAssignmentId ?? defaultAssignmentId ?? assignments[0]?.id ?? '',
  )
  const [title, setTitle] = useState<string>(editingDetail?.title ?? '')
  const [assessmentLabel, setAssessmentLabel] = useState<string>(
    editingDetail?.assessmentLabel ?? '',
  )
  const [notes, setNotes] = useState<string>(editingDetail?.notes ?? '')
  const [selectedItems, setSelectedItems] = useState<DraftBlueprintItem[]>(() =>
    editingDetail ? toDraftFromDetail(editingDetail) : [],
  )
  const [pickerSearch, setPickerSearch] = useState<string>('')
  const [pickerDifficulty, setPickerDifficulty] = useState<'all' | QuestionDifficulty>('all')
  const [pickerType, setPickerType] = useState<'all' | QuestionType>('all')
  const [formError, setFormError] = useState<string | null>(null)

  const assignmentQuestionsQuery = useAssignmentQuestionsQuery(subjectAssignmentId, Boolean(subjectAssignmentId))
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

  // Ringkasan langsung per Tujuan Pembelajaran & Tingkat Kesulitan sebelum disimpan
  const liveSummary = useMemo(() => {
    const totalQuestions = selectedItems.length
    const totalScoreWeight = selectedItems.reduce((sum, item) => sum + (Number(item.scoreWeight) || 0), 0)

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
      const key = `${(item.learningObjectiveCode ?? '').trim().toLowerCase()}::${item.learningObjective.trim().toLowerCase()}`
      const existing = objectiveMap.get(key)
      if (existing) {
        existing.total += 1
        existing.weight += Number(item.scoreWeight) || 0
        if (item.difficulty === 'mudah') existing.easy += 1
        if (item.difficulty === 'sedang') existing.medium += 1
        if (item.difficulty === 'sulit') existing.hard += 1
        existing.numbers.push(item.questionNumber)
      } else {
        objectiveMap.set(key, {
          code: item.learningObjectiveCode,
          objective: item.learningObjective,
          easy: item.difficulty === 'mudah' ? 1 : 0,
          medium: item.difficulty === 'sedang' ? 1 : 0,
          hard: item.difficulty === 'sulit' ? 1 : 0,
          total: 1,
          weight: Number(item.scoreWeight) || 0,
          numbers: [item.questionNumber],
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
  }, [selectedItems])

  const handleAssignmentChange = (nextAssignmentId: string) => {
    setSubjectAssignmentId(nextAssignmentId)
    // Kosongkan soal terpilih karena seluruh soal kisi-kisi harus dari penugasan yang sama
    setSelectedItems([])
    setPickerSearch('')
    setPickerDifficulty('all')
    setPickerType('all')
  }

  const handleToggleQuestion = (question: QuestionItemDto) => {
    setSelectedItems((prev) => {
      const exists = prev.some((item) => item.questionItemId === question.id)
      if (exists) {
        return prev
          .filter((item) => item.questionItemId !== question.id)
          .map((item, idx) => ({ ...item, questionNumber: idx + 1 }))
      }
      return [...prev, toDraftFromQuestion(question, prev.length + 1)]
    })
  }

  const handleMoveItem = (index: number, direction: -1 | 1) => {
    setSelectedItems((prev) => {
      const targetIndex = index + direction
      if (targetIndex < 0 || targetIndex >= prev.length) return prev
      const next = [...prev]
      const [moved] = next.splice(index, 1)
      next.splice(targetIndex, 0, moved)
      return next.map((item, idx) => ({ ...item, questionNumber: idx + 1 }))
    })
  }

  const handleRemoveItem = (questionItemId: string) => {
    setSelectedItems((prev) =>
      prev
        .filter((item) => item.questionItemId !== questionItemId)
        .map((item, idx) => ({ ...item, questionNumber: idx + 1 })),
    )
  }

  const handleUpdateItemField = (
    questionItemId: string,
    patch: Partial<Pick<DraftBlueprintItem, 'questionNumber' | 'scoreWeight' | 'indicator'>>,
  ) => {
    setSelectedItems((prev) =>
      prev.map((item) => (item.questionItemId === questionItemId ? { ...item, ...patch } : item)),
    )
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setFormError(null)

    const candidate = {
      subjectAssignmentId,
      title,
      assessmentLabel,
      notes,
      items: selectedItems.map((item) => ({
        questionItemId: item.questionItemId,
        questionNumber: item.questionNumber,
        indicator: item.indicator,
        scoreWeight: item.scoreWeight,
      })),
    }

    const parsed = questionBlueprintPayloadSchema.safeParse(candidate)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Periksa kembali isian kisi-kisi.'
      setFormError(msg)
      return
    }

    try {
      if (editingDetail) {
        await updateMutation.mutateAsync({ id: editingDetail.id, payload: parsed.data })
        toast.success('Kisi-kisi penilaian berhasil diperbarui.', 'Tersimpan')
      } else {
        await createMutation.mutateAsync(parsed.data)
        toast.success('Kisi-kisi penilaian berhasil disimpan.', 'Tersimpan')
      }
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal menyimpan kisi-kisi.')
      setFormError(msg)
      toast.error(msg, 'Gagal')
    }
  }

  return (
    <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      <div className="max-h-[64vh] space-y-5 overflow-y-auto pr-1">
        {/* Identitas Kisi-Kisi */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor={`${formId}-assignment`}
              className="block text-sm font-medium text-base-content"
            >
              Kelas &amp; Mata Pelajaran <span className="text-error">*</span>
            </label>
            <select
              id={`${formId}-assignment`}
              value={subjectAssignmentId}
              disabled={isPending}
              onChange={(e) => handleAssignmentChange(e.target.value)}
              className="select select-bordered min-h-11 w-full bg-base-100"
            >
              <option value="">Pilih kelas dan mata pelajaran...</option>
              {assignments.map((assignment) => (
                <option key={assignment.id} value={assignment.id}>
                  {assignment.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${formId}-title`} className="block text-sm font-medium text-base-content">
              Judul Kisi-Kisi <span className="text-error">*</span>
            </label>
            <input
              id={`${formId}-title`}
              type="text"
              value={title}
              disabled={isPending}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Kisi-Kisi Asesmen Sumatif Tengah Semester"
              className="input input-bordered min-h-11 w-full bg-base-100"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${formId}-label`} className="block text-sm font-medium text-base-content">
              Nama Asesmen / Ujian (opsional)
            </label>
            <input
              id={`${formId}-label`}
              type="text"
              value={assessmentLabel}
              disabled={isPending}
              onChange={(e) => setAssessmentLabel(e.target.value)}
              placeholder="Contoh: Sumatif Bab 1 / STS Ganjil"
              className="input input-bordered min-h-11 w-full bg-base-100"
            />
          </div>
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
                <label className="input input-bordered input-sm flex min-h-10 items-center gap-2 bg-base-100">
                  <Search className="h-4 w-4 text-base-content/50" aria-hidden="true" />
                  <input
                    type="text"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    placeholder="Cari soal atau TP..."
                    className="w-full bg-transparent text-xs outline-none"
                  />
                </label>

                <select
                  value={pickerDifficulty}
                  onChange={(e) => setPickerDifficulty(e.target.value as 'all' | QuestionDifficulty)}
                  aria-label="Filter tingkat kesulitan soal"
                  className="select select-bordered select-sm min-h-10 bg-base-100 text-xs"
                >
                  <option value="all">Semua Tingkat Kesulitan</option>
                  {QUESTION_DIFFICULTY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  value={pickerType}
                  onChange={(e) => setPickerType(e.target.value as 'all' | QuestionType)}
                  aria-label="Filter bentuk soal"
                  className="select select-bordered select-sm min-h-10 bg-base-100 text-xs"
                >
                  <option value="all">Semua Bentuk Soal</option>
                  {QUESTION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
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
                        onClick={() => handleToggleQuestion(question)}
                        className={`flex w-full cursor-pointer items-start gap-2.5 rounded-field border p-2.5 text-left transition-colors ${
                          checked
                            ? 'border-primary bg-primary/10'
                            : 'border-base-300 bg-base-100 hover:border-primary/40 hover:bg-base-200/40'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-base-content/45" aria-hidden="true" />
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
                          No. {item.questionNumber}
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
                      <button
                        type="button"
                        disabled={isPending || idx === 0}
                        onClick={() => handleMoveItem(idx, -1)}
                        aria-label="Naikkan urutan soal"
                        className="btn btn-ghost btn-xs btn-square"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending || idx === selectedItems.length - 1}
                        onClick={() => handleMoveItem(idx, 1)}
                        aria-label="Turunkan urutan soal"
                        className="btn btn-ghost btn-xs btn-square"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRemoveItem(item.questionItemId)}
                        aria-label="Keluarkan soal dari kisi-kisi"
                        className="btn btn-ghost btn-xs btn-square text-base-content/60 hover:text-error"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                    <label className="space-y-1 sm:col-span-1">
                      <span className="block text-[11px] font-medium text-base-content/70">No. Soal</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={item.questionNumber}
                        disabled={isPending}
                        onChange={(e) =>
                          handleUpdateItemField(item.questionItemId, {
                            questionNumber: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="input input-bordered input-xs min-h-9 w-full bg-base-100 tabular-nums"
                      />
                    </label>

                    <label className="space-y-1 sm:col-span-1">
                      <span className="block text-[11px] font-medium text-base-content/70">Bobot Skor</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={item.scoreWeight}
                        disabled={isPending}
                        onChange={(e) =>
                          handleUpdateItemField(item.questionItemId, {
                            scoreWeight: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="input input-bordered input-xs min-h-9 w-full bg-base-100 tabular-nums"
                      />
                    </label>

                    <label className="col-span-2 space-y-1 sm:col-span-4">
                      <span className="block text-[11px] font-medium text-base-content/70">
                        Indikator Soal (opsional)
                      </span>
                      <input
                        type="text"
                        value={item.indicator}
                        disabled={isPending}
                        onChange={(e) =>
                          handleUpdateItemField(item.questionItemId, { indicator: e.target.value })
                        }
                        placeholder="Contoh: Disajikan teks singkat, peserta didik dapat menentukan..."
                        className="input input-bordered input-xs min-h-9 w-full bg-base-100"
                      />
                    </label>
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
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-notes`} className="block text-sm font-medium text-base-content">
            Catatan Tambahan (opsional)
          </label>
          <textarea
            id={`${formId}-notes`}
            rows={2}
            value={notes}
            disabled={isPending}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Catatan pelaksanaan asesmen, alokasi waktu, atau petunjuk khusus..."
            className="textarea textarea-bordered w-full bg-base-100 text-sm"
          />
        </div>
      </div>

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={Save}
          loading={isPending}
          loadingLabel="Menyimpan..."
          disabled={selectedItems.length === 0}
        >
          {editingDetail ? 'Simpan Perubahan Kisi-Kisi' : 'Simpan Kisi-Kisi'}
        </Button>
      </div>
    </form>
  )
}
