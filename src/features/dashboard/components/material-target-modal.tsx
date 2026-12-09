import { AlertCircle, BookOpenCheck, FileCheck2, Save, Target } from 'lucide-react'
import { useId, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import { useUpdateMaterialTargetsMutation } from '@/features/dashboard/queries/dashboard-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  MAX_TARGET_MEETINGS_PER_SEMESTER,
  updateMaterialTargetsSchema,
} from '@/shared/schemas/dashboard'
import type { MaterialProgressItemDto } from '@/shared/types/dashboard'

export interface MaterialTargetModalProps {
  open: boolean
  assignments: MaterialProgressItemDto[]
  onClose: () => void
}

// Modal untuk Guru mengisi/mengubah target jumlah pertemuan per semester tiap kelas & mata pelajaran
export function MaterialTargetModal({ open, assignments, onClose }: MaterialTargetModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Atur Target Pertemuan per Semester"
      description="Target pertemuan otomatis mengambil dari Prosem yang sudah disetujui Kepala Sekolah. Target manual di bawah dipakai jika belum ada Prosem disetujui, sekaligus menjadi cadangan bila Prosem dikembalikan ke draft."
      size="lg"
    >
      {open ? (
        <MaterialTargetModalBody
          key={assignments
            .map(
              (a) =>
                `${a.subjectAssignmentId}:${a.manualTargetMeetings ?? ''}:${a.targetSource}:${a.targetMeetings ?? ''}`,
            )
            .join(',')}
          assignments={assignments}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  )
}

function MaterialTargetModalBody({
  assignments,
  onClose,
}: Omit<MaterialTargetModalProps, 'open'>) {
  const formId = useId()
  const toast = useToast()
  const updateMutation = useUpdateMaterialTargetsMutation()

  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const item of assignments) {
      initial[item.subjectAssignmentId] =
        item.manualTargetMeetings !== null ? String(item.manualTargetMeetings) : ''
    }
    return initial
  })

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setServerError(null)

    const nextErrors: Record<string, string> = {}
    const targets: Array<{ subjectAssignmentId: string; targetMeetings: number | null }> = []

    for (const item of assignments) {
      const raw = (values[item.subjectAssignmentId] ?? '').trim()
      if (!raw) {
        targets.push({
          subjectAssignmentId: item.subjectAssignmentId,
          targetMeetings: null,
        })
        continue
      }

      if (!/^\d+$/.test(raw)) {
        nextErrors[item.subjectAssignmentId] = 'Masukkan angka bulat positif.'
        continue
      }

      const num = Number(raw)
      if (!Number.isInteger(num) || num < 1 || num > MAX_TARGET_MEETINGS_PER_SEMESTER) {
        nextErrors[item.subjectAssignmentId] =
          `Target harus antara 1 sampai ${MAX_TARGET_MEETINGS_PER_SEMESTER} pertemuan.`
        continue
      }

      targets.push({
        subjectAssignmentId: item.subjectAssignmentId,
        targetMeetings: num,
      })
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return
    }

    const parsed = updateMaterialTargetsSchema.safeParse({ targets })
    if (!parsed.success) {
      setServerError(parsed.error.issues[0]?.message ?? 'Data target pertemuan tidak valid.')
      return
    }

    setFieldErrors({})

    try {
      const result = await updateMutation.mutateAsync(parsed.data)
      toast.success(result.message, 'Tersimpan')
      onClose()
    } catch (err) {
      const msg = getErrorMessage(err, 'Gagal menyimpan target pertemuan.')
      setServerError(msg)
      toast.error(msg, 'Gagal')
    }
  }

  return (
    <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate>
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <div className="max-h-[52vh] space-y-3 overflow-y-auto pr-1">
        {assignments.map((item) => {
          const inputId = `${formId}-${item.subjectAssignmentId}`
          const errorMsg = fieldErrors[item.subjectAssignmentId]
          const rawVal = values[item.subjectAssignmentId] ?? ''
          const numericVal = /^\d+$/.test(rawVal.trim()) ? Number(rawVal.trim()) : null
          const isUsingApprovedProsem = item.targetSource === 'prosem' && item.targetMeetings !== null
          const activeTargetForPreview = isUsingApprovedProsem ? item.targetMeetings : numericVal
          const previewPct =
            activeTargetForPreview && activeTargetForPreview > 0
              ? Math.min(100, Number(((item.journalCount / activeTargetForPreview) * 100).toFixed(1)))
              : null

          return (
            <div
              key={item.subjectAssignmentId}
              className="flex flex-col gap-3 rounded-field border border-base-300 bg-base-200/35 p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" size="xs">
                    Kelas {item.className}
                  </Badge>
                  <Badge variant="neutral" size="xs">
                    {item.subjectCode}
                  </Badge>
                  {isUsingApprovedProsem ? (
                    <Badge variant="success" size="xs" icon={FileCheck2}>
                      Aktif dari Prosem ({item.targetMeetings}x)
                    </Badge>
                  ) : null}
                </div>
                <p className="font-medium text-base-content">{item.subjectName}</p>
                <p className="inline-flex flex-wrap items-center gap-1.5 text-xs text-base-content/70 tabular-nums">
                  <BookOpenCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>
                    Sudah tercatat: <strong>{item.journalCount}</strong> jurnal pertemuan
                  </span>
                  {previewPct !== null ? (
                    <span className="text-base-content/60">· Perkiraan {previewPct}%</span>
                  ) : null}
                </p>
                {isUsingApprovedProsem ? (
                  <p className="text-xs text-base-content/65">
                    Target aktif diambil otomatis dari Prosem disetujui
                    {item.approvedProsemTitle ? ` (“${item.approvedProsemTitle}”)` : ''}. Isian di
                    samping disimpan sebagai target cadangan manual.
                  </p>
                ) : null}
              </div>

              <div className="w-full shrink-0 sm:w-48">
                <label
                  htmlFor={inputId}
                  className="mb-1 block text-xs font-medium text-base-content/80"
                >
                  {isUsingApprovedProsem ? 'Target Cadangan Manual' : 'Target Manual'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id={inputId}
                    type="number"
                    min={1}
                    max={MAX_TARGET_MEETINGS_PER_SEMESTER}
                    step={1}
                    inputMode="numeric"
                    placeholder="Contoh: 16"
                    value={rawVal}
                    onChange={(event) => {
                      const nextVal = event.target.value
                      setValues((prev) => ({
                        ...prev,
                        [item.subjectAssignmentId]: nextVal,
                      }))
                      if (fieldErrors[item.subjectAssignmentId]) {
                        setFieldErrors((prev) => {
                          const copy = { ...prev }
                          delete copy[item.subjectAssignmentId]
                          return copy
                        })
                      }
                    }}
                    className={`input input-sm min-h-10 w-full bg-base-100 tabular-nums text-base-content ${
                      errorMsg ? 'input-error border-error' : 'border-base-300'
                    }`}
                  />
                  <span className="text-xs text-base-content/65">kali</span>
                </div>
                {errorMsg ? (
                  <p role="alert" className="mt-1 text-xs font-medium text-error">
                    {errorMsg}
                  </p>
                ) : null}
              </div>
            </div>
          )
        })}
      </div>

      <p className="flex items-start gap-2 text-xs text-base-content/65">
        <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          Kosongkan isian bila suatu kelas belum memiliki target pertemuan. Penugasan tanpa target
          tidak dihitung dalam rata-rata progres.
        </span>
      </p>

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={updateMutation.isPending}>
          Batal
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={Save}
          loading={updateMutation.isPending}
          loadingLabel="Menyimpan..."
        >
          Simpan Target
        </Button>
      </div>
    </form>
  )
}
