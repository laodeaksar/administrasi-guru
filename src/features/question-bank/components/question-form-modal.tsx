import { AlertCircle, BookOpen, Link2, Plus, Save, Trash2, Unlink } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useCreateQuestionItemMutation,
  useUpdateQuestionItemMutation,
} from '@/features/question-bank/queries/question-bank-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  type MultipleChoiceOptionLabel,
  QUESTION_DIFFICULTY_OPTIONS,
  QUESTION_TYPE_OPTIONS,
  type QuestionDifficulty,
  type QuestionType,
} from '@/shared/constants/question-bank'
import { questionItemPayloadSchema } from '@/shared/schemas/question-bank'
import type {
  QuestionBankAssignmentOptionDto,
  QuestionItemDto,
  QuestionOptionDto,
} from '@/shared/types/question-bank'

export interface QuestionFormModalProps {
  open: boolean
  editingItem: QuestionItemDto | null
  assignments: QuestionBankAssignmentOptionDto[]
  defaultAssignmentId?: string
  onClose: () => void
}

function buildDefaultOptions(): QuestionOptionDto[] {
  return [
    { label: 'A', text: '' },
    { label: 'B', text: '' },
    { label: 'C', text: '' },
    { label: 'D', text: '' },
  ]
}

// Modal Tambah / Ubah Butir Soal (Pilihan Ganda & Uraian, terhubung CP/ATP opsional + ketik manual)
export function QuestionFormModal({
  open,
  editingItem,
  assignments,
  defaultAssignmentId,
  onClose,
}: QuestionFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingItem ? 'Ubah Butir Soal' : 'Tambah Butir Soal'}
      description="Simpan butir soal Pilihan Ganda atau Uraian beserta kunci/pedoman jawaban. Tujuan Pembelajaran dapat dipilih langsung dari dokumen CP/ATP atau diketik manual."
      size="lg"
    >
      {open ? (
        <QuestionFormModalBody
          key={editingItem ? `edit-${editingItem.id}` : `new-${defaultAssignmentId ?? ''}`}
          editingItem={editingItem}
          assignments={assignments}
          defaultAssignmentId={defaultAssignmentId}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function QuestionFormModalBody({
  editingItem,
  assignments,
  defaultAssignmentId,
  onClose,
}: Omit<QuestionFormModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const createMutation = useCreateQuestionItemMutation()
  const updateMutation = useUpdateQuestionItemMutation()

  const isPending = createMutation.isPending || updateMutation.isPending

  const [subjectAssignmentId, setSubjectAssignmentId] = useState<string>(
    editingItem?.subjectAssignmentId ?? defaultAssignmentId ?? assignments[0]?.id ?? '',
  )
  const [teachingDocumentId, setTeachingDocumentId] = useState<string | null>(
    editingItem?.teachingDocumentId ?? null,
  )
  const [linkedDocTitle, setLinkedDocTitle] = useState<string | null>(
    editingItem?.teachingDocumentTitle ?? null,
  )
  const [learningObjectiveCode, setLearningObjectiveCode] = useState<string>(
    editingItem?.learningObjectiveCode ?? '',
  )
  const [learningObjective, setLearningObjective] = useState<string>(
    editingItem?.learningObjective ?? '',
  )
  const [questionType, setQuestionType] = useState<QuestionType>(
    editingItem?.questionType ?? 'pilihan_ganda',
  )
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>(
    editingItem?.difficulty ?? 'sedang',
  )
  const [questionText, setQuestionText] = useState<string>(editingItem?.questionText ?? '')
  const [options, setOptions] = useState<QuestionOptionDto[]>(() => {
    if (editingItem?.questionType === 'pilihan_ganda' && editingItem.options?.length) {
      return editingItem.options.map((opt) => ({ label: opt.label, text: opt.text }))
    }
    return buildDefaultOptions()
  })
  const [answerKey, setAnswerKey] = useState<string>(
    editingItem?.answerKey ?? (editingItem?.questionType === 'uraian' ? '' : 'A'),
  )
  const [scoringRubric, setScoringRubric] = useState<string>(editingItem?.scoringRubric ?? '')
  const [formError, setFormError] = useState<string | null>(null)

  const selectedAssignment = useMemo(
    () => assignments.find((a) => a.id === subjectAssignmentId) ?? null,
    [assignments, subjectAssignmentId],
  )

  const cpObjectives = selectedAssignment?.cpAtpObjectives ?? []
  const assignmentLocked = Boolean(editingItem && editingItem.blueprintUsageCount > 0)

  const handleAssignmentChange = (nextId: string) => {
    setSubjectAssignmentId(nextId)
    // Lepaskan tautan CP/ATP lama bila berpindah penugasan
    setTeachingDocumentId(null)
    setLinkedDocTitle(null)
  }

  const handlePickCpObjective = (value: string) => {
    if (!value) return
    const index = Number(value)
    const picked = cpObjectives[index]
    if (!picked) return
    setTeachingDocumentId(picked.teachingDocumentId)
    setLinkedDocTitle(picked.documentTitle)
    setLearningObjectiveCode(picked.code)
    setLearningObjective(picked.objective)
  }

  const handleTypeChange = (nextType: QuestionType) => {
    setQuestionType(nextType)
    if (nextType === 'pilihan_ganda') {
      const nextOpts = options.length >= 2 ? options : buildDefaultOptions()
      setOptions(nextOpts)
      if (!nextOpts.some((opt) => opt.label === answerKey.trim().toUpperCase())) {
        setAnswerKey(nextOpts[0]?.label ?? 'A')
      }
    } else if (MULTIPLE_CHOICE_OPTION_LABELS.includes(answerKey as MultipleChoiceOptionLabel)) {
      setAnswerKey('')
    }
  }

  const handleAddOption = () => {
    if (options.length >= MULTIPLE_CHOICE_OPTION_LABELS.length) return
    const used = new Set(options.map((opt) => opt.label))
    const nextLabel = MULTIPLE_CHOICE_OPTION_LABELS.find((label) => !used.has(label))
    if (!nextLabel) return
    setOptions((prev) => [...prev, { label: nextLabel, text: '' }])
  }

  const handleRemoveOption = (index: number) => {
    if (options.length <= 2) return
    const removed = options[index]
    const next = options.filter((_, idx) => idx !== index)
    setOptions(next)
    if (removed && answerKey.trim().toUpperCase() === removed.label) {
      setAnswerKey(next[0]?.label ?? 'A')
    }
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setFormError(null)

    const candidate = {
      subjectAssignmentId,
      teachingDocumentId,
      learningObjectiveCode,
      learningObjective,
      questionType,
      difficulty,
      questionText,
      options: questionType === 'pilihan_ganda' ? options : null,
      answerKey: questionType === 'pilihan_ganda' ? answerKey.trim().toUpperCase() : answerKey,
      scoringRubric,
    }

    const parsed = questionItemPayloadSchema.safeParse(candidate)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Periksa kembali isian butir soal.'
      setFormError(msg)
      return
    }

    try {
      if (editingItem) {
        await updateMutation.mutateAsync({ id: editingItem.id, payload: parsed.data })
        toast.success('Butir soal berhasil diperbarui.', 'Tersimpan')
      } else {
        await createMutation.mutateAsync(parsed.data)
        toast.success('Butir soal berhasil ditambahkan ke Bank Soal.', 'Tersimpan')
      }
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal menyimpan butir soal.')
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

      <div className="max-h-[62vh] space-y-4 overflow-y-auto pr-1">
        {/* Penugasan Mengajar */}
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-assignment`} className="block text-sm font-medium text-base-content">
            Kelas &amp; Mata Pelajaran <span className="text-error">*</span>
          </label>
          <select
            id={`${formId}-assignment`}
            value={subjectAssignmentId}
            disabled={assignmentLocked || isPending}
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
          {assignmentLocked ? (
            <p className="text-xs text-base-content/65">
              Kelas/mata pelajaran terkunci karena soal ini sudah dipakai di {editingItem?.blueprintUsageCount}{' '}
              kisi-kisi.
            </p>
          ) : null}
        </div>

        {/* Penghubung Tujuan Pembelajaran: Pilih dari CP/ATP atau Ketik Manual */}
        <div className="space-y-3 rounded-field border border-base-300 bg-base-200/35 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
              <BookOpen className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Tujuan Pembelajaran (TP)</span>
            </div>
            {teachingDocumentId ? (
              <div className="flex items-center gap-1.5">
                <Badge variant="info" size="xs" icon={Link2}>
                  Terhubung CP/ATP{linkedDocTitle ? `: ${linkedDocTitle}` : ''}
                </Badge>
                <button
                  type="button"
                  onClick={() => {
                    setTeachingDocumentId(null)
                    setLinkedDocTitle(null)
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs text-base-content/65 hover:text-error"
                  title="Lepaskan tautan CP/ATP"
                >
                  <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                  Lepas
                </button>
              </div>
            ) : (
              <Badge variant="neutral" size="xs">
                Isian Manual
              </Badge>
            )}
          </div>

          {cpObjectives.length > 0 ? (
            <div className="space-y-1">
              <label
                htmlFor={`${formId}-cp-picker`}
                className="block text-xs font-medium text-base-content/75"
              >
                Pilih cepat dari dokumen CP/ATP Anda (opsional)
              </label>
              <select
                id={`${formId}-cp-picker`}
                defaultValue=""
                disabled={isPending}
                onChange={(e) => {
                  handlePickCpObjective(e.target.value)
                  e.target.value = ''
                }}
                className="select select-bordered select-sm min-h-10 w-full bg-base-100"
              >
                <option value="">-- Pilih Tujuan Pembelajaran dari CP/ATP --</option>
                {cpObjectives.map((tp, idx) => (
                  <option key={`${tp.teachingDocumentId}-${idx}`} value={String(idx)}>
                    {tp.code ? `[${tp.code}] ` : ''}
                    {tp.objective.length > 90 ? `${tp.objective.slice(0, 90)}...` : tp.objective}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <p className="text-xs text-base-content/65">
              Belum ada dokumen CP/ATP pada penugasan ini — Anda dapat mengetik Tujuan Pembelajaran
              secara manual di bawah.
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="space-y-1 sm:col-span-1">
              <label htmlFor={`${formId}-tp-code`} className="block text-xs font-medium text-base-content/80">
                Kode TP (opsional)
              </label>
              <input
                id={`${formId}-tp-code`}
                type="text"
                value={learningObjectiveCode}
                disabled={isPending}
                onChange={(e) => setLearningObjectiveCode(e.target.value)}
                placeholder="Contoh: TP-1"
                className="input input-bordered input-sm min-h-10 w-full bg-base-100"
              />
            </div>

            <div className="space-y-1 sm:col-span-3">
              <label htmlFor={`${formId}-tp-text`} className="block text-xs font-medium text-base-content/80">
                Rumusan Tujuan Pembelajaran <span className="text-error">*</span>
              </label>
              <textarea
                id={`${formId}-tp-text`}
                rows={2}
                value={learningObjective}
                disabled={isPending}
                onChange={(e) => setLearningObjective(e.target.value)}
                placeholder="Tuliskan tujuan pembelajaran yang diukur oleh butir soal ini..."
                className="textarea textarea-bordered w-full bg-base-100 text-sm"
              />
            </div>
          </div>
        </div>

        {/* Jenis Soal & Tingkat Kesulitan */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={`${formId}-type`} className="block text-sm font-medium text-base-content">
              Jenis Soal <span className="text-error">*</span>
            </label>
            <select
              id={`${formId}-type`}
              value={questionType}
              disabled={isPending}
              onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
              className="select select-bordered min-h-11 w-full bg-base-100"
            >
              {QUESTION_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor={`${formId}-difficulty`} className="block text-sm font-medium text-base-content">
              Tingkat Kesulitan <span className="text-error">*</span>
            </label>
            <select
              id={`${formId}-difficulty`}
              value={difficulty}
              disabled={isPending}
              onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
              className="select select-bordered min-h-11 w-full bg-base-100"
            >
              {QUESTION_DIFFICULTY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Isi Soal */}
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-question`} className="block text-sm font-medium text-base-content">
            Isi / Pertanyaan Soal <span className="text-error">*</span>
          </label>
          <textarea
            id={`${formId}-question`}
            rows={4}
            value={questionText}
            disabled={isPending}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Ketikkan narasi dan pertanyaan soal secara lengkap..."
            className="textarea textarea-bordered w-full bg-base-100 text-sm"
          />
        </div>

        {/* Pilihan Jawaban (khusus Pilihan Ganda) */}
        {questionType === 'pilihan_ganda' ? (
          <div className="space-y-3 rounded-field border border-base-300 bg-base-200/25 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-base-content">
                Pilihan Jawaban &amp; Kunci <span className="text-error">*</span>
              </span>
              {options.length < MULTIPLE_CHOICE_OPTION_LABELS.length ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  icon={Plus}
                  disabled={isPending}
                  onClick={handleAddOption}
                >
                  Tambah Opsi
                </Button>
              ) : null}
            </div>

            <div className="space-y-2">
              {options.map((option, idx) => {
                const isKey = answerKey.trim().toUpperCase() === option.label
                return (
                  <div key={option.label} className="flex items-center gap-2">
                    <label
                      className={`flex min-h-10 cursor-pointer items-center gap-1.5 rounded-field border px-2.5 text-xs font-semibold transition-colors ${
                        isKey
                          ? 'border-success bg-success/15 text-success'
                          : 'border-base-300 bg-base-100 text-base-content/75'
                      }`}
                      title={`Tandai ${option.label} sebagai kunci jawaban`}
                    >
                      <input
                        type="radio"
                        name={`${formId}-mc-key`}
                        checked={isKey}
                        disabled={isPending}
                        onChange={() => setAnswerKey(option.label)}
                        className="radio radio-xs radio-success"
                      />
                      <span>{option.label}</span>
                    </label>

                    <input
                      type="text"
                      value={option.text}
                      disabled={isPending}
                      onChange={(e) => {
                        const val = e.target.value
                        setOptions((prev) =>
                          prev.map((item, itemIdx) =>
                            itemIdx === idx ? { ...item, text: val } : item,
                          ),
                        )
                      }}
                      placeholder={`Isi pilihan ${option.label}...`}
                      className="input input-bordered input-sm min-h-10 flex-1 bg-base-100"
                    />

                    {options.length > 2 ? (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRemoveOption(idx)}
                        aria-label={`Hapus pilihan ${option.label}`}
                        className="btn btn-ghost btn-sm btn-square text-base-content/60 hover:text-error"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    ) : null}
                  </div>
                )
              })}
            </div>

            <p className="text-xs text-base-content/65">
              Pilih tombol bulat di sebelah huruf opsi untuk menentukan <strong>Kunci Jawaban</strong>{' '}
              (saat ini: <strong>{answerKey.trim().toUpperCase() || '-'}</strong>).
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor={`${formId}-answer`} className="block text-sm font-medium text-base-content">
              Pedoman / Kunci Jawaban Uraian <span className="text-error">*</span>
            </label>
            <textarea
              id={`${formId}-answer`}
              rows={3}
              value={answerKey}
              disabled={isPending}
              onChange={(e) => setAnswerKey(e.target.value)}
              placeholder="Tuliskan poin-poin jawaban benar atau kunci uraian..."
              className="textarea textarea-bordered w-full bg-base-100 text-sm"
            />
          </div>
        )}

        {/* Pedoman Penskoran / Pembahasan Opsional */}
        <div className="space-y-1.5">
          <label htmlFor={`${formId}-rubric`} className="block text-sm font-medium text-base-content">
            Pembahasan / Pedoman Penskoran (opsional)
          </label>
          <textarea
            id={`${formId}-rubric`}
            rows={2}
            value={scoringRubric}
            disabled={isPending}
            onChange={(e) => setScoringRubric(e.target.value)}
            placeholder="Catatan pembahasan atau kriteria pemberian skor (opsional)..."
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
        >
          {editingItem ? 'Simpan Perubahan' : 'Simpan Butir Soal'}
        </Button>
      </div>
    </form>
  )
}
