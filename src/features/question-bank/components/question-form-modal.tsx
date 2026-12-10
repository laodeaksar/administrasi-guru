import { useForm } from '@tanstack/react-form'
import { AlertCircle, BookOpen, Link2, Plus, Save, Trash2, Unlink } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  extractFieldError,
  FieldError,
  mapZodIssuesToFormFields,
  SelectField,
  SubmitButton,
  TextareaField,
  TextField,
} from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FilterSelect } from '@/components/ui/filter-select'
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
  const toast = useToast()
  const createMutation = useCreateQuestionItemMutation()
  const updateMutation = useUpdateQuestionItemMutation()

  const isPending = createMutation.isPending || updateMutation.isPending
  const assignmentLocked = Boolean(editingItem && editingItem.blueprintUsageCount > 0)

  const [linkedDocTitle, setLinkedDocTitle] = useState<string | null>(
    editingItem?.teachingDocumentTitle ?? null,
  )
  const [serverError, setServerError] = useState<string | null>(null)

  const assignmentOptions = useMemo(
    () =>
      assignments.map((item) => ({
        value: item.id,
        label: item.label,
      })),
    [assignments],
  )

  const form = useForm({
    defaultValues: {
      subjectAssignmentId:
        editingItem?.subjectAssignmentId ?? defaultAssignmentId ?? assignments[0]?.id ?? '',
      teachingDocumentId: (editingItem?.teachingDocumentId ?? null) as string | null,
      learningObjectiveCode: editingItem?.learningObjectiveCode ?? '',
      learningObjective: editingItem?.learningObjective ?? '',
      questionType: (editingItem?.questionType ?? 'pilihan_ganda') as QuestionType,
      difficulty: (editingItem?.difficulty ?? 'sedang') as QuestionDifficulty,
      questionText: editingItem?.questionText ?? '',
      options:
        editingItem?.questionType === 'pilihan_ganda' && editingItem.options?.length
          ? editingItem.options.map((opt) => ({ label: opt.label, text: opt.text }))
          : buildDefaultOptions(),
      answerKey:
        editingItem?.answerKey ?? (editingItem?.questionType === 'uraian' ? '' : 'A'),
      scoringRubric: editingItem?.scoringRubric ?? '',
    },
    validators: {
      onSubmit: ({ value }) => {
        const candidate = {
          subjectAssignmentId: value.subjectAssignmentId,
          teachingDocumentId: value.teachingDocumentId,
          learningObjectiveCode: value.learningObjectiveCode,
          learningObjective: value.learningObjective,
          questionType: value.questionType,
          difficulty: value.difficulty,
          questionText: value.questionText,
          options: value.questionType === 'pilihan_ganda' ? value.options : null,
          answerKey:
            value.questionType === 'pilihan_ganda'
              ? value.answerKey.trim().toUpperCase()
              : value.answerKey,
          scoringRubric: value.scoringRubric,
        }

        const parsed = questionItemPayloadSchema.safeParse(candidate)
        if (!parsed.success) {
          const { fields, firstMessage } = mapZodIssuesToFormFields(parsed.error.issues)
          return {
            form: firstMessage ?? 'Periksa kembali isian butir soal.',
            fields,
          }
        }

        return undefined
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const candidate = {
        subjectAssignmentId: value.subjectAssignmentId,
        teachingDocumentId: value.teachingDocumentId,
        learningObjectiveCode: value.learningObjectiveCode,
        learningObjective: value.learningObjective,
        questionType: value.questionType,
        difficulty: value.difficulty,
        questionText: value.questionText,
        options: value.questionType === 'pilihan_ganda' ? value.options : null,
        answerKey:
          value.questionType === 'pilihan_ganda'
            ? value.answerKey.trim().toUpperCase()
            : value.answerKey,
        scoringRubric: value.scoringRubric,
      }

      const parsed = questionItemPayloadSchema.safeParse(candidate)
      if (!parsed.success) return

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
        setServerError(msg)
        toast.error(msg, 'Gagal')
      }
    },
  })

  const handleTypeChange = (nextType: QuestionType) => {
    const currentOptions = form.getFieldValue('options')
    const currentKey = form.getFieldValue('answerKey')

    if (nextType === 'pilihan_ganda') {
      const nextOpts = currentOptions.length >= 2 ? currentOptions : buildDefaultOptions()
      form.setFieldValue('options', nextOpts)
      if (!nextOpts.some((opt) => opt.label === currentKey.trim().toUpperCase())) {
        form.setFieldValue('answerKey', nextOpts[0]?.label ?? 'A')
      }
    } else if (MULTIPLE_CHOICE_OPTION_LABELS.includes(currentKey as MultipleChoiceOptionLabel)) {
      form.setFieldValue('answerKey', '')
    }
  }

  const handleAddOption = () => {
    const currentOptions = form.getFieldValue('options')
    if (currentOptions.length >= MULTIPLE_CHOICE_OPTION_LABELS.length) return
    const used = new Set(currentOptions.map((opt) => opt.label))
    const nextLabel = MULTIPLE_CHOICE_OPTION_LABELS.find((label) => !used.has(label))
    if (!nextLabel) return
    form.setFieldValue('options', [...currentOptions, { label: nextLabel, text: '' }])
  }

  const handleRemoveOption = (index: number) => {
    const currentOptions = form.getFieldValue('options')
    if (currentOptions.length <= 2) return
    const removed = currentOptions[index]
    const next = currentOptions.filter((_, idx) => idx !== index)
    form.setFieldValue('options', next)
    const currentKey = form.getFieldValue('answerKey')
    if (removed && currentKey.trim().toUpperCase() === removed.label) {
      form.setFieldValue('answerKey', next[0]?.label ?? 'A')
    }
  }

  return (
    <form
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
          selectedAssignmentId: state.values.subjectAssignmentId,
          teachingDocumentId: state.values.teachingDocumentId,
          questionType: state.values.questionType,
          answerKey: state.values.answerKey,
        })}
      >
        {({ hasSubmitted, selectedAssignmentId, teachingDocumentId, questionType, answerKey }) => {
          const selectedAssignment =
            assignments.find((a) => a.id === selectedAssignmentId) ?? null
          const cpObjectives = selectedAssignment?.cpAtpObjectives ?? []

          const handlePickCpObjective = (value: string) => {
            if (!value) return
            const picked = cpObjectives[Number(value)]
            if (!picked) return
            form.setFieldValue('teachingDocumentId', picked.teachingDocumentId)
            setLinkedDocTitle(picked.documentTitle)
            form.setFieldValue('learningObjectiveCode', picked.code)
            form.setFieldValue('learningObjective', picked.objective)
          }

          return (
            <div className="max-h-[62vh] space-y-4 overflow-y-auto pr-1">
              {/* Penugasan Mengajar */}
              <form.Field name="subjectAssignmentId">
                {(field) => (
                  <SelectField
                    field={field}
                    label="Kelas & Mata Pelajaran"
                    options={assignmentOptions}
                    placeholder="Pilih kelas dan mata pelajaran..."
                    required
                    disabled={assignmentLocked || isPending}
                    showErrorAlways={hasSubmitted}
                    helperText={
                      assignmentLocked
                        ? `Kelas/mata pelajaran terkunci karena soal ini sudah dipakai di ${editingItem?.blueprintUsageCount} kisi-kisi.`
                        : undefined
                    }
                    onValueChange={() => {
                      // Lepaskan tautan CP/ATP lama bila berpindah penugasan
                      form.setFieldValue('teachingDocumentId', null)
                      setLinkedDocTitle(null)
                    }}
                  />
                )}
              </form.Field>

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
                      <Button
                        variant="ghost"
                        size="xs"
                        icon={Unlink}
                        disabled={isPending}
                        onClick={() => {
                          form.setFieldValue('teachingDocumentId', null)
                          setLinkedDocTitle(null)
                        }}
                        className="text-base-content/70 hover:text-error"
                        title="Lepaskan tautan CP/ATP"
                      >
                        Lepas
                      </Button>
                    </div>
                  ) : (
                    <Badge variant="neutral" size="xs">
                      Isian Manual
                    </Badge>
                  )}
                </div>

                {cpObjectives.length > 0 ? (
                  <FilterSelect
                    value=""
                    disabled={isPending}
                    label="Pilih cepat dari dokumen CP/ATP Anda (opsional)"
                    placeholder="-- Pilih Tujuan Pembelajaran dari CP/ATP --"
                    size="sm"
                    options={cpObjectives.map((tp, idx) => ({
                      value: String(idx),
                      label: `${tp.code ? `[${tp.code}] ` : ''}${
                        tp.objective.length > 90
                          ? `${tp.objective.slice(0, 90)}...`
                          : tp.objective
                      }`,
                    }))}
                    onChange={handlePickCpObjective}
                  />
                ) : (
                  <p className="text-xs text-base-content/65">
                    Belum ada dokumen CP/ATP pada penugasan ini — Anda dapat mengetik Tujuan
                    Pembelajaran secara manual di bawah.
                  </p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <form.Field name="learningObjectiveCode">
                    {(field) => (
                      <TextField
                        field={field}
                        label="Kode TP (opsional)"
                        size="sm"
                        maxLength={40}
                        placeholder="Contoh: TP-1"
                        disabled={isPending}
                        showErrorAlways={hasSubmitted}
                        className="sm:col-span-1"
                      />
                    )}
                  </form.Field>

                  <form.Field name="learningObjective">
                    {(field) => (
                      <div className="sm:col-span-3">
                        <TextareaField
                          field={field}
                          label="Rumusan Tujuan Pembelajaran"
                          rows={2}
                          minLength={3}
                          maxLength={1000}
                          required
                          disabled={isPending}
                          placeholder="Tuliskan tujuan pembelajaran yang diukur oleh butir soal ini..."
                          showErrorAlways={hasSubmitted}
                        />
                      </div>
                    )}
                  </form.Field>
                </div>
              </div>

              {/* Jenis Soal & Tingkat Kesulitan */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <form.Field name="questionType">
                  {(field) => (
                    <SelectField
                      field={field}
                      label="Jenis Soal"
                      options={QUESTION_TYPE_OPTIONS}
                      placeholder=""
                      required
                      disabled={isPending}
                      showErrorAlways={hasSubmitted}
                      onValueChange={(next) => handleTypeChange(next as QuestionType)}
                    />
                  )}
                </form.Field>

                <form.Field name="difficulty">
                  {(field) => (
                    <SelectField
                      field={field}
                      label="Tingkat Kesulitan"
                      options={QUESTION_DIFFICULTY_OPTIONS}
                      placeholder=""
                      required
                      disabled={isPending}
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>
              </div>

              {/* Isi Soal */}
              <form.Field name="questionText">
                {(field) => (
                  <TextareaField
                    field={field}
                    label="Isi / Pertanyaan Soal"
                    rows={4}
                    minLength={5}
                    maxLength={5000}
                    required
                    disabled={isPending}
                    placeholder="Ketikkan narasi dan pertanyaan soal secara lengkap..."
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              {/* Pilihan Jawaban (khusus Pilihan Ganda) */}
              {questionType === 'pilihan_ganda' ? (
                <form.Field name="options" mode="array">
                  {(optionsField) => {
                    const options = optionsField.state.value
                    const optionsArrayError = hasSubmitted
                      ? extractFieldError(optionsField.state.meta.errors)
                      : undefined

                    return (
                      <div className="space-y-3 rounded-field border border-base-300 bg-base-200/25 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-base-content">
                            Pilihan Jawaban &amp; Kunci <span className="text-error">*</span>
                          </span>
                          {options.length < MULTIPLE_CHOICE_OPTION_LABELS.length ? (
                            <Button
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

                        <div
                          role="radiogroup"
                          aria-label="Pilihan jawaban dan kunci"
                          className="space-y-2.5"
                        >
                          {options.map((option, idx) => {
                            const isKey = answerKey.trim().toUpperCase() === option.label
                            return (
                              <div key={option.label} className="flex items-start gap-2">
                                <Button
                                  role="radio"
                                  aria-checked={isKey}
                                  variant={isKey ? 'success' : 'outline'}
                                  size="sm"
                                  disabled={isPending}
                                  onClick={() => form.setFieldValue('answerKey', option.label)}
                                  title={`Tandai ${option.label} sebagai kunci jawaban`}
                                  className="min-h-10 min-w-10 font-bold"
                                >
                                  {option.label}
                                </Button>

                                <form.Field name={`options[${idx}].text`}>
                                  {(optTextField) => (
                                    <TextField
                                      field={optTextField}
                                      label={`Isi pilihan ${option.label}`}
                                      hideLabel
                                      size="sm"
                                      required
                                      maxLength={1000}
                                      disabled={isPending}
                                      placeholder={`Isi pilihan ${option.label}...`}
                                      showErrorAlways={hasSubmitted}
                                      className="flex-1"
                                    />
                                  )}
                                </form.Field>

                                {options.length > 2 ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    shape="square"
                                    icon={Trash2}
                                    disabled={isPending}
                                    onClick={() => handleRemoveOption(idx)}
                                    aria-label={`Hapus pilihan ${option.label}`}
                                    className="min-h-10 text-base-content/60 hover:text-error"
                                  />
                                ) : null}
                              </div>
                            )
                          })}
                        </div>

                        <FieldError message={optionsArrayError} />

                        <form.Field name="answerKey">
                          {(answerKeyField) => (
                            <FieldError
                              message={
                                hasSubmitted
                                  ? extractFieldError(answerKeyField.state.meta.errors)
                                  : undefined
                              }
                            />
                          )}
                        </form.Field>

                        <p className="text-xs text-base-content/65">
                          Klik tombol huruf di sebelah kiri opsi untuk menentukan{' '}
                          <strong>Kunci Jawaban</strong> (saat ini:{' '}
                          <strong>{answerKey.trim().toUpperCase() || '-'}</strong>).
                        </p>
                      </div>
                    )
                  }}
                </form.Field>
              ) : (
                <form.Field name="answerKey">
                  {(field) => (
                    <TextareaField
                      field={field}
                      label="Pedoman / Kunci Jawaban Uraian"
                      rows={3}
                      minLength={3}
                      maxLength={3000}
                      required
                      disabled={isPending}
                      placeholder="Tuliskan poin-poin jawaban benar atau kunci uraian..."
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>
              )}

              {/* Pedoman Penskoran / Pembahasan Opsional */}
              <form.Field name="scoringRubric">
                {(field) => (
                  <TextareaField
                    field={field}
                    label="Pembahasan / Pedoman Penskoran (opsional)"
                    rows={2}
                    maxLength={3000}
                    disabled={isPending}
                    placeholder="Catatan pembahasan atau kriteria pemberian skor (opsional)..."
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>
            </div>
          )
        }}
      </form.Subscribe>

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={isPending}>
          Batal
        </Button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <SubmitButton
              isSubmitting={isSubmitting || isPending}
              loadingLabel="Menyimpan..."
              icon={Save}
            >
              {editingItem ? 'Simpan Perubahan' : 'Simpan Butir Soal'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
