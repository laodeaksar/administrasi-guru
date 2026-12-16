import { BookOpen, Check, Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { SearchInput } from '@/components/ui/search-input'
import { useAssignmentBankQuestionsQuery } from '@/features/assignment/queries/assignment-queries'
import {
  QUESTION_DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
} from '@/shared/constants/question-bank'
import type { AssignmentBankQuestionOptionDto } from '@/shared/types/assignment'

export interface BankQuestionPickerModalProps {
  open: boolean
  subjectAssignmentId: string | null
  existingQuestionItemIds: ReadonlySet<string>
  onClose: () => void
  onAddQuestions: (items: AssignmentBankQuestionOptionDto[]) => void
}

// Modal untuk memilih dan menyalin butir soal dari Bank Soal milik guru ke dalam Tugas Online
export function BankQuestionPickerModal({
  open,
  subjectAssignmentId,
  existingQuestionItemIds,
  onClose,
  onAddQuestions,
}: BankQuestionPickerModalProps) {
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  useEffect(() => {
    if (!open) {
      setSearch('')
      setSelectedIds([])
    }
  }, [open])

  const bankQuery = useAssignmentBankQuestionsQuery(subjectAssignmentId, search, open)
  const items = bankQuery.data?.items ?? []

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleConfirmAdd = () => {
    const selectedSet = new Set(selectedIds)
    const picked = items.filter((item) => selectedSet.has(item.id))
    if (picked.length === 0) return
    onAddQuestions(picked)
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Ambil Soal dari Bank Soal"
      description="Soal yang dipilih akan disalin ke dalam tugas ini. Mengubah Bank Soal di kemudian hari tidak mengubah soal pada tugas ini."
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            icon={Plus}
            disabled={selectedIds.length === 0}
            onClick={handleConfirmAdd}
          >
            {selectedIds.length > 0 ? `Tambah (${selectedIds.length})` : 'Tambah'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <SearchInput
              value={search}
              onChange={setSearch}
              placeholder="Cari isi soal atau Tujuan Pembelajaran..."
            />
          </div>
          <span className="text-xs font-medium text-base-content/70 tabular-nums">
            {selectedIds.length} soal dipilih
          </span>
        </div>

        {bankQuery.isLoading ? (
          <LoadingState variant="list" rows={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Belum ada butir soal yang sesuai"
            description="Pastikan Anda sudah membuat butir soal di menu Bank Soal untuk kelas dan mata pelajaran ini, atau tulis soal langsung di formulir tugas."
            compact
          />
        ) : (
          <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
            {items.map((item) => {
              const alreadyAdded = existingQuestionItemIds.has(item.id)
              const isSelected = selectedIds.includes(item.id)

              return (
                <label
                  key={item.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-box border p-3 transition-colors ${
                    alreadyAdded
                      ? 'cursor-not-allowed border-base-300 bg-base-200/50 opacity-70'
                      : isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-base-300 bg-base-100 hover:border-base-content/30'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="checkbox checkbox-primary checkbox-sm mt-0.5 shrink-0"
                    checked={alreadyAdded || isSelected}
                    disabled={alreadyAdded}
                    onChange={() => toggleSelect(item.id)}
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" size="xs">
                        {QUESTION_TYPE_LABELS[item.questionType]}
                      </Badge>
                      <Badge variant="secondary" size="xs">
                        {QUESTION_DIFFICULTY_LABELS[item.difficulty]}
                      </Badge>
                      {alreadyAdded ? (
                        <Badge variant="success" size="xs" className="gap-1">
                          <Check className="h-3 w-3" />
                          <span>Sudah ditambahkan</span>
                        </Badge>
                      ) : null}
                    </div>
                    <p className="line-clamp-3 text-sm text-base-content">{item.questionText}</p>
                    <p className="line-clamp-1 text-xs text-base-content/65">
                      TP:{' '}
                      {item.learningObjectiveCode ? `[${item.learningObjectiveCode}] ` : ''}
                      {item.learningObjective}
                    </p>
                  </div>
                </label>
              )
            })}
          </div>
        )}
      </div>
    </Modal>
  )
}
