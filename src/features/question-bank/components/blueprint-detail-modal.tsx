import { AlertCircle, ClipboardList } from 'lucide-react'
import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { useQuestionBlueprintDetailQuery } from '@/features/question-bank/queries/question-bank-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  QUESTION_DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  type QuestionDifficulty,
} from '@/shared/constants/question-bank'

export interface BlueprintDetailModalProps {
  blueprintId: string | null
  onClose: () => void
  renderExportActions?: (blueprintId: string) => ReactNode
}

function getDifficultyVariant(difficulty: QuestionDifficulty): 'success' | 'warning' | 'error' {
  if (difficulty === 'mudah') return 'success'
  if (difficulty === 'sedang') return 'warning'
  return 'error'
}

// Modal detail Kisi-Kisi beserta ringkasan sebaran Tujuan Pembelajaran, Tingkat Kesulitan, & Ekspor PDF/Excel
export function BlueprintDetailModal({
  blueprintId,
  onClose,
  renderExportActions,
}: BlueprintDetailModalProps) {
  const detailQuery = useQuestionBlueprintDetailQuery(blueprintId)
  const blueprint = detailQuery.data

  return (
    <Modal
      open={Boolean(blueprintId)}
      onClose={onClose}
      title={blueprint?.title ?? 'Detail Kisi-Kisi Penilaian'}
      description={
        blueprint
          ? `Kelas ${blueprint.className} · ${blueprint.subjectName} (${blueprint.subjectCode}) · Guru: ${blueprint.teacherName}`
          : 'Memuat ringkasan dan daftar soal dalam kisi-kisi...'
      }
      size="xl"
    >
      {detailQuery.isLoading ? (
        <LoadingState variant="card" rows={3} label="Memuat detail kisi-kisi..." />
      ) : detailQuery.isError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{getErrorMessage(detailQuery.error, 'Gagal memuat detail kisi-kisi.')}</span>
        </div>
      ) : blueprint ? (
        <div className="space-y-5">
          {/* Baris aksi ekspor & metadata */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/35 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {blueprint.assessmentLabel ? (
                <Badge variant="primary" size="sm">
                  {blueprint.assessmentLabel}
                </Badge>
              ) : null}
              <Badge variant="info" size="sm" className="tabular-nums">
                {blueprint.summary.totalQuestions} Butir Soal
              </Badge>
              <Badge variant="neutral" size="sm" className="tabular-nums">
                Total Bobot: {blueprint.summary.totalScoreWeight}
              </Badge>
            </div>

            {renderExportActions ? (
              <div className="flex flex-wrap items-center gap-2">
                {renderExportActions(blueprint.id)}
              </div>
            ) : null}
          </div>

          <div className="max-h-[58vh] space-y-5 overflow-y-auto pr-1">
            {/* Ringkasan Sebaran Tingkat Kesulitan & Bentuk Soal */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-field border border-base-300 bg-base-100 p-3.5">
                <p className="mb-2 text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                  Sebaran Tingkat Kesulitan
                </p>
                <div className="flex flex-wrap gap-2">
                  {blueprint.summary.byDifficulty.map((entry) => (
                    <Badge
                      key={entry.difficulty}
                      variant={getDifficultyVariant(entry.difficulty)}
                      size="md"
                      className="tabular-nums"
                    >
                      {QUESTION_DIFFICULTY_LABELS[entry.difficulty]}: {entry.count} ({entry.percentage}%)
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="rounded-field border border-base-300 bg-base-100 p-3.5">
                <p className="mb-2 text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                  Sebaran Bentuk Soal
                </p>
                <div className="flex flex-wrap gap-2">
                  {blueprint.summary.byType.map((entry) => (
                    <Badge key={entry.questionType} variant="info" size="md" className="tabular-nums">
                      {QUESTION_TYPE_LABELS[entry.questionType]}: {entry.count} ({entry.percentage}%)
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            {/* Ringkasan per Tujuan Pembelajaran */}
            <div className="space-y-2">
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
                <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
                Ringkasan per Tujuan Pembelajaran &amp; Tingkat Kesulitan
              </h3>
              <div className="overflow-x-auto rounded-field border border-base-300">
                <table className="table table-sm w-full">
                  <thead>
                    <tr className="bg-base-200/60 text-xs text-base-content/80">
                      <th>Tujuan Pembelajaran</th>
                      <th className="text-center">Mudah</th>
                      <th className="text-center">Sedang</th>
                      <th className="text-center">Sulit</th>
                      <th className="text-center">Jumlah</th>
                      <th className="text-center">Bobot</th>
                      <th>No. Soal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blueprint.summary.byObjective.map((row, idx) => (
                      <tr key={idx} className="text-xs">
                        <td className="max-w-xs whitespace-normal">
                          {row.learningObjectiveCode ? (
                            <span className="mr-1 font-semibold text-primary">
                              [{row.learningObjectiveCode}]
                            </span>
                          ) : null}
                          {row.learningObjective}
                        </td>
                        <td className="text-center tabular-nums">{row.easyCount}</td>
                        <td className="text-center tabular-nums">{row.mediumCount}</td>
                        <td className="text-center tabular-nums">{row.hardCount}</td>
                        <td className="text-center font-semibold tabular-nums">
                          {row.totalQuestions}
                        </td>
                        <td className="text-center tabular-nums">{row.totalScoreWeight}</td>
                        <td className="tabular-nums">{row.questionNumbers.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Tabel Rincian Kisi-Kisi */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-base-content">Rincian Butir Kisi-Kisi</h3>
              <div className="overflow-x-auto rounded-field border border-base-300">
                <table className="table table-sm w-full">
                  <thead>
                    <tr className="bg-base-200/60 text-xs text-base-content/80">
                      <th className="w-16 text-center">No.</th>
                      <th>Tujuan Pembelajaran</th>
                      <th>Indikator Soal</th>
                      <th className="text-center">Bentuk</th>
                      <th className="text-center">Kesulitan</th>
                      <th className="text-center">Bobot</th>
                      <th>Kunci / Pedoman</th>
                    </tr>
                  </thead>
                  <tbody>
                    {blueprint.items.map((item) => (
                      <tr key={item.id} className="align-top text-xs">
                        <td className="text-center font-semibold tabular-nums">
                          {item.questionNumber}
                        </td>
                        <td className="max-w-[220px] whitespace-normal">
                          {item.learningObjectiveCode ? (
                            <span className="mr-1 font-semibold text-primary">
                              [{item.learningObjectiveCode}]
                            </span>
                          ) : null}
                          {item.learningObjective}
                        </td>
                        <td className="max-w-[220px] whitespace-normal text-base-content/80">
                          {item.indicator || (
                            <span className="text-base-content/45">
                              {item.questionText.length > 80
                                ? `${item.questionText.slice(0, 80)}...`
                                : item.questionText}
                            </span>
                          )}
                        </td>
                        <td className="text-center">
                          <Badge variant="neutral" size="xs">
                            {QUESTION_TYPE_LABELS[item.questionType]}
                          </Badge>
                        </td>
                        <td className="text-center">
                          <Badge variant={getDifficultyVariant(item.difficulty)} size="xs">
                            {QUESTION_DIFFICULTY_LABELS[item.difficulty]}
                          </Badge>
                        </td>
                        <td className="text-center font-medium tabular-nums">{item.scoreWeight}</td>
                        <td className="max-w-[180px] whitespace-normal font-medium text-base-content">
                          {item.answerKey}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {blueprint.notes ? (
              <div className="rounded-field border border-base-300 bg-base-200/30 p-3 text-xs text-base-content/80">
                <strong>Catatan:</strong> {blueprint.notes}
              </div>
            ) : null}
          </div>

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
