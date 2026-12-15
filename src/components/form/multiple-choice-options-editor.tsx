import { Plus, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { FieldError } from '@/components/form/field-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  type MultipleChoiceOptionLabel,
} from '@/shared/constants/question-bank'

export interface MultipleChoiceOptionItem {
  label: MultipleChoiceOptionLabel
  text: string
}

export interface MultipleChoiceOptionsEditorProps {
  options: ReadonlyArray<MultipleChoiceOptionItem>
  answerKey: string
  disabled?: boolean
  // Saat terkunci (mis. tugas sudah mulai dikerjakan siswa), tombol tambah/hapus disembunyikan dan seluruh kontrol dinonaktifkan
  locked?: boolean
  onAnswerKeyChange: (label: MultipleChoiceOptionLabel) => void
  onOptionTextChange?: (index: number, text: string) => void
  onAddOption: () => void
  onRemoveOption: (index: number) => void
  // Pesan error validasi per indeks opsi (mode terkendali standar)
  optionErrors?: ReadonlyArray<string | undefined>
  // Pesan error daftar opsi (mis. minimal 2 opsi)
  optionsError?: string
  // Pesan error kunci jawaban
  answerKeyError?: string
  // Render kotak input teks kustom (opsional, misalnya untuk pengikatan langsung TanStack React Form)
  renderOptionInput?: (option: MultipleChoiceOptionItem, index: number) => ReactNode
}

// Menambahkan opsi baru (A–E) hingga maksimal 5 pilihan tanpa duplikasi label
export function addMultipleChoiceOption(
  options: ReadonlyArray<MultipleChoiceOptionItem>,
): MultipleChoiceOptionItem[] {
  if (options.length >= MULTIPLE_CHOICE_OPTION_LABELS.length) {
    return options.map((opt) => ({ ...opt }))
  }

  const usedLabels = new Set(options.map((opt) => opt.label))
  const nextLabel = MULTIPLE_CHOICE_OPTION_LABELS.find((label) => !usedLabels.has(label))
  if (!nextLabel) {
    return options.map((opt) => ({ ...opt }))
  }

  return [...options.map((opt) => ({ ...opt })), { label: nextLabel, text: '' }]
}

// Menghapus opsi, merapikan urutan huruf (A, B, C, ...), dan menjaga kunci jawaban tetap mengikuti isi opsi yang benar
export function removeMultipleChoiceOption(
  options: ReadonlyArray<MultipleChoiceOptionItem>,
  removeIndex: number,
  currentAnswerKey: string,
): { options: MultipleChoiceOptionItem[]; answerKey: MultipleChoiceOptionLabel } {
  const normalizedKey = currentAnswerKey.trim().toUpperCase()

  if (options.length <= 2 || removeIndex < 0 || removeIndex >= options.length) {
    const fallbackKey =
      options.find((opt) => opt.label === normalizedKey)?.label ??
      options[0]?.label ??
      'A'
    return {
      options: options.map((opt) => ({ ...opt })),
      answerKey: fallbackKey,
    }
  }

  const previousKeyIndex = options.findIndex((opt) => opt.label === normalizedKey)
  const remaining = options.filter((_, idx) => idx !== removeIndex)
  const reindexed: MultipleChoiceOptionItem[] = remaining.map((opt, idx) => ({
    label: MULTIPLE_CHOICE_OPTION_LABELS[idx] as MultipleChoiceOptionLabel,
    text: opt.text,
  }))

  let nextKeyIndex = 0
  if (previousKeyIndex !== -1 && previousKeyIndex !== removeIndex) {
    nextKeyIndex = previousKeyIndex > removeIndex ? previousKeyIndex - 1 : previousKeyIndex
  }

  const nextKey = reindexed[nextKeyIndex]?.label ?? reindexed[0]?.label ?? 'A'
  return {
    options: reindexed,
    answerKey: nextKey,
  }
}

// Komponen reusable editor Pilihan Jawaban & Kunci (A–E) untuk Bank Soal dan Tugas Online
export function MultipleChoiceOptionsEditor({
  options,
  answerKey,
  disabled = false,
  locked = false,
  onAnswerKeyChange,
  onOptionTextChange,
  onAddOption,
  onRemoveOption,
  optionErrors,
  optionsError,
  answerKeyError,
  renderOptionInput,
}: MultipleChoiceOptionsEditorProps) {
  const isDisabled = disabled || locked
  const normalizedAnswerKey = answerKey.trim().toUpperCase()

  return (
    <div className="space-y-3 rounded-field border border-base-300 bg-base-200/25 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-base-content">
          Pilihan Jawaban &amp; Kunci <span className="text-error">*</span>
        </span>
        {!locked && options.length < MULTIPLE_CHOICE_OPTION_LABELS.length ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            icon={Plus}
            disabled={isDisabled}
            onClick={onAddOption}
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
          const isKey = normalizedAnswerKey === option.label
          return (
            <div key={option.label} className="flex items-start gap-2">
              <Button
                type="button"
                role="radio"
                aria-checked={isKey}
                variant={isKey ? 'success' : 'outline'}
                size="sm"
                disabled={isDisabled}
                onClick={() => onAnswerKeyChange(option.label)}
                title={`Tandai ${option.label} sebagai kunci jawaban`}
                className="min-h-10 min-w-10 font-bold"
              >
                {option.label}
              </Button>

              {renderOptionInput ? (
                renderOptionInput(option, idx)
              ) : (
                <Input
                  label={`Isi pilihan ${option.label}`}
                  hideLabel
                  size="sm"
                  required
                  maxLength={1000}
                  value={option.text}
                  disabled={isDisabled}
                  placeholder={`Isi pilihan ${option.label}...`}
                  error={optionErrors?.[idx]}
                  onChange={(val) => onOptionTextChange?.(idx, val)}
                  className="flex-1"
                />
              )}

              {!locked && options.length > 2 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  shape="square"
                  icon={Trash2}
                  disabled={isDisabled}
                  onClick={() => onRemoveOption(idx)}
                  aria-label={`Hapus pilihan ${option.label}`}
                  className="min-h-10 text-base-content/60 hover:text-error"
                />
              ) : null}
            </div>
          )
        })}
      </div>

      <FieldError message={optionsError} />
      <FieldError message={answerKeyError} />

      <p className="text-xs text-base-content/65">
        Klik tombol huruf di sebelah kiri opsi untuk menentukan{' '}
        <strong>Kunci Jawaban</strong> (saat ini:{' '}
        <strong>{normalizedAnswerKey || '-'}</strong>).
      </p>
    </div>
  )
}
