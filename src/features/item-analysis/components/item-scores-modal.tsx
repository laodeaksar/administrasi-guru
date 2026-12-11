import { useForm } from '@tanstack/react-form'
import { AlertCircle, Save } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { SubmitButton } from '@/components/form'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import { useSaveItemScoresMutation } from '@/features/item-analysis/queries/item-analysis-queries'
import { getErrorMessage } from '@/lib/api-error'
import { saveItemScoresPayloadSchema } from '@/shared/schemas/item-analysis'
import type {
  AnalysisItemDefinitionDto,
  AnalysisMatrixStudentDto,
} from '@/shared/types/item-analysis'

export interface ItemScoresModalProps {
  open: boolean
  assessmentId: string
  assessmentTitle: string
  items: AnalysisItemDefinitionDto[]
  matrixStudents: AnalysisMatrixStudentDto[]
  onClose: () => void
}

function buildCellKey(studentId: string, itemId: string): string {
  return `${studentId}__${itemId}`
}

// Modal Input Matriks Skor Per Butir Siswa (0/1 cepat untuk PG, angka fleksibel untuk Uraian)
export function ItemScoresModal({
  open,
  assessmentId,
  assessmentTitle,
  items,
  matrixStudents,
  onClose,
}: ItemScoresModalProps) {
  if (!open) {
    return null
  }

  return (
    <ItemScoresModalDialog
      key={`${assessmentId}-${items.length}-${matrixStudents.length}`}
      assessmentId={assessmentId}
      assessmentTitle={assessmentTitle}
      items={items}
      matrixStudents={matrixStudents}
      onClose={onClose}
    />
  )
}

function ItemScoresModalDialog({
  assessmentId,
  assessmentTitle,
  items,
  matrixStudents,
  onClose,
}: Omit<ItemScoresModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const saveMutation = useSaveItemScoresMutation(assessmentId)
  const [serverError, setServerError] = useState<string | null>(null)
  const [validationSummary, setValidationSummary] = useState<string | null>(null)

  // Menyimpan nilai input per sel `${studentId}__${itemId}` (number | '') agar cocok dengan Input type="number"
  const initialScores = useMemo(() => {
    const initial: Record<string, number | ''> = {}
    for (const stu of matrixStudents) {
      for (const item of items) {
        const val = stu.scoresByItemId[item.id]
        initial[buildCellKey(stu.studentId, item.id)] =
          val !== null && val !== undefined ? val : ''
      }
    }
    return initial
  }, [items, matrixStudents])

  const totalMaxScore = useMemo(
    () => items.reduce((sum, item) => sum + item.maxScore, 0),
    [items],
  )

  const form = useForm({
    defaultValues: {
      scores: initialScores,
    },
    validators: {
      onSubmit: ({ value }) => {
        const fieldErrors: Record<string, string> = {}
        const entries: Array<{ analysisItemId: string; studentId: string; score: number | null }> = []
        let firstInvalidMessage: string | null = null
        let invalidCount = 0

        for (const stu of matrixStudents) {
          for (const item of items) {
            const cellKey = buildCellKey(stu.studentId, item.id)
            const raw = value.scores[cellKey]

            if (raw === '' || raw === undefined) {
              entries.push({
                analysisItemId: item.id,
                studentId: stu.studentId,
                score: null,
              })
              continue
            }

            if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > item.maxScore) {
              invalidCount += 1
              fieldErrors[`scores.${cellKey}`] = `0–${item.maxScore}`
              if (!firstInvalidMessage) {
                firstInvalidMessage = `Skor ${stu.studentName} pada Soal No. ${item.questionNumber} harus antara 0 sampai ${item.maxScore}.`
              }
              continue
            }

            entries.push({
              analysisItemId: item.id,
              studentId: stu.studentId,
              score: raw,
            })
          }
        }

        if (invalidCount > 0) {
          const summary =
            invalidCount === 1
              ? firstInvalidMessage
              : `${firstInvalidMessage} (${invalidCount} sel perlu diperbaiki)`
          setValidationSummary(summary)
          return {
            form: summary,
            fields: fieldErrors,
          }
        }

        const parsed = saveItemScoresPayloadSchema.safeParse({ scores: entries })
        if (!parsed.success) {
          const msg = parsed.error.issues[0]?.message ?? 'Isian skor per butir tidak valid.'
          setValidationSummary(msg)
          return { form: msg }
        }

        setValidationSummary(null)
        return undefined
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      setValidationSummary(null)

      const entries: Array<{ analysisItemId: string; studentId: string; score: number | null }> = []
      for (const stu of matrixStudents) {
        for (const item of items) {
          const raw = value.scores[buildCellKey(stu.studentId, item.id)]
          entries.push({
            analysisItemId: item.id,
            studentId: stu.studentId,
            score: raw === '' || raw === undefined ? null : raw,
          })
        }
      }

      const parsed = saveItemScoresPayloadSchema.safeParse({ scores: entries })
      if (!parsed.success) return

      try {
        await saveMutation.mutateAsync(parsed.data)
        toast.success(
          'Skor per butir siswa tersimpan dan hasil analisis diperbarui.',
          'Tersimpan',
        )
        onClose()
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal menyimpan skor per butir siswa.')
        setServerError(msg)
        toast.error(msg, 'Gagal')
      }
    },
  })

  const modalDescription = `Asesmen: ${assessmentTitle}. Masukkan skor yang diperoleh tiap siswa per nomor soal (tidak mengubah nilai akhir di menu Nilai).`

  if (matrixStudents.length === 0) {
    return (
      <Modal
        open
        onClose={onClose}
        title="Input Skor Per Butir Soal"
        description={modalDescription}
        size="xl"
        footer={
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        }
      >
        <EmptyState
          title="Belum ada siswa aktif di kelas ini"
          description="Admin perlu menempatkan siswa ke dalam kelas pada Tahun Ajaran aktif sebelum skor per butir dapat dicatat."
        />
      </Modal>
    )
  }

  const alertMessage = serverError ?? validationSummary

  return (
    <Modal
      open
      onClose={onClose}
      title="Input Skor Per Butir Soal"
      description={modalDescription}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saveMutation.isPending}>
            Batal
          </Button>
          <form.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <SubmitButton
                form={formId}
                isSubmitting={isSubmitting || saveMutation.isPending}
                loadingLabel="Menyimpan & Menghitung..."
                icon={Save}
              >
                Simpan Skor &amp; Hitung Analisis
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
      {alertMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{alertMessage}</span>
        </div>
      ) : null}

      <p className="text-xs text-base-content/70">
        Isi skor tiap siswa pada setiap nomor soal (kosongkan jika siswa belum mengikuti asesmen).
        Untuk butir bernilai maksimal 1 (Pilihan Ganda), Anda dapat langsung menekan tombol{' '}
        <strong>0</strong> / <strong>1</strong> atau mengetik angka.
      </p>

      <form.Subscribe
        selector={(state) => ({
          hasSubmitted: state.submissionAttempts > 0,
          scores: state.values.scores,
        })}
      >
        {({ hasSubmitted, scores }) => (
          <div className="overflow-x-auto rounded-field border border-base-300 bg-base-100">
            <table className="table table-xs w-full">
              <thead className="bg-base-200 text-xs text-base-content/80">
                <tr>
                  <th className="sticky left-0 z-20 min-w-[170px] bg-base-200">Siswa</th>
                  {items.map((item) => (
                    <th
                      key={item.id}
                      className="min-w-[88px] text-center whitespace-nowrap"
                      title={item.label}
                    >
                      <div>No. {item.questionNumber}</div>
                      <div className="text-[10px] font-normal text-base-content/60">
                        maks {item.maxScore}
                      </div>
                    </th>
                  ))}
                  <th className="min-w-[78px] text-center whitespace-nowrap">
                    <div>Total</div>
                    <div className="text-[10px] font-normal text-base-content/60">
                      / {totalMaxScore}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-base-300">
                {matrixStudents.map((stu) => {
                  let rowTotal = 0
                  let rowFilled = 0
                  for (const item of items) {
                    const cellVal = scores[buildCellKey(stu.studentId, item.id)]
                    if (typeof cellVal === 'number' && Number.isFinite(cellVal)) {
                      rowTotal += cellVal
                      rowFilled += 1
                    }
                  }

                  return (
                    <tr key={stu.studentId} className="hover:bg-base-200/35">
                      <td className="sticky left-0 z-10 bg-base-100 py-2 font-medium text-base-content">
                        <div className="max-w-[170px] truncate" title={stu.studentName}>
                          {stu.studentName}
                        </div>
                        <div className="text-[10px] font-normal text-base-content/55 tabular-nums">
                          {stu.nisn}
                        </div>
                      </td>

                      {items.map((item) => {
                        const cellKey = buildCellKey(stu.studentId, item.id)
                        const isBinary = item.maxScore === 1

                        return (
                          <td key={item.id} className="p-1.5 text-center align-top">
                            <form.Field
                              name={`scores.${cellKey}`}
                              validators={{
                                onChange: ({ value }) => {
                                  if (value === '' || value === undefined) return undefined
                                  if (
                                    typeof value !== 'number' ||
                                    !Number.isFinite(value) ||
                                    value < 0 ||
                                    value > item.maxScore
                                  ) {
                                    return `0–${item.maxScore}`
                                  }
                                  return undefined
                                },
                              }}
                            >
                              {(field) => {
                                const currentVal = field.state.value

                                if (isBinary) {
                                  return (
                                    <div className="inline-flex items-center gap-1 pt-0.5">
                                      <Button
                                        variant={currentVal === 0 ? 'error' : 'outline'}
                                        size="xs"
                                        disabled={saveMutation.isPending}
                                        onClick={() =>
                                          field.handleChange(currentVal === 0 ? '' : 0)
                                        }
                                        aria-label={`${stu.studentName} soal ${item.questionNumber} skor 0`}
                                        aria-pressed={currentVal === 0}
                                        className="min-w-7 px-1.5 tabular-nums"
                                      >
                                        0
                                      </Button>
                                      <Button
                                        variant={currentVal === 1 ? 'success' : 'outline'}
                                        size="xs"
                                        disabled={saveMutation.isPending}
                                        onClick={() =>
                                          field.handleChange(currentVal === 1 ? '' : 1)
                                        }
                                        aria-label={`${stu.studentName} soal ${item.questionNumber} skor 1`}
                                        aria-pressed={currentVal === 1}
                                        className="min-w-7 px-1.5 tabular-nums"
                                      >
                                        1
                                      </Button>
                                    </div>
                                  )
                                }

                                return (
                                  <Input
                                    type="number"
                                    field={field}
                                    label={`Skor ${stu.studentName} soal nomor ${item.questionNumber}`}
                                    hideLabel
                                    size="xs"
                                    min={0}
                                    max={item.maxScore}
                                    step="any"
                                    placeholder="-"
                                    disabled={saveMutation.isPending}
                                    showErrorAlways={hasSubmitted}
                                    className="mx-auto w-20"
                                    inputClassName="text-center"
                                  />
                                )
                              }}
                            </form.Field>
                          </td>
                        )
                      })}

                      <td className="text-center font-semibold tabular-nums text-base-content">
                        {rowFilled > 0 ? Math.round(rowTotal * 100) / 100 : '-'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </form.Subscribe>

      </form>
    </Modal>
  )
}
