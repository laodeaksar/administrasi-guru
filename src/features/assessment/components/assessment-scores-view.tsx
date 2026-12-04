import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Calendar, Info, RefreshCw, Save, Users } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { SubmitButton } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useAssessmentDetailQuery,
  useSaveAssessmentScoresMutation,
} from '@/features/assessment/queries/assessment-queries'
import { getErrorMessage } from '@/lib/api-error'
import { ASSESSMENT_TYPE_LABELS, STUDENT_GENDER_LABELS } from '@/shared/constants/academic'
import type { AssessmentDetailResponse } from '@/shared/types/assessment'
import { sanitizeRedirectPath } from '@/shared/types/auth'
import {
  formatAssessmentDate,
  formatRemedialRuleLabel,
  formatScoreValue,
  previewRemedialFinalScore,
} from '../utils/assessment-format'

export interface AssessmentScoresViewProps {
  assessmentId: string
  returnTo?: string
}

interface EditableScoreRow {
  studentId: string
  nisn: string
  studentName: string
  gender: 'L' | 'P'
  initialScore: string
  remedialScore: string
  notes: string
}

// Halaman Input / Detail Nilai Siswa per Asesmen (/nilai/$assessmentId)
// Guru pemilik penugasan dapat mengisi/mengubah nilai; Admin & Kepala Sekolah hanya membaca
export function AssessmentScoresView({ assessmentId, returnTo }: AssessmentScoresViewProps) {
  const navigate = useNavigate()
  const backTarget = sanitizeRedirectPath(returnTo, '/nilai')
  const detailQuery = useAssessmentDetailQuery(assessmentId)

  const handleBack = () => {
    void navigate({ href: backTarget })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          detailQuery.data
            ? detailQuery.data.canEdit
              ? `Input Nilai · ${detailQuery.data.assessment.title}`
              : `Detail Nilai · ${detailQuery.data.assessment.title}`
            : 'Nilai Asesmen'
        }
        description={
          detailQuery.data
            ? `${detailQuery.data.assessment.className} · ${detailQuery.data.assessment.subjectName} · ${detailQuery.data.assessment.categoryName} (${ASSESSMENT_TYPE_LABELS[detailQuery.data.assessment.categoryType]} ${detailQuery.data.assessment.categoryWeight}%)`
            : 'Memuat informasi asesmen dan daftar nilai siswa...'
        }
        onBack={handleBack}
        actions={
          detailQuery.data ? (
            <Badge variant="primary" size="md" icon={Calendar}>
              {formatAssessmentDate(detailQuery.data.assessment.date)}
            </Badge>
          ) : undefined
        }
      />

      {detailQuery.isLoading ? (
        <LoadingState variant="table" rows={6} columns={5} label="Memuat daftar nilai siswa..." />
      ) : detailQuery.isError || !detailQuery.data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat detail asesmen"
          description={getErrorMessage(detailQuery.error, 'Data asesmen tidak dapat diambil.')}
          action={
            <button
              type="button"
              onClick={() => void detailQuery.refetch()}
              className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Lagi</span>
            </button>
          }
        />
      ) : (
        <AssessmentScoresContent
          key={`${detailQuery.data.assessment.id}-${detailQuery.data.scores.map((s) => `${s.studentId}:${s.finalScore}`).join('|')}`}
          detail={detailQuery.data}
          backTarget={backTarget}
        />
      )}
    </div>
  )
}

function AssessmentScoresContent({
  detail,
  backTarget,
}: {
  detail: AssessmentDetailResponse
  backTarget: string
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const saveMutation = useSaveAssessmentScoresMutation(detail.assessment.id)

  const { gradingRule, assessment, canEdit } = detail
  const minScore = gradingRule.minScore ?? 0
  const maxScore = gradingRule.maxScore ?? 100
  const threshold = assessment.passingThreshold ?? gradingRule.passingGrade

  const [rows, setRows] = useState<EditableScoreRow[]>(() =>
    detail.scores.map((item) => ({
      studentId: item.studentId,
      nisn: item.nisn,
      studentName: item.studentName,
      gender: item.gender,
      initialScore: item.initialScore !== null ? String(item.initialScore) : '',
      remedialScore: item.remedialScore !== null ? String(item.remedialScore) : '',
      notes: item.notes ?? '',
    })),
  )

  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)

  const updateRow = (
    studentId: string,
    patch: Partial<Pick<EditableScoreRow, 'initialScore' | 'remedialScore' | 'notes'>>,
  ) => {
    setServerError(null)
    setRowErrors((prev) => {
      if (!prev[studentId]) return prev
      const next = { ...prev }
      delete next[studentId]
      return next
    })
    setRows((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, ...patch } : row)),
    )
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canEdit) return

    setServerError(null)
    const nextErrors: Record<string, string> = {}
    const payloadScores: Array<{
      studentId: string
      initialScore: number
      remedialScore: number | null
      notes: string | null
    }> = []

    for (const row of rows) {
      const initialStr = row.initialScore.trim()
      if (initialStr === '') {
        nextErrors[row.studentId] = 'Nilai awal wajib diisi (tidak boleh kosong).'
        continue
      }

      const initialNum = Number(initialStr)
      if (!Number.isFinite(initialNum) || initialNum < minScore || initialNum > maxScore) {
        nextErrors[row.studentId] = `Nilai awal harus di antara ${minScore} dan ${maxScore}.`
        continue
      }

      let remedialNum: number | null = null
      const remedialStr = row.remedialScore.trim()
      if (remedialStr !== '') {
        const parsedRem = Number(remedialStr)
        if (!Number.isFinite(parsedRem) || parsedRem < minScore || parsedRem > maxScore) {
          nextErrors[row.studentId] = `Nilai remedial harus di antara ${minScore} dan ${maxScore}.`
          continue
        }
        remedialNum = parsedRem
      }

      payloadScores.push({
        studentId: row.studentId,
        initialScore: initialNum,
        remedialScore: remedialNum,
        notes: row.notes.trim() || null,
      })
    }

    if (Object.keys(nextErrors).length > 0) {
      setRowErrors(nextErrors)
      const firstError = Object.values(nextErrors)[0]
      setServerError(
        `Masih ada ${Object.keys(nextErrors).length} siswa dengan nilai kosong atau di luar rentang ${minScore}–${maxScore}. ${firstError}`,
      )
      toast.error('Periksa kembali nilai siswa yang ditandai merah.', 'Validasi Nilai Gagal')
      return
    }

    try {
      const result = await saveMutation.mutateAsync({ scores: payloadScores })
      toast.success(result.message, 'Tersimpan')
      await navigate({ href: backTarget, replace: true })
    } catch (err) {
      const message = getErrorMessage(err, 'Gagal menyimpan nilai siswa.')
      setServerError(message)
      toast.error(message, 'Gagal Menyimpan')
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
      {/* Info aturan penilaian & batas ketercapaian */}
      <div className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-2.5 text-sm">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium text-base-content">
              Guru Pengampu: {assessment.teacherName}
            </p>
            <p className="mt-0.5 text-xs text-base-content/70">
              {formatRemedialRuleLabel(gradingRule)}. Nilai akhir dihitung otomatis di server saat
              disimpan.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Badge variant="neutral" size="sm" className="tabular-nums">
            Rentang: {minScore}–{maxScore}
          </Badge>
          {threshold !== null ? (
            <Badge variant="info" size="sm" className="tabular-nums">
              Batas Ketercapaian: {threshold}
            </Badge>
          ) : null}
          {!canEdit ? (
            <Badge variant="warning" size="sm">
              Mode Baca Saja
            </Badge>
          ) : null}
        </div>
      </div>

      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {/* Daftar input / tampilan nilai seluruh siswa di kelas */}
      <section className="overflow-hidden rounded-box border border-base-300 bg-base-100">
        <div className="flex items-center justify-between gap-2 border-b border-base-300 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-base-content">
            <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Daftar Nilai Siswa ({rows.length} siswa)</span>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Users}
              title="Belum ada siswa aktif di kelas ini"
              description="Admin sekolah belum menempatkan siswa ke kelas ini pada tahun ajaran aktif."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table w-full">
              <thead className="border-b border-base-300 bg-base-200/70 text-xs font-semibold text-base-content/75">
                <tr>
                  <th className="w-10">No</th>
                  <th>Siswa</th>
                  <th className="w-32 text-right">
                    Nilai Awal {canEdit ? <span className="text-error">*</span> : null}
                  </th>
                  <th className="w-32 text-right">Remedial</th>
                  <th className="w-36 text-right">Nilai Akhir</th>
                  <th className="min-w-[180px]">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-base-300 text-sm">
                {rows.map((row, index) => {
                  const errMsg = rowErrors[row.studentId]
                  const initialNum =
                    row.initialScore.trim() !== '' && Number.isFinite(Number(row.initialScore))
                      ? Number(row.initialScore)
                      : null
                  const remedialNum =
                    row.remedialScore.trim() !== '' && Number.isFinite(Number(row.remedialScore))
                      ? Number(row.remedialScore)
                      : null
                  const previewFinal = previewRemedialFinalScore({
                    initialScore: initialNum,
                    remedialScore: remedialNum,
                    gradingRule,
                  })
                  const isPassed =
                    previewFinal !== null && threshold !== null ? previewFinal >= threshold : null

                  return (
                    <tr
                      key={row.studentId}
                      className={`border-base-300 ${errMsg ? 'bg-error/5' : ''}`}
                    >
                      <td className="align-top pt-4 text-xs text-base-content/60 tabular-nums">
                        {index + 1}
                      </td>
                      <td className="align-top py-3">
                        <p className="font-medium text-base-content">{row.studentName}</p>
                        <p className="text-xs text-base-content/60 tabular-nums">
                          NISN {row.nisn} · {STUDENT_GENDER_LABELS[row.gender]}
                        </p>
                        {errMsg ? (
                          <p className="mt-1 text-xs font-medium text-error">{errMsg}</p>
                        ) : null}
                      </td>
                      <td className="align-top py-3 text-right tabular-nums">
                        {canEdit ? (
                          <input
                            type="number"
                            inputMode="decimal"
                            min={minScore}
                            max={maxScore}
                            step="any"
                            value={row.initialScore}
                            onChange={(event) =>
                              updateRow(row.studentId, { initialScore: event.target.value })
                            }
                            placeholder={`${minScore}–${maxScore}`}
                            aria-label={`Nilai awal ${row.studentName}`}
                            className={`input input-sm min-h-10 w-28 bg-base-100 text-right tabular-nums text-base-content ${
                              errMsg ? 'input-error' : 'border-base-300 focus:border-primary'
                            }`}
                          />
                        ) : (
                          <span>{formatScoreValue(initialNum)}</span>
                        )}
                      </td>
                      <td className="align-top py-3 text-right tabular-nums">
                        {canEdit ? (
                          <input
                            type="number"
                            inputMode="decimal"
                            min={minScore}
                            max={maxScore}
                            step="any"
                            value={row.remedialScore}
                            onChange={(event) =>
                              updateRow(row.studentId, { remedialScore: event.target.value })
                            }
                            placeholder="Opsional"
                            aria-label={`Nilai remedial ${row.studentName}`}
                            className="input input-sm min-h-10 w-28 border-base-300 bg-base-100 text-right tabular-nums text-base-content focus:border-primary"
                          />
                        ) : (
                          <span className="text-base-content/75">
                            {formatScoreValue(remedialNum)}
                          </span>
                        )}
                      </td>
                      <td className="align-top py-3 text-right tabular-nums">
                        {previewFinal === null ? (
                          <span className="text-xs text-base-content/45">—</span>
                        ) : (
                          <div className="flex flex-col items-end gap-0.5">
                            <Badge variant={isPassed === false ? 'error' : 'success'} size="sm">
                              {formatScoreValue(previewFinal)}
                            </Badge>
                            {isPassed !== null ? (
                              <span
                                className={`text-[11px] font-medium ${
                                  isPassed ? 'text-success' : 'text-error'
                                }`}
                              >
                                {isPassed ? 'Tuntas' : 'Belum Tuntas'}
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="align-top py-3">
                        {canEdit ? (
                          <input
                            type="text"
                            value={row.notes}
                            onChange={(event) =>
                              updateRow(row.studentId, { notes: event.target.value })
                            }
                            maxLength={500}
                            placeholder="Catatan singkat (opsional)"
                            aria-label={`Catatan ${row.studentName}`}
                            className="input input-sm min-h-10 w-full border-base-300 bg-base-100 text-base-content focus:border-primary"
                          />
                        ) : (
                          <span className="text-xs text-base-content/75">
                            {row.notes || <span className="text-base-content/40">—</span>}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Tombol aksi */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => void navigate({ href: backTarget })}
          disabled={saveMutation.isPending}
          className="btn btn-outline min-h-11 border-base-300 text-base-content sm:min-h-10"
        >
          {canEdit ? 'Batal' : 'Kembali'}
        </button>

        {canEdit && rows.length > 0 ? (
          <SubmitButton
            isSubmitting={saveMutation.isPending}
            loadingLabel="Menyimpan nilai siswa..."
            icon={Save}
          >
            Simpan Nilai Siswa
          </SubmitButton>
        ) : null}
      </div>
    </form>
  )
}
