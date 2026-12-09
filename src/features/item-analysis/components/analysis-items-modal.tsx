import { AlertCircle, ClipboardList, Download, Plus, Save, Sparkles, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useConfigureAnalysisItemsMutation,
  useImportBlueprintAnalysisMutation,
} from '@/features/item-analysis/queries/item-analysis-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { configureAnalysisItemsPayloadSchema } from '@/shared/schemas/item-analysis'
import type {
  AnalysisBlueprintOptionDto,
  AnalysisItemDefinitionDto,
} from '@/shared/types/item-analysis'

export interface AnalysisItemsModalProps {
  open: boolean
  assessmentId: string
  assessmentTitle: string
  existingItems: AnalysisItemDefinitionDto[]
  availableBlueprints: AnalysisBlueprintOptionDto[]
  hasExistingScores: boolean
  onClose: () => void
}

interface DraftAnalysisItem {
  key: string
  id?: string
  questionItemId: string | null
  questionNumber: number
  label: string
  maxScore: number
}

// Modal Pengaturan Daftar Butir Soal Asesmen (Impor dari Kisi-Kisi Bank Soal atau Buat Manual)
export function AnalysisItemsModal({
  open,
  assessmentId,
  assessmentTitle,
  existingItems,
  availableBlueprints,
  hasExistingScores,
  onClose,
}: AnalysisItemsModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Atur Daftar Butir Soal Asesmen"
      description={`Asesmen: ${assessmentTitle}. Anda dapat mengimpor daftar butir langsung dari Kisi-Kisi Bank Soal atau mengatur nomor dan skor maksimal secara manual.`}
      size="lg"
    >
      {open ? (
        <AnalysisItemsModalBody
          key={`${assessmentId}-${existingItems.length}`}
          assessmentId={assessmentId}
          existingItems={existingItems}
          availableBlueprints={availableBlueprints}
          hasExistingScores={hasExistingScores}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function AnalysisItemsModalBody({
  assessmentId,
  existingItems,
  availableBlueprints,
  hasExistingScores,
  onClose,
}: Omit<AnalysisItemsModalProps, 'open' | 'assessmentTitle'>) {
  const formId = useId()
  const toast = useToast()
  const confirm = useConfirm()
  const configureMutation = useConfigureAnalysisItemsMutation(assessmentId)
  const importMutation = useImportBlueprintAnalysisMutation(assessmentId)

  const isPending = configureMutation.isPending || importMutation.isPending

  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(
    availableBlueprints[0]?.id ?? '',
  )
  const [quickCount, setQuickCount] = useState<number>(5)
  const [quickMaxScore, setQuickMaxScore] = useState<number>(1)
  const [draftItems, setDraftItems] = useState<DraftAnalysisItem[]>(() => {
    if (existingItems.length > 0) {
      return existingItems.map((item) => ({
        key: item.id,
        id: item.id,
        questionItemId: item.questionItemId,
        questionNumber: item.questionNumber,
        label: item.label,
        maxScore: item.maxScore,
      }))
    }
    return [
      {
        key: 'init-1',
        questionItemId: null,
        questionNumber: 1,
        label: 'Soal No. 1',
        maxScore: 1,
      },
    ]
  })
  const [formError, setFormError] = useState<string | null>(null)

  const handleImportBlueprint = async () => {
    if (!selectedBlueprintId) {
      setFormError('Pilih dokumen Kisi-Kisi terlebih dahulu.')
      return
    }
    setFormError(null)

    if (existingItems.length > 0 || hasExistingScores) {
      const confirmed = await confirm({
        variant: 'warning',
        title: 'Ganti Daftar Butir dari Kisi-Kisi?',
        description:
          'Daftar butir soal dan skor per butir siswa yang sudah tersimpan pada asesmen ini akan digantikan oleh daftar butir dari Kisi-Kisi terpilih.',
        confirmLabel: 'Ya, Impor Kisi-Kisi',
      })
      if (!confirmed) return
    }

    try {
      await importMutation.mutateAsync({ blueprintId: selectedBlueprintId })
      toast.success('Daftar butir soal berhasil diimpor dari Kisi-Kisi.', 'Berhasil')
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal mengimpor butir dari Kisi-Kisi.')
      setFormError(msg)
      toast.error(msg, 'Gagal')
    }
  }

  const handleQuickGenerate = () => {
    const count = Math.min(100, Math.max(1, Math.floor(quickCount) || 1))
    const maxScore = Math.min(1000, Math.max(0.5, Number(quickMaxScore) || 1))
    const highestNum = draftItems.reduce((acc, item) => Math.max(acc, item.questionNumber), 0)
    const startNumber = draftItems.length === 1 && !draftItems[0].id && draftItems[0].label === 'Soal No. 1'
      ? 1
      : highestNum + 1

    const generated: DraftAnalysisItem[] = Array.from({ length: count }, (_, idx) => {
      const num = startNumber + idx
      return {
        key: `gen-${Date.now()}-${idx}`,
        questionItemId: null,
        questionNumber: num,
        label: `Soal No. ${num}`,
        maxScore,
      }
    })

    if (startNumber === 1) {
      setDraftItems(generated)
    } else {
      setDraftItems((prev) => [...prev, ...generated])
    }
  }

  const handleAddRow = () => {
    const nextNumber = draftItems.reduce((acc, item) => Math.max(acc, item.questionNumber), 0) + 1
    setDraftItems((prev) => [
      ...prev,
      {
        key: `row-${Date.now()}-${nextNumber}`,
        questionItemId: null,
        questionNumber: nextNumber,
        label: `Soal No. ${nextNumber}`,
        maxScore: 1,
      },
    ])
  }

  const handleRemoveRow = (key: string) => {
    if (draftItems.length <= 1) return
    setDraftItems((prev) => prev.filter((item) => item.key !== key))
  }

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setFormError(null)

    const candidate = {
      items: draftItems.map((item) => ({
        id: item.id,
        questionItemId: item.questionItemId,
        questionNumber: item.questionNumber,
        label: item.label,
        maxScore: item.maxScore,
      })),
    }

    const parsed = configureAnalysisItemsPayloadSchema.safeParse(candidate)
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message ?? 'Periksa kembali daftar butir soal.'
      setFormError(msg)
      return
    }

    try {
      await configureMutation.mutateAsync(parsed.data)
      toast.success('Daftar butir soal analisis berhasil disimpan.', 'Tersimpan')
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal menyimpan daftar butir soal.')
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
        {/* Opsi A: Impor Cepat dari Kisi-Kisi Bank Soal */}
        <div className="space-y-2.5 rounded-field border border-primary/25 bg-primary/5 p-3.5">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
            <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Impor Cepat dari Kisi-Kisi Bank Soal</span>
          </div>

          {availableBlueprints.length > 0 ? (
            <div className="flex flex-col gap-2 sm:flex-row">
              <select
                value={selectedBlueprintId}
                disabled={isPending}
                onChange={(e) => setSelectedBlueprintId(e.target.value)}
                aria-label="Pilih kisi-kisi bank soal"
                className="select select-bordered select-sm min-h-10 flex-1 bg-base-100"
              >
                {availableBlueprints.map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.title}
                    {bp.assessmentLabel ? ` (${bp.assessmentLabel})` : ''} · {bp.questionCount} soal
                  </option>
                ))}
              </select>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={Download}
                loading={importMutation.isPending}
                loadingLabel="Mengimpor..."
                disabled={isPending || !selectedBlueprintId}
                onClick={() => void handleImportBlueprint()}
              >
                Impor Kisi-Kisi
              </Button>
            </div>
          ) : (
            <p className="text-xs text-base-content/70">
              Belum ada dokumen Kisi-Kisi di Bank Soal untuk kelas dan mata pelajaran ini. Anda dapat
              mengatur daftar butir soal secara manual di bawah.
            </p>
          )}
        </div>

        {/* Pembantu Tambah Cepat Manual */}
        <div className="space-y-2.5 rounded-field border border-base-300 bg-base-200/35 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-base-content">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Buat Cepat Nomor Soal Manual</span>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-base-content/70">Jumlah Butir</span>
              <input
                type="number"
                min={1}
                max={100}
                value={quickCount}
                disabled={isPending}
                onChange={(e) => setQuickCount(Number(e.target.value))}
                className="input input-bordered input-xs min-h-9 w-24 bg-base-100 tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="block text-[11px] font-medium text-base-content/70">
                Skor Maks/Butir
              </span>
              <input
                type="number"
                min={0.5}
                max={1000}
                step="any"
                value={quickMaxScore}
                disabled={isPending}
                onChange={(e) => setQuickMaxScore(Number(e.target.value))}
                className="input input-bordered input-xs min-h-9 w-28 bg-base-100 tabular-nums"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={handleQuickGenerate}
            >
              Tambahkan
            </Button>
          </div>
          <p className="text-[11px] text-base-content/65">
            Tips: untuk soal Pilihan Ganda gunakan skor maksimal <strong>1</strong> (0 = salah, 1 = benar); untuk soal Uraian sesuaikan dengan bobot skor maksimal soal.
          </p>
        </div>

        {/* Daftar Baris Butir Soal */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-base-content">
              Daftar Butir ({draftItems.length} Soal)
            </span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              icon={Plus}
              disabled={isPending}
              onClick={handleAddRow}
            >
              Tambah 1 Baris
            </Button>
          </div>

          <div className="space-y-2">
            {draftItems.map((item, idx) => (
              <div
                key={item.key}
                className="grid grid-cols-12 items-center gap-2 rounded-field border border-base-300 bg-base-100 p-2.5"
              >
                <div className="col-span-3 sm:col-span-2">
                  <label className="sr-only">Nomor soal</label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={item.questionNumber}
                    disabled={isPending}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      setDraftItems((prev) =>
                        prev.map((row, rowIdx) =>
                          rowIdx === idx ? { ...row, questionNumber: val } : row,
                        ),
                      )
                    }}
                    placeholder="No."
                    className="input input-bordered input-xs min-h-9 w-full bg-base-100 tabular-nums"
                  />
                </div>

                <div className="col-span-5 sm:col-span-6">
                  <label className="sr-only">Label atau indikator soal</label>
                  <input
                    type="text"
                    value={item.label}
                    disabled={isPending}
                    onChange={(e) => {
                      const val = e.target.value
                      setDraftItems((prev) =>
                        prev.map((row, rowIdx) => (rowIdx === idx ? { ...row, label: val } : row)),
                      )
                    }}
                    placeholder={`Label / indikator Soal No. ${item.questionNumber}`}
                    className="input input-bordered input-xs min-h-9 w-full bg-base-100"
                  />
                </div>

                <div className="col-span-3 sm:col-span-3">
                  <label className="sr-only">Skor maksimal</label>
                  <input
                    type="number"
                    min={0.1}
                    max={1000}
                    step="any"
                    value={item.maxScore}
                    disabled={isPending}
                    onChange={(e) => {
                      const val = Number(e.target.value)
                      setDraftItems((prev) =>
                        prev.map((row, rowIdx) =>
                          rowIdx === idx ? { ...row, maxScore: val } : row,
                        ),
                      )
                    }}
                    placeholder="Maks"
                    title="Skor maksimal untuk butir soal ini"
                    className="input input-bordered input-xs min-h-9 w-full bg-base-100 tabular-nums"
                  />
                </div>

                <div className="col-span-1 flex justify-end">
                  <button
                    type="button"
                    disabled={isPending || draftItems.length <= 1}
                    onClick={() => handleRemoveRow(item.key)}
                    aria-label={`Hapus soal nomor ${item.questionNumber}`}
                    className="btn btn-ghost btn-xs btn-square text-base-content/60 hover:text-error disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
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
          loading={configureMutation.isPending}
          loadingLabel="Menyimpan..."
          disabled={isPending}
        >
          Simpan Daftar Butir
        </Button>
      </div>
    </form>
  )
}
