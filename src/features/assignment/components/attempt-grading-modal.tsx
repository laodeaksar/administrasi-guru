import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Save,
  XCircle,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { Input } from '@/components/ui/input'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import { formatIndonesianDateTime } from '@/features/assignment/columns/assignments-columns'
import {
  useAttemptDetailQuery,
  useSaveAttemptGradesMutation,
} from '@/features/assignment/queries/assignment-queries'
import { getErrorMessage } from '@/lib/api-error'
import {
  STUDENT_ATTEMPT_STATUS,
  STUDENT_ATTEMPT_STATUS_LABELS,
} from '@/shared/constants/assignment'
import { QUESTION_TYPE_LABELS } from '@/shared/constants/question-bank'

export interface AttemptGradingModalProps {
  open: boolean
  assignmentId: string
  attemptId: string | null
  onClose: () => void
}

interface QuestionGradeDraft {
  scoreText: string
  teacherNotes: string
}

// Modal koreksi & tinjauan jawaban satu siswa:
// - Soal Pilihan Ganda: skor otomatis dihitung server, guru bisa menambahkan catatan opsional.
// - Soal Uraian: guru mengisi skor (0..skor maksimal) dan catatan pembinaan opsional.
export function AttemptGradingModal({
  open,
  assignmentId,
  attemptId,
  onClose,
}: AttemptGradingModalProps) {
  const toast = useToast()
  const detailQuery = useAttemptDetailQuery(assignmentId, open ? attemptId : null)
  const saveMutation = useSaveAttemptGradesMutation(assignmentId)

  const detail = detailQuery.data ?? null
  const [drafts, setDrafts] = useState<Record<string, QuestionGradeDraft>>({})
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!detail) {
      setDrafts({})
      setFieldErrors({})
      return
    }
    const next: Record<string, QuestionGradeDraft> = {}
    for (const q of detail.questions) {
      next[q.questionId] = {
        scoreText: q.score !== null ? String(q.score) : '',
        teacherNotes: q.teacherNotes ?? '',
      }
    }
    setDrafts(next)
    setFieldErrors({})
  }, [detail])

  // Pratinjau poin & nilai akhir secara langsung saat guru mengisi skor uraian
  const liveSummary = useMemo(() => {
    if (!detail) {
      return {
        earnedPoints: 0,
        totalMaxScore: 0,
        allScored: false,
        previewFinalScore: null as number | null,
      }
    }

    let earned = 0
    let allScored = detail.questions.length > 0

    for (const q of detail.questions) {
      if (q.questionType === 'pilihan_ganda') {
        earned += q.score ?? 0
      } else {
        const raw = drafts[q.questionId]?.scoreText.trim() ?? ''
        const parsed = raw === '' ? Number.NaN : Number(raw)
        if (!Number.isFinite(parsed)) {
          allScored = false
        } else {
          earned += Math.max(0, Math.min(q.maxScore, parsed))
        }
      }
    }

    const earnedRounded = Math.round(earned * 100) / 100
    let previewFinalScore: number | null = null
    if (
      allScored &&
      detail.gradingRule.configured &&
      detail.gradingRule.minScore !== null &&
      detail.gradingRule.maxScore !== null &&
      detail.totalMaxScore > 0
    ) {
      const ratio = Math.max(0, Math.min(1, earnedRounded / detail.totalMaxScore))
      const rawScore =
        detail.gradingRule.minScore +
        ratio * (detail.gradingRule.maxScore - detail.gradingRule.minScore)
      previewFinalScore = Math.round(rawScore * 100) / 100
    }

    return {
      earnedPoints: earnedRounded,
      totalMaxScore: detail.totalMaxScore,
      allScored,
      previewFinalScore,
    }
  }, [detail, drafts])

  const handleScoreChange = (questionId: string, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [questionId]: {
        scoreText: value,
        teacherNotes: prev[questionId]?.teacherNotes ?? '',
      },
    }))
    setFieldErrors((prev) => {
      if (!prev[questionId]) return prev
      const next = { ...prev }
      delete next[questionId]
      return next
    })
  }

  const handleNotesChange = (questionId: string, value: string) => {
    setDrafts((prev) => ({
      ...prev,
      [questionId]: {
        scoreText: prev[questionId]?.scoreText ?? '',
        teacherNotes: value,
      },
    }))
  }

  const handleSave = async () => {
    if (!detail || !attemptId || !detail.canManage) return

    const nextErrors: Record<string, string> = {}
    const itemsToSave: Array<{ questionId: string; score: number; teacherNotes: string }> = []

    for (const q of detail.questions) {
      const entry = drafts[q.questionId] ?? { scoreText: '', teacherNotes: '' }

      if (q.questionType === 'pilihan_ganda') {
        itemsToSave.push({
          questionId: q.questionId,
          score: q.score ?? 0,
          teacherNotes: entry.teacherNotes.trim(),
        })
        continue
      }

      const trimmed = entry.scoreText.trim()
      if (trimmed === '') {
        nextErrors[q.questionId] = 'Skor soal uraian wajib diisi terlebih dahulu.'
        continue
      }
      const parsed = Number(trimmed)
      if (!Number.isFinite(parsed)) {
        nextErrors[q.questionId] = 'Skor harus berupa angka yang valid.'
        continue
      }
      if (parsed < 0 || parsed > q.maxScore) {
        nextErrors[q.questionId] = `Skor harus berada antara 0 sampai ${q.maxScore}.`
        continue
      }

      itemsToSave.push({
        questionId: q.questionId,
        score: Number(parsed.toFixed(2)),
        teacherNotes: entry.teacherNotes.trim(),
      })
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      toast.error('Periksa kembali skor soal uraian yang masih kosong atau melebihi batas.')
      return
    }

    try {
      await saveMutation.mutateAsync({
        attemptId,
        payload: { items: itemsToSave },
      })
      toast.success(`Penilaian untuk ${detail.studentName} berhasil disimpan.`)
      onClose()
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal menyimpan penilaian siswa.'))
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={detail ? `Penilaian: ${detail.studentName}` : 'Detail Jawaban Siswa'}
      description={
        detail
          ? `NISN ${detail.nisn} • ${detail.className} — ${detail.subjectName}`
          : 'Memuat jawaban siswa...'
      }
      footer={
        detail?.canManage ? (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saveMutation.isPending}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={Save}
              loading={saveMutation.isPending}
              disabled={!detail.gradingRule.configured}
              onClick={() => void handleSave()}
            >
              Simpan
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={saveMutation.isPending}
          >
            Tutup
          </Button>
        )
      }
    >
      {detailQuery.isLoading ? (
        <LoadingState variant="form" rows={5} />
      ) : detailQuery.isError || !detail ? (
        <EmptyState
          icon={AlertTriangle}
          title="Gagal memuat jawaban siswa"
          description="Data jawaban tidak dapat ditampilkan. Tutup jendela ini lalu coba lagi."
          compact
        />
      ) : (
        <div className="space-y-4">
          {/* Ringkasan poin & estimasi nilai akhir langsung */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-box border border-base-300 bg-base-200/40 px-3.5 py-2.5 text-xs text-base-content/80 tabular-nums">
            <span>
              Total Poin:{' '}
              <strong className="text-base-content">{liveSummary.earnedPoints}</strong> /{' '}
              {liveSummary.totalMaxScore}
            </span>
            {liveSummary.previewFinalScore !== null ? (
              <span>
                Estimasi Nilai Akhir:{' '}
                <strong className="text-sm font-bold text-primary">
                  {liveSummary.previewFinalScore}
                </strong>
              </span>
            ) : null}
          </div>

          {/* Ringkasan pengerjaan siswa */}
          <div className="grid grid-cols-1 gap-3 rounded-box border border-base-300 bg-base-200/40 p-3.5 sm:grid-cols-3">
            <div className="space-y-1 text-xs">
              <div className="text-base-content/60">Status Pengerjaan</div>
              <Badge
                variant={
                  detail.status === STUDENT_ATTEMPT_STATUS.GRADED ? 'success' : 'info'
                }
                size="sm"
              >
                {STUDENT_ATTEMPT_STATUS_LABELS[detail.status]}
              </Badge>
            </div>
            <div className="space-y-1 text-xs">
              <div className="text-base-content/60">Waktu Dikumpulkan</div>
              <div className="font-medium text-base-content tabular-nums">
                {formatIndonesianDateTime(detail.submittedAt)}
              </div>
            </div>
            <div className="space-y-1 text-xs">
              <div className="text-base-content/60">
                Nilai Tugas (Rentang {detail.gradingRule.minScore ?? 0}–
                {detail.gradingRule.maxScore ?? 100})
              </div>
              <div className="text-base font-bold text-primary tabular-nums">
                {liveSummary.previewFinalScore !== null
                  ? liveSummary.previewFinalScore
                  : detail.totalScore !== null
                    ? detail.totalScore
                    : 'Belum lengkap'}
              </div>
            </div>
          </div>

          {!detail.canManage ? (
            <div className="flex items-center gap-2 rounded-box border border-info/30 bg-info/10 px-3 py-2 text-xs text-base-content">
              <ClipboardCheck className="h-4 w-4 shrink-0 text-info" />
              <span>
                Mode baca saja: Anda dapat meninjau jawaban dan skor tanpa mengubah penilaian.
              </span>
            </div>
          ) : null}

          {/* Daftar soal & jawaban siswa */}
          <div className="space-y-3">
            {detail.questions.map((q) => {
              const entry = drafts[q.questionId] ?? { scoreText: '', teacherNotes: '' }
              const errorMsg = fieldErrors[q.questionId]
              const notesFieldId = `essay-notes-${q.questionId}`

              return (
                <div
                  key={q.questionId}
                  className="space-y-3 rounded-box border border-base-300 bg-base-100 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="neutral" size="xs" className="tabular-nums">
                        Soal #{q.orderNumber}
                      </Badge>
                      <Badge variant="primary" size="xs">
                        {QUESTION_TYPE_LABELS[q.questionType]}
                      </Badge>
                      {q.questionType === 'pilihan_ganda' ? (
                        <Badge
                          variant={q.isCorrect ? 'success' : 'error'}
                          size="xs"
                          className="gap-1"
                        >
                          {q.isCorrect ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Benar (Otomatis)</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="h-3 w-3" />
                              <span>Salah (Otomatis)</span>
                            </>
                          )}
                        </Badge>
                      ) : null}
                    </div>
                    <span className="text-xs font-semibold text-base-content tabular-nums">
                      Skor:{' '}
                      {q.questionType === 'pilihan_ganda'
                        ? (q.score ?? 0)
                        : entry.scoreText.trim() !== ''
                          ? entry.scoreText
                          : '—'}{' '}
                      / {q.maxScore}
                    </span>
                  </div>

                  <p className="whitespace-pre-line text-sm text-base-content">{q.questionText}</p>

                  {q.questionType === 'pilihan_ganda' && q.options ? (
                    <div className="space-y-1.5">
                      {q.options.map((opt) => {
                        const isKey = opt.label.toUpperCase() === q.answerKey.trim().toUpperCase()
                        const isSelected = q.selectedOption === opt.label
                        const optionClass = isKey
                          ? 'border-success/60 bg-success/10 text-base-content'
                          : isSelected && !isKey
                            ? 'border-error/60 bg-error/10 text-base-content'
                            : 'border-base-300/80 bg-base-200/25 text-base-content/80'

                        return (
                          <div
                            key={opt.label}
                            className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${optionClass}`}
                          >
                            <span className="font-semibold">{opt.label}.</span>
                            <span className="flex-1">{opt.text}</span>
                            {isSelected ? (
                              <Badge variant={isKey ? 'success' : 'error'} size="xs">
                                Jawaban Siswa
                              </Badge>
                            ) : null}
                            {isKey && !isSelected ? (
                              <Badge variant="success" size="xs">
                                Kunci
                              </Badge>
                            ) : null}
                          </div>
                        )
                      })}
                      {!q.selectedOption ? (
                        <p className="text-xs text-error">
                          Siswa tidak menjawab soal ini (skor 0).
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {/* Jawaban uraian siswa */}
                      <div className="space-y-1 rounded-lg border border-base-300 bg-base-200/35 p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-base-content/60">
                          Jawaban Siswa
                        </div>
                        {q.answerText && q.answerText.trim().length > 0 ? (
                          <p className="whitespace-pre-line text-sm text-base-content">
                            {q.answerText}
                          </p>
                        ) : (
                          <p className="text-xs italic text-base-content/55">
                            Siswa tidak mengisi jawaban untuk soal ini.
                          </p>
                        )}
                      </div>

                      {/* Pedoman jawaban & penskoran guru */}
                      <div className="space-y-1.5 rounded-lg border border-base-300/80 bg-base-100 p-2.5 text-xs">
                        <div>
                          <span className="font-semibold text-base-content">Pedoman Jawaban: </span>
                          <span className="whitespace-pre-line text-base-content/80">
                            {q.answerKey}
                          </span>
                        </div>
                        {q.scoringRubric ? (
                          <div>
                            <span className="font-semibold text-base-content">
                              Pedoman Penskoran:{' '}
                            </span>
                            <span className="whitespace-pre-line text-base-content/80">
                              {q.scoringRubric}
                            </span>
                          </div>
                        ) : null}
                      </div>

                      {/* Form nilai manual uraian */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Input
                          label={`Skor (0 – ${q.maxScore})`}
                          type="number"
                          min={0}
                          max={q.maxScore}
                          step={0.5}
                          size="sm"
                          value={entry.scoreText}
                          error={errorMsg}
                          disabled={!detail.canManage || saveMutation.isPending}
                          placeholder={`0 – ${q.maxScore}`}
                          onChange={(val) => handleScoreChange(q.questionId, val)}
                        />
                        <div className="sm:col-span-2">
                          <label
                            htmlFor={notesFieldId}
                            className="mb-1 block text-xs font-medium text-base-content/80"
                          >
                            Catatan Guru (Opsional)
                          </label>
                          <textarea
                            id={notesFieldId}
                            rows={2}
                            maxLength={1000}
                            value={entry.teacherNotes}
                            disabled={!detail.canManage || saveMutation.isPending}
                            placeholder="Berikan masukan singkat untuk jawaban siswa..."
                            onChange={(e) => handleNotesChange(q.questionId, e.target.value)}
                            className="textarea w-full bg-base-100 text-sm leading-relaxed text-base-content"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Catatan opsional untuk soal PG bila guru ingin memberi masukan atau sudah ada catatan */}
                  {q.questionType === 'pilihan_ganda' &&
                  (detail.canManage || Boolean(q.teacherNotes)) ? (
                    <Input
                      label="Catatan Guru (Opsional)"
                      size="sm"
                      value={entry.teacherNotes}
                      disabled={!detail.canManage || saveMutation.isPending}
                      placeholder="Tambahkan penjelasan singkat bila perlu..."
                      onChange={(val) => handleNotesChange(q.questionId, val)}
                    />
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </Modal>
  )
}
