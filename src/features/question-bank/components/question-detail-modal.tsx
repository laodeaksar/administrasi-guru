import { BookOpen, CheckCircle2, Link2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import {
  QUESTION_DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type QuestionDifficulty,
} from '@/shared/constants/question-bank'
import type { QuestionItemDto } from '@/shared/types/question-bank'

export interface QuestionDetailModalProps {
  item: QuestionItemDto | null
  onClose: () => void
}

function getDifficultyBadgeVariant(difficulty: QuestionDifficulty): 'success' | 'warning' | 'error' {
  if (difficulty === 'mudah') return 'success'
  if (difficulty === 'sedang') return 'warning'
  return 'error'
}

// Modal pratinjau lengkap satu Butir Soal (beserta pilihan jawaban & kunci/pedoman)
export function QuestionDetailModal({ item, onClose }: QuestionDetailModalProps) {
  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Detail Butir Soal"
      description={
        item
          ? `Kelas ${item.className} · ${item.subjectName} (${item.subjectCode}) · Guru: ${item.teacherName}`
          : undefined
      }
      size="lg"
    >
      {item ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="primary" size="sm">
              {QUESTION_TYPE_LABELS[item.questionType]}
            </Badge>
            <Badge variant={getDifficultyBadgeVariant(item.difficulty)} size="sm">
              {QUESTION_DIFFICULTY_LABELS[item.difficulty]}
            </Badge>
            {item.blueprintUsageCount > 0 ? (
              <Badge variant="info" size="sm">
                Dipakai di {item.blueprintUsageCount} kisi-kisi
              </Badge>
            ) : null}
            {item.teachingDocumentTitle ? (
              <Badge variant="neutral" size="sm" icon={Link2}>
                CP/ATP: {item.teachingDocumentTitle}
              </Badge>
            ) : null}
          </div>

          <div className="rounded-field border border-base-300 bg-base-200/35 p-3.5">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-base-content/70 uppercase">
              <BookOpen className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Tujuan Pembelajaran
            </p>
            <p className="text-sm text-base-content">
              {item.learningObjectiveCode ? (
                <span className="mr-1.5 font-semibold text-primary">
                  [{item.learningObjectiveCode}]
                </span>
              ) : null}
              {item.learningObjective}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
              Pertanyaan Soal
            </h3>
            <div className="rounded-field border border-base-300 bg-base-100 p-4 text-sm whitespace-pre-wrap text-base-content">
              {item.questionText}
            </div>
          </div>

          {item.questionType === 'pilihan_ganda' && item.options?.length ? (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                Pilihan Jawaban
              </h3>
              <div className="space-y-2">
                {item.options.map((opt) => {
                  const isCorrect = opt.label.toUpperCase() === item.answerKey.trim().toUpperCase()
                  return (
                    <div
                      key={opt.label}
                      className={`flex items-start gap-2.5 rounded-field border px-3.5 py-2.5 text-sm ${
                        isCorrect
                          ? 'border-success/40 bg-success/10 text-base-content'
                          : 'border-base-300 bg-base-100 text-base-content/85'
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isCorrect
                            ? 'bg-success text-success-content'
                            : 'bg-base-200 text-base-content/80'
                        }`}
                      >
                        {opt.label}
                      </span>
                      <span className="flex-1 whitespace-pre-wrap">{opt.text}</span>
                      {isCorrect ? (
                        <Badge variant="success" size="xs" icon={CheckCircle2}>
                          Kunci
                        </Badge>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                Pedoman / Kunci Jawaban
              </h3>
              <div className="rounded-field border border-success/35 bg-success/10 p-3.5 text-sm whitespace-pre-wrap text-base-content">
                {item.answerKey}
              </div>
            </div>
          )}

          {item.scoringRubric ? (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                Pembahasan / Pedoman Penskoran
              </h3>
              <div className="rounded-field border border-base-300 bg-base-200/30 p-3.5 text-sm whitespace-pre-wrap text-base-content/85">
                {item.scoringRubric}
              </div>
            </div>
          ) : null}

          <div className="flex justify-end border-t border-base-300 pt-3">
            <Button variant="outline" onClick={onClose}>
              Tutup
            </Button>
          </div>
        </div>
      ) : null}
    </Modal>
  )
}
