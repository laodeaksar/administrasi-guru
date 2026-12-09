import { AlertCircle, Save } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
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

// Modal Input Matriks Skor Per Butir Siswa (0/1 cepat untuk PG, angka fleksibel untuk Uraian)
export function ItemScoresModal({
  open,
  assessmentId,
  assessmentTitle,
  items,
  matrixStudents,
  onClose,
}: ItemScoresModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Input Skor Per Butir Soal"
      description={`Asesmen: ${assessmentTitle}. Masukkan skor yang diperoleh tiap siswa per nomor soal (tidak mengubah nilai akhir di menu Nilai).`}
      size="xl"
    >
      {open ? (
        <ItemScoresModalBody
          key={`${assessmentId}-${items.length}-${matrixStudents.length}`}
          assessmentId={assessmentId}
          items={items}
          matrixStudents={matrixStudents}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function ItemScoresModalBody({
  assessmentId,
  items,
  matrixStudents,
  onClose,
}: Omit<ItemScoresModalProps, 'open' | 'assessmentTitle'>) {
  const formId = useId()
  const toast = useToast()
  const saveMutation = useSaveItemScoresMutation(assessmentId)

  // Menyimpan nilai input sebagai string per sel `${studentId}::${itemId}` agar mudah dikosongkan/diedit
  const [cellValues, setCellValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const stu of matrixStudents) {
      for (const item of items) {
        const val = stu.scoresByItemId[item.id]
        initial[`${stu.studentId}::${item.id}`] =
          val !== null && val !== undefined ? String(val) : ''
      }
    }
    return initial
  })
  const [formError, setFormError] = useState<string | null>(null)

  const totalMaxScore = useMemo(
    () => items.reduce((sum, item) => sum + item.maxScore, 0),
    [items],
  )

  const handleCellChange = (studentId: string, itemId: string, rawValue: string) => {
    setCellValues((prev) => ({
      ...prev,
      [`${studentId}::${itemId}`]: rawValue,
    }))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setFormError(null)

    const entries: Array<{ analysisItemId: string; studentId: string; score: number | null }> = []

    for (const stu of matrixStudents) {
      for (const item of items) {
        const raw = (cellValues[`${stu.studentId}::${item.id}`] ?? '').trim()
        if (raw === '') {
          entries.push({
            analysisItemId: item.id,
            studentId: stu.studentId,
            score: null,
          })
          continue
        }

        const num = Number(raw)
        if (!Number.isFinite(num) || num < 0 || num > item.maxScore) {
          setFormError(
            `Skor ${stu.studentName} pada Soal No. ${item.questionNumber} harus berupa angka antara 0 sampai ${item.maxScore}.`,
          )
          return
        }

        entries.push({
          analysisItemId: item.id,
          studentId: stu.studentId,
          score: num,
        })
      }
    }

    const parsed = saveItemScoresPayloadSchema.safeParse({ scores: entries })
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Isian skor per butir tidak valid.')
      return
    }

    try {
      await saveMutation.mutateAsync(parsed.data)
      toast.success(
        'Skor per butir siswa tersimpan dan hasil analisis diperbarui.',
        'Tersimpan',
      )
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal menyimpan skor per butir siswa.')
      setFormError(msg)
      toast.error(msg, 'Gagal')
    }
  }

  if (matrixStudents.length === 0) {
    return (
      <div className="space-y-4">
        <EmptyState
          title="Belum ada siswa aktif di kelas ini"
          description="Admin perlu menempatkan siswa ke dalam kelas pada Tahun Ajaran aktif sebelum skor per butir dapat dicatat."
        />
        <div className="flex justify-end">
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </div>
      </div>
    )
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

      <p className="text-xs text-base-content/70">
        Isi skor tiap siswa pada setiap nomor soal (kosongkan jika siswa belum mengikuti asesmen).
        Untuk butir bernilai maksimal 1 (Pilihan Ganda), Anda dapat langsung menekan tombol{' '}
        <strong>0</strong> / <strong>1</strong> atau mengetik angka.
      </p>

      <div className="max-h-[56vh] overflow-auto rounded-field border border-base-300 bg-base-100">
        <table className="table table-xs w-full">
          <thead className="sticky top-0 z-10 bg-base-200 text-xs text-base-content/80">
            <tr>
              <th className="sticky left-0 z-20 min-w-[170px] bg-base-200">Siswa</th>
              {items.map((item) => (
                <th
                  key={item.id}
                  className="min-w-[82px] text-center whitespace-nowrap"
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
                const raw = (cellValues[`${stu.studentId}::${item.id}`] ?? '').trim()
                if (raw !== '' && !Number.isNaN(Number(raw))) {
                  rowTotal += Number(raw)
                  rowFilled += 1
                }
              }

              return (
                <tr key={stu.studentId} className="hover:bg-base-200/35">
                  <td className="sticky left-0 z-10 bg-base-100 py-2 font-medium text-base-content">
                    <div className="truncate max-w-[170px]" title={stu.studentName}>
                      {stu.studentName}
                    </div>
                    <div className="text-[10px] font-normal text-base-content/55 tabular-nums">
                      {stu.nisn}
                    </div>
                  </td>

                  {items.map((item) => {
                    const cellKey = `${stu.studentId}::${item.id}`
                    const rawVal = cellValues[cellKey] ?? ''
                    const isBinary = item.maxScore === 1

                    return (
                      <td key={item.id} className="p-1.5 text-center">
                        {isBinary ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={saveMutation.isPending}
                              onClick={() =>
                                handleCellChange(
                                  stu.studentId,
                                  item.id,
                                  rawVal === '0' ? '' : '0',
                                )
                              }
                              className={`btn btn-xs min-w-7 px-1.5 tabular-nums ${
                                rawVal === '0'
                                  ? 'btn-error text-error-content'
                                  : 'btn-ghost border border-base-300'
                              }`}
                              aria-label={`${stu.studentName} soal ${item.questionNumber} skor 0`}
                            >
                              0
                            </button>
                            <button
                              type="button"
                              disabled={saveMutation.isPending}
                              onClick={() =>
                                handleCellChange(
                                  stu.studentId,
                                  item.id,
                                  rawVal === '1' ? '' : '1',
                                )
                              }
                              className={`btn btn-xs min-w-7 px-1.5 tabular-nums ${
                                rawVal === '1'
                                  ? 'btn-success text-success-content'
                                  : 'btn-ghost border border-base-300'
                              }`}
                              aria-label={`${stu.studentName} soal ${item.questionNumber} skor 1`}
                            >
                              1
                            </button>
                          </div>
                        ) : (
                          <input
                            type="number"
                            min={0}
                            max={item.maxScore}
                            step="any"
                            value={rawVal}
                            disabled={saveMutation.isPending}
                            onChange={(e) => handleCellChange(stu.studentId, item.id, e.target.value)}
                            aria-label={`Skor ${stu.studentName} soal nomor ${item.questionNumber}`}
                            placeholder="-"
                            className="input input-bordered input-xs min-h-8 w-16 bg-base-100 text-center tabular-nums"
                          />
                        )}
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

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={saveMutation.isPending}
        >
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={Save}
          loading={saveMutation.isPending}
          loadingLabel="Menyimpan & Menghitung..."
        >
          Simpan Skor &amp; Hitung Analisis
        </Button>
      </div>
    </form>
  )
}
