import { useForm } from '@tanstack/react-form'
import { AlertCircle, ClipboardList, Download, Plus, Save, Sparkles, Trash2 } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { z } from 'zod'
import {
  extractFieldError,
  FieldError,
  mapZodIssuesToFormFields,
  SubmitButton,
} from '@/components/form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Select } from '@/components/ui/select'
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
  questionNumber: number | ''
  label: string
  maxScore: number | ''
}

const quickGenerateSchema = z.object({
  quickCount: z.coerce
    .number({ error: 'Jumlah butir wajib berupa angka' })
    .int('Jumlah butir harus bilangan bulat')
    .min(1, 'Minimal 1 butir')
    .max(100, 'Maksimal 100 butir'),
  quickMaxScore: z.coerce
    .number({ error: 'Skor maks wajib berupa angka' })
    .gt(0, 'Skor maks harus > 0')
    .max(1000, 'Skor maks paling besar 1000'),
})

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
  if (!open) {
    return null
  }

  return (
    <AnalysisItemsModalDialog
      key={`${assessmentId}-${existingItems.length}`}
      assessmentId={assessmentId}
      assessmentTitle={assessmentTitle}
      existingItems={existingItems}
      availableBlueprints={availableBlueprints}
      hasExistingScores={hasExistingScores}
      onClose={onClose}
    />
  )
}

function AnalysisItemsModalDialog({
  assessmentId,
  assessmentTitle,
  existingItems,
  availableBlueprints,
  hasExistingScores,
  onClose,
}: Omit<AnalysisItemsModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const confirm = useConfirm()
  const configureMutation = useConfigureAnalysisItemsMutation(assessmentId)
  const importMutation = useImportBlueprintAnalysisMutation(assessmentId)

  const isPending = configureMutation.isPending || importMutation.isPending

  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>(
    availableBlueprints[0]?.id ?? '',
  )
  const [serverError, setServerError] = useState<string | null>(null)

  const blueprintOptions = useMemo(
    () =>
      availableBlueprints.map((bp) => ({
        value: bp.id,
        label: `${bp.title}${bp.assessmentLabel ? ` (${bp.assessmentLabel})` : ''} · ${bp.questionCount} soal`,
      })),
    [availableBlueprints],
  )

  const initialItems: DraftAnalysisItem[] = useMemo(() => {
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
  }, [existingItems])

  const itemsForm = useForm({
    defaultValues: {
      items: initialItems,
    },
    validators: {
      onSubmit: ({ value }) => {
        const candidate = {
          items: value.items.map((item) => ({
            id: item.id,
            questionItemId: item.questionItemId,
            questionNumber: item.questionNumber === '' ? 0 : item.questionNumber,
            label: item.label,
            maxScore: item.maxScore === '' ? 0 : item.maxScore,
          })),
        }

        const parsed = configureAnalysisItemsPayloadSchema.safeParse(candidate)
        if (!parsed.success) {
          const { fields, firstMessage } = mapZodIssuesToFormFields(parsed.error.issues)
          return {
            form: firstMessage ?? 'Periksa kembali daftar butir soal.',
            fields,
          }
        }

        return undefined
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const candidate = {
        items: value.items.map((item) => ({
          id: item.id,
          questionItemId: item.questionItemId,
          questionNumber: item.questionNumber === '' ? 0 : item.questionNumber,
          label: item.label,
          maxScore: item.maxScore === '' ? 0 : item.maxScore,
        })),
      }

      const parsed = configureAnalysisItemsPayloadSchema.safeParse(candidate)
      if (!parsed.success) return

      try {
        await configureMutation.mutateAsync(parsed.data)
        toast.success('Daftar butir soal analisis berhasil disimpan.', 'Tersimpan')
        onClose()
      } catch (err) {
        const msg = getErrorMessage(err, 'Gagal menyimpan daftar butir soal.')
        setServerError(msg)
        toast.error(msg, 'Gagal')
      }
    },
  })

  // Sub-form tanpa tag <form> bersarang untuk validasi pembantu "Buat Cepat Nomor Soal Manual"
  const quickForm = useForm({
    defaultValues: {
      quickCount: 5 as number | '',
      quickMaxScore: 1 as number | '',
    },
    validators: {
      onSubmit: ({ value }) => {
        const parsed = quickGenerateSchema.safeParse({
          quickCount: value.quickCount === '' ? 0 : value.quickCount,
          quickMaxScore: value.quickMaxScore === '' ? 0 : value.quickMaxScore,
        })
        if (!parsed.success) {
          const { fields, firstMessage } = mapZodIssuesToFormFields(parsed.error.issues)
          return {
            form: firstMessage ?? 'Periksa isian buat cepat.',
            fields,
          }
        }
        return undefined
      },
    },
    onSubmit: async ({ value }) => {
      const parsed = quickGenerateSchema.safeParse({
        quickCount: value.quickCount === '' ? 0 : value.quickCount,
        quickMaxScore: value.quickMaxScore === '' ? 0 : value.quickMaxScore,
      })
      if (!parsed.success) return

      const count = parsed.data.quickCount
      const maxScore = parsed.data.quickMaxScore
      const currentItems = itemsForm.getFieldValue('items')
      const highestNum = currentItems.reduce(
        (acc, item) => Math.max(acc, Number(item.questionNumber) || 0),
        0,
      )
      const isInitialPlaceholder =
        currentItems.length === 1 &&
        !currentItems[0].id &&
        currentItems[0].label === 'Soal No. 1' &&
        Number(currentItems[0].questionNumber) === 1
      const startNumber = isInitialPlaceholder ? 1 : highestNum + 1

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

      if (isInitialPlaceholder) {
        itemsForm.setFieldValue('items', generated)
      } else {
        itemsForm.setFieldValue('items', [...currentItems, ...generated])
      }
    },
  })

  const handleImportBlueprint = async () => {
    if (!selectedBlueprintId) {
      setServerError('Pilih dokumen Kisi-Kisi terlebih dahulu.')
      return
    }
    setServerError(null)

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
      setServerError(msg)
      toast.error(msg, 'Gagal')
    }
  }

  const handleAddRow = () => {
    const currentItems = itemsForm.getFieldValue('items')
    const nextNumber =
      currentItems.reduce((acc, item) => Math.max(acc, Number(item.questionNumber) || 0), 0) + 1
    itemsForm.setFieldValue('items', [
      ...currentItems,
      {
        key: `row-${Date.now()}-${nextNumber}`,
        questionItemId: null,
        questionNumber: nextNumber,
        label: `Soal No. ${nextNumber}`,
        maxScore: 1,
      },
    ])
  }

  const handleRemoveRow = (index: number) => {
    const currentItems = itemsForm.getFieldValue('items')
    if (currentItems.length <= 1) return
    itemsForm.setFieldValue(
      'items',
      currentItems.filter((_, idx) => idx !== index),
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Atur Daftar Butir Soal Asesmen"
      description={`Asesmen: ${assessmentTitle}. Anda dapat mengimpor daftar butir langsung dari Kisi-Kisi Bank Soal atau mengatur nomor dan skor maksimal secara manual.`}
      size="lg"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Batal
          </Button>
          <itemsForm.Subscribe selector={(state) => state.isSubmitting}>
            {(isSubmitting) => (
              <SubmitButton
                form={formId}
                isSubmitting={isSubmitting || configureMutation.isPending}
                disabled={isPending}
                loadingLabel="Menyimpan..."
                icon={Save}
              >
                Simpan Daftar Butir
              </SubmitButton>
            )}
          </itemsForm.Subscribe>
        </>
      }
    >
      <div className="space-y-4">
        {serverError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        ) : null}

        <div className="space-y-4">
        {/* Opsi A: Impor Cepat dari Kisi-Kisi Bank Soal */}
        <div className="space-y-2.5 rounded-field border border-primary/25 bg-primary/5 p-3.5">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-base-content">
            <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Impor Cepat dari Kisi-Kisi Bank Soal</span>
          </div>

          {availableBlueprints.length > 0 ? (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Select
                value={selectedBlueprintId}
                onChange={setSelectedBlueprintId}
                options={blueprintOptions}
                ariaLabel="Pilih kisi-kisi bank soal"
                disabled={isPending}
                size="sm"
                className="flex-1"
              />
              <Button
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

        {/* Pembantu Tambah Cepat Manual (dikelola TanStack React Form tanpa tag <form> bersarang) */}
        <div className="space-y-2.5 rounded-field border border-base-300 bg-base-200/35 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-base-content">
            <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Buat Cepat Nomor Soal Manual</span>
          </div>
          <quickForm.Subscribe selector={(state) => state.submissionAttempts > 0}>
            {(quickSubmitted) => (
              <div className="flex flex-wrap items-start gap-2">
                <quickForm.Field name="quickCount">
                  {(field) => (
                    <Input
                      type="number"
                      field={field}
                      label="Jumlah Butir"
                      size="xs"
                      min={1}
                      max={100}
                      step={1}
                      required
                      disabled={isPending}
                      showErrorAlways={quickSubmitted}
                      className="w-28"
                    />
                  )}
                </quickForm.Field>

                <quickForm.Field name="quickMaxScore">
                  {(field) => (
                    <Input
                      type="number"
                      field={field}
                      label="Skor Maks/Butir"
                      size="xs"
                      min={0.5}
                      max={1000}
                      step="any"
                      required
                      disabled={isPending}
                      showErrorAlways={quickSubmitted}
                      className="w-32"
                    />
                  )}
                </quickForm.Field>

                <div className="pt-5">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => void quickForm.handleSubmit()}
                  >
                    Tambahkan
                  </Button>
                </div>
              </div>
            )}
          </quickForm.Subscribe>
          <p className="text-[11px] text-base-content/65">
            Tips: untuk soal Pilihan Ganda gunakan skor maksimal <strong>1</strong> (0 = salah, 1 =
            benar); untuk soal Uraian sesuaikan dengan bobot skor maksimal soal.
          </p>
        </div>

        {/* Daftar Baris Butir Soal (Form Utama) */}
        <form
          id={formId}
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void itemsForm.handleSubmit()
          }}
          noValidate
        >
          <itemsForm.Subscribe selector={(state) => state.submissionAttempts > 0}>
            {(hasSubmitted) => (
              <itemsForm.Field name="items" mode="array">
                {(itemsField) => {
                  const items = itemsField.state.value
                  const itemsError = hasSubmitted
                    ? extractFieldError(itemsField.state.meta.errors)
                    : undefined

                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-base-content">
                          Daftar Butir ({items.length} Soal)
                        </span>
                        <Button
                          variant="outline"
                          size="xs"
                          icon={Plus}
                          disabled={isPending}
                          onClick={handleAddRow}
                        >
                          Tambah 1 Baris
                        </Button>
                      </div>

                      <FieldError message={itemsError} />

                      <div className="space-y-2">
                        {items.map((item, idx) => (
                          <div
                            key={item.key}
                            className="grid grid-cols-12 items-start gap-2 rounded-field border border-base-300 bg-base-100 p-2.5"
                          >
                            <div className="col-span-3 sm:col-span-2">
                              <itemsForm.Field name={`items[${idx}].questionNumber`}>
                                {(field) => (
                                  <Input
                                    type="number"
                                    field={field}
                                    label="Nomor soal"
                                    hideLabel
                                    size="xs"
                                    min={1}
                                    max={200}
                                    step={1}
                                    required
                                    placeholder="No."
                                    disabled={isPending}
                                    showErrorAlways={hasSubmitted}
                                  />
                                )}
                              </itemsForm.Field>
                            </div>

                            <div className="col-span-5 sm:col-span-6">
                              <itemsForm.Field name={`items[${idx}].label`}>
                                {(field) => (
                                  <Input
                                    field={field}
                                    label="Label atau indikator soal"
                                    hideLabel
                                    size="xs"
                                    maxLength={255}
                                    placeholder={`Label / indikator Soal No. ${item.questionNumber || idx + 1}`}
                                    disabled={isPending}
                                    showErrorAlways={hasSubmitted}
                                  />
                                )}
                              </itemsForm.Field>
                            </div>

                            <div className="col-span-3 sm:col-span-3">
                              <itemsForm.Field name={`items[${idx}].maxScore`}>
                                {(field) => (
                                  <Input
                                    type="number"
                                    field={field}
                                    label="Skor maksimal"
                                    hideLabel
                                    size="xs"
                                    min={0.1}
                                    max={1000}
                                    step="any"
                                    required
                                    placeholder="Maks"
                                    disabled={isPending}
                                    showErrorAlways={hasSubmitted}
                                  />
                                )}
                              </itemsForm.Field>
                            </div>

                            <div className="col-span-1 flex justify-end pt-0.5">
                              <Button
                                variant="ghost"
                                size="xs"
                                shape="square"
                                icon={Trash2}
                                disabled={isPending || items.length <= 1}
                                onClick={() => handleRemoveRow(idx)}
                                aria-label={`Hapus soal nomor ${item.questionNumber || idx + 1}`}
                                className="text-base-content/60 hover:text-error"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                }}
              </itemsForm.Field>
            )}
          </itemsForm.Subscribe>
        </form>
        </div>
      </div>
    </Modal>
  )
}
