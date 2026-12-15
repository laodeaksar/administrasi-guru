import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock,
  Info,
  Lock,
  MessageSquareText,
  Play,
  Save,
  Send,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { formatIndonesianDateTime } from '@/features/assignment/columns/assignments-columns'
import { getAttemptStatusBadgeVariant } from '@/features/assignment/components/student-assignments-view'
import {
  useSaveStudentAssignmentDraftMutation,
  useStartStudentAssignmentMutation,
  useStudentAssignmentWorkspaceQuery,
  useSubmitStudentAssignmentMutation,
} from '@/features/assignment/queries/student-assignment-queries'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  STUDENT_ATTEMPT_STATUS,
  STUDENT_ATTEMPT_STATUS_LABELS,
} from '@/shared/constants/assignment'
import {
  type MultipleChoiceOptionLabel,
  QUESTION_TYPE_LABELS,
} from '@/shared/constants/question-bank'
import type { StudentAssignmentAnswerInput } from '@/shared/schemas/assignment'
import type {
  StudentAssignmentQuestionDto,
  StudentAssignmentWorkspaceDto,
} from '@/shared/types/assignment'

interface LocalAnswerValue {
  selectedOption: MultipleChoiceOptionLabel | null
  answerText: string | null
}

type AnswersMap = Record<string, LocalAnswerValue>

const AUTO_SAVE_DELAY_MS = 2500

function buildInitialAnswersMap(questions: ReadonlyArray<StudentAssignmentQuestionDto>): AnswersMap {
  const map: AnswersMap = {}
  for (const q of questions) {
    map[q.id] = {
      selectedOption: q.selectedOption,
      answerText: q.answerText,
    }
  }
  return map
}

function isLocalAnswerFilled(
  question: StudentAssignmentQuestionDto,
  answer: LocalAnswerValue | undefined,
): boolean {
  if (!answer) return false
  if (question.questionType === 'pilihan_ganda') {
    return Boolean(answer.selectedOption)
  }
  return Boolean(answer.answerText && answer.answerText.trim().length > 0)
}

function serializeAnswersMap(
  questions: ReadonlyArray<StudentAssignmentQuestionDto>,
  answersMap: AnswersMap,
): StudentAssignmentAnswerInput[] {
  return questions.map((q) => {
    const val = answersMap[q.id]
    if (q.questionType === 'pilihan_ganda') {
      return {
        questionId: q.id,
        selectedOption: val?.selectedOption ?? null,
        answerText: null,
      }
    }
    return {
      questionId: q.id,
      selectedOption: null,
      answerText: val?.answerText ?? null,
    }
  })
}

function formatTimeOnly(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatRemainingDuration(remainingMs: number): string {
  if (remainingMs <= 0) return 'Tenggat telah berakhir'
  const totalMinutes = Math.floor(remainingMs / 60_000)
  const days = Math.floor(totalMinutes / (60 * 24))
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
  const minutes = totalMinutes % 60

  if (days > 0) {
    return `Sisa ${days} hari ${hours} jam`
  }
  if (hours > 0) {
    return `Sisa ${hours} jam ${minutes} menit`
  }
  if (minutes > 0) {
    return `Sisa ${minutes} menit`
  }
  const seconds = Math.max(1, Math.ceil(remainingMs / 1000))
  return `Sisa ${seconds} detik`
}

export interface StudentAssignmentWorkViewProps {
  assignmentId: string
  returnTo?: string
}

// Halaman pengerjaan tugas siswa (/tugas-saya/$tugasId) — satu soal per layar, simpan draft otomatis & manual
export function StudentAssignmentWorkView({
  assignmentId,
  returnTo,
}: StudentAssignmentWorkViewProps) {
  const { goBack } = useBackNavigation({
    explicitReturnTo: returnTo,
    fallbackTo: '/tugas-saya',
  })

  const workspaceQuery = useStudentAssignmentWorkspaceQuery(assignmentId)
  const workspace = workspaceQuery.data ?? null

  if (workspaceQuery.isLoading) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Mengerjakan Tugas"
          description="Memuat lembar pengerjaan tugas..."
          onBack={() => void goBack()}
          backLabel="Kembali ke Tugas Saya"
        />
        <LoadingState variant="form" rows={5} />
      </div>
    )
  }

  if (workspaceQuery.isError || !workspace) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Tugas Tidak Dapat Dibuka"
          onBack={() => void goBack()}
          backLabel="Kembali ke Tugas Saya"
        />
        <Card>
          <EmptyState
            icon={AlertCircle}
            title="Tugas tidak ditemukan atau tidak dapat diakses"
            description={getErrorMessage(
              workspaceQuery.error,
              'Tugas ini mungkin belum diterbitkan atau bukan untuk kelas Anda.',
            )}
            action={
              <Button type="button" variant="outline" onClick={() => void goBack()}>
                Kembali ke Tugas Saya
              </Button>
            }
          />
        </Card>
      </div>
    )
  }

  return (
    <StudentAssignmentWorkContent
      key={`${workspace.id}:${workspace.attemptStatus}`}
      workspace={workspace}
      onBack={() => void goBack()}
      onRefresh={() => void workspaceQuery.refetch()}
    />
  )
}

interface StudentAssignmentWorkContentProps {
  workspace: StudentAssignmentWorkspaceDto
  onBack: () => void
  onRefresh: () => void
}

function StudentAssignmentWorkContent({
  workspace,
  onBack,
  onRefresh,
}: StudentAssignmentWorkContentProps) {
  const confirm = useConfirm()
  const toast = useToast()

  const startMutation = useStartStudentAssignmentMutation()
  const saveDraftMutation = useSaveStudentAssignmentDraftMutation()
  const submitMutation = useSubmitStudentAssignmentMutation()

  const [answersMap, setAnswersMap] = useState<AnswersMap>(() =>
    buildInitialAnswersMap(workspace.questions),
  )
  const [activeIndex, setActiveIndex] = useState(0)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(workspace.lastSavedAt)
  const [showInstructions, setShowInstructions] = useState(false)
  const [draftErrorMessage, setDraftErrorMessage] = useState<string | null>(null)

  // Hitung selisih jam perangkat dengan jam server (server tetap menjadi penentu mutlak)
  const [serverClockOffsetMs] = useState(() => Date.parse(workspace.serverNow) - Date.now())
  const [tickNow, setTickNow] = useState(() => Date.now())

  const isSubmittingRef = useRef(false)
  const answersMapRef = useRef(answersMap)
  answersMapRef.current = answersMap

  const isSubmittedOrGraded =
    workspace.attemptStatus === STUDENT_ATTEMPT_STATUS.SUBMITTED ||
    workspace.attemptStatus === STUDENT_ATTEMPT_STATUS.GRADED
  const isNotStarted = workspace.attemptStatus === STUDENT_ATTEMPT_STATUS.NOT_STARTED
  const isNotOpenYet = workspace.availability === 'belum_dibuka'

  const dueTimestamp = workspace.dueAt ? Date.parse(workspace.dueAt) : null
  const estimatedServerNowMs = tickNow + serverClockOffsetMs
  const remainingMs = dueTimestamp !== null ? dueTimestamp - estimatedServerNowMs : null
  const isLocallyPastDue = remainingMs !== null && remainingMs <= 0
  const isPastDue = workspace.availability === 'lewat_tenggat' || isLocallyPastDue
  const canEdit = workspace.canEdit && !isLocallyPastDue && !isNotStarted

  // Perbarui tampilan sisa waktu secara berkala saat pengerjaan aktif
  useEffect(() => {
    if (!workspace.canEdit || dueTimestamp === null) return
    const intervalMs = remainingMs !== null && remainingMs < 5 * 60_000 ? 1000 : 15_000
    const timer = setInterval(() => {
      setTickNow(Date.now())
    }, intervalMs)
    return () => clearInterval(timer)
  }, [workspace.canEdit, dueTimestamp, remainingMs])

  const answeredCount = useMemo(
    () => workspace.questions.filter((q) => isLocalAnswerFilled(q, answersMap[q.id])).length,
    [workspace.questions, answersMap],
  )
  const totalQuestions = workspace.questions.length
  const unansweredCount = Math.max(0, totalQuestions - answeredCount)

  const performSaveDraft = useCallback(
    async (manual: boolean) => {
      if (!canEdit || isSubmittingRef.current || saveDraftMutation.isPending) return
      setDraftErrorMessage(null)

      try {
        const result = await saveDraftMutation.mutateAsync({
          id: workspace.id,
          payload: {
            answers: serializeAnswersMap(workspace.questions, answersMapRef.current),
          },
        })
        setHasUnsavedChanges(false)
        setLastSavedAt(result.lastSavedAt)
        if (manual) {
          toast.success('Draft jawaban berhasil disimpan.')
        }
      } catch (error) {
        const message = getErrorMessage(error, 'Gagal menyimpan draft jawaban.')
        setDraftErrorMessage(message)
        if (manual) {
          toast.error(message)
        }
      }
    },
    [canEdit, saveDraftMutation, workspace.id, workspace.questions, toast],
  )

  // Simpan draft otomatis beberapa detik setelah siswa mengubah jawaban
  useEffect(() => {
    if (!canEdit || !hasUnsavedChanges) return
    const timer = setTimeout(() => {
      void performSaveDraft(false)
    }, AUTO_SAVE_DELAY_MS)
    return () => clearTimeout(timer)
  }, [canEdit, hasUnsavedChanges, answersMap, performSaveDraft])

  const handleStart = async () => {
    try {
      await startMutation.mutateAsync(workspace.id)
      toast.success('Pengerjaan dimulai. Jawaban Anda akan tersimpan otomatis sebagai draft.')
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal memulai pengerjaan tugas.'))
      onRefresh()
    }
  }

  const handleSelectOption = (questionId: string, option: MultipleChoiceOptionLabel | null) => {
    if (!canEdit) return
    setAnswersMap((prev) => ({
      ...prev,
      [questionId]: {
        selectedOption: option,
        answerText: null,
      },
    }))
    setHasUnsavedChanges(true)
  }

  const handleEssayChange = (questionId: string, text: string) => {
    if (!canEdit) return
    setAnswersMap((prev) => ({
      ...prev,
      [questionId]: {
        selectedOption: null,
        answerText: text,
      },
    }))
    setHasUnsavedChanges(true)
  }

  const handleJumpToQuestion = (nextIndex: number) => {
    if (nextIndex < 0 || nextIndex >= totalQuestions) return
    if (canEdit && hasUnsavedChanges) {
      void performSaveDraft(false)
    }
    setActiveIndex(nextIndex)
  }

  const handleSubmitAssignment = async () => {
    if (!canEdit || isSubmittingRef.current || submitMutation.isPending) return

    const confirmed = await confirm({
      variant: unansweredCount > 0 ? 'warning' : 'info',
      title: 'Kumpulkan Tugas Sekarang?',
      description:
        unansweredCount > 0
          ? `Masih ada ${unansweredCount} dari ${totalQuestions} soal yang belum dijawab. Setelah dikumpulkan, jawaban terkunci dan tidak dapat diubah lagi. Yakin ingin mengumpulkan?`
          : `Semua ${totalQuestions} soal sudah dijawab. Setelah dikumpulkan, jawaban terkunci dan tidak dapat diubah lagi.`,
      confirmLabel: 'Ya, Kumpulkan',
      cancelLabel: 'Periksa Lagi',
    })
    if (!confirmed) return

    isSubmittingRef.current = true
    try {
      await submitMutation.mutateAsync({
        id: workspace.id,
        payload: {
          answers: serializeAnswersMap(workspace.questions, answersMapRef.current),
        },
      })
      setHasUnsavedChanges(false)
      toast.success('Tugas berhasil dikumpulkan.')
      onBack()
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal mengumpulkan tugas.'))
      onRefresh()
    } finally {
      isSubmittingRef.current = false
    }
  }

  const safeActiveIndex = Math.min(activeIndex, Math.max(0, totalQuestions - 1))
  const currentQuestion = workspace.questions[safeActiveIndex] ?? null
  const currentAnswer = currentQuestion ? answersMap[currentQuestion.id] : undefined

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        title={workspace.title}
        description={`${workspace.className} • ${workspace.subjectName} (${workspace.subjectCode}) • ${workspace.teacherName}`}
        onBack={onBack}
        backLabel="Kembali ke Tugas Saya"
        actions={
          <Badge variant={getAttemptStatusBadgeVariant(workspace.attemptStatus)} size="md">
            {STUDENT_ATTEMPT_STATUS_LABELS[workspace.attemptStatus]}
          </Badge>
        }
      />

      {/* Kondisi 1: Tugas belum dibuka sesuai jam server */}
      {isNotOpenYet ? (
        <Card>
          <EmptyState
            icon={Clock}
            title="Tugas Belum Dibuka"
            description={`Tugas ini baru dapat dikerjakan mulai ${formatIndonesianDateTime(workspace.openAt)}. Silakan kembali pada waktu yang telah ditentukan guru.`}
            action={
              <Button type="button" variant="outline" onClick={onBack}>
                Kembali ke Tugas Saya
              </Button>
            }
          />
        </Card>
      ) : isNotStarted && !isPastDue ? (
        /* Kondisi 2: Belum mulai — layar pembuka & petunjuk sebelum mulai mengerjakan */
        <Card className="space-y-5">
          <div className="space-y-2">
            <h2 className="text-base font-bold text-base-content">Siap Mengerjakan Tugas?</h2>
            <p className="text-sm text-base-content/75">
              Periksa petunjuk dan batas waktu di bawah ini sebelum mulai mengerjakan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-box border border-base-300 bg-base-200/40 p-3.5 text-sm sm:grid-cols-2">
            <div className="space-y-1">
              <div className="text-xs text-base-content/65">Jumlah Soal</div>
              <div className="font-semibold text-base-content tabular-nums">
                {workspace.questionCount} soal (Total Skor Maks. {workspace.totalMaxScore})
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-xs text-base-content/65">Tenggat Pengumpulan</div>
              <div className="font-semibold text-base-content tabular-nums">
                {formatIndonesianDateTime(workspace.dueAt)}
              </div>
              {remainingMs !== null ? (
                <div className="text-xs font-medium text-primary tabular-nums">
                  {formatRemainingDuration(remainingMs)}
                </div>
              ) : null}
            </div>
          </div>

          {workspace.instructions ? (
            <div className="space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-base-content/65">
                Petunjuk Pengerjaan
              </h3>
              <p className="whitespace-pre-line rounded-box border border-base-300 bg-base-100 p-3.5 text-sm leading-relaxed text-base-content">
                {workspace.instructions}
              </p>
            </div>
          ) : null}

          <div className="flex items-start gap-2.5 rounded-box border border-info/30 bg-info/10 p-3 text-xs leading-relaxed text-base-content">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
            <ul className="list-disc space-y-1 pl-4">
              <li>Soal ditampilkan satu per satu dengan tombol navigasi nomor soal.</li>
              <li>
                Jawaban tersimpan otomatis sebagai draft, dan Anda juga bisa menekan{' '}
                <strong>Simpan Draft</strong> kapan saja.
              </li>
              <li>
                Tugas hanya dapat dikumpulkan <strong>1 kali</strong> sebelum tenggat berakhir (tidak
                menerima keterlambatan).
              </li>
              <li>
                Nilai dan kunci jawaban akan muncul setelah guru menerbitkan hasil penilaian.
              </li>
            </ul>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={onBack}>
              Kembali
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={Play}
              loading={startMutation.isPending}
              onClick={() => void handleStart()}
              className="w-full sm:w-auto"
            >
              Mulai Mengerjakan
            </Button>
          </div>
        </Card>
      ) : (
        /* Kondisi 3: Sedang dikerjakan, Sudah dikumpulkan (baca-saja), atau Lewat tenggat (baca-saja) */
        <>
          {/* Banner hasil penilaian (HANYA tampil jika guru telah menerbitkan hasil) */}
          {workspace.resultPublished ? (
            <Card padding="sm" className="border-primary/40 bg-primary/5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-box bg-primary/15 text-primary">
                    <Award className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-base-content">
                        Hasil Penilaian Diterbitkan
                      </p>
                      {workspace.totalScore !== null && workspace.passingGrade !== null ? (
                        <Badge
                          variant={
                            workspace.totalScore >= workspace.passingGrade ? 'success' : 'warning'
                          }
                          size="xs"
                        >
                          {workspace.totalScore >= workspace.passingGrade
                            ? 'Tuntas'
                            : 'Belum Tuntas'}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-xs text-base-content/75">
                      {isSubmittedOrGraded
                        ? `Dikumpulkan pada ${formatIndonesianDateTime(workspace.submittedAt)}. Nilai akhir, skor tiap soal, kunci jawaban, dan catatan guru dapat Anda pelajari di bawah ini.`
                        : 'Hasil penilaian dan kunci jawaban telah diterbitkan oleh guru.'}
                    </p>
                  </div>
                </div>

                {workspace.totalScore !== null ? (
                  <div className="flex items-center gap-4 rounded-box border border-base-300 bg-base-100 px-4 py-2 text-right">
                    <div>
                      <div className="text-[11px] text-base-content/60">Nilai Anda</div>
                      <div className="text-2xl font-bold text-primary tabular-nums">
                        {workspace.totalScore}
                      </div>
                    </div>
                    {workspace.earnedPoints !== null ? (
                      <div className="border-l border-base-300 pl-4">
                        <div className="text-[11px] text-base-content/60">Poin</div>
                        <div className="text-sm font-semibold text-base-content tabular-nums">
                          {workspace.earnedPoints} / {workspace.totalMaxScore}
                        </div>
                        {workspace.passingGrade !== null ? (
                          <div className="text-[11px] text-base-content/60 tabular-nums">
                            KKM {workspace.passingGrade}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </Card>
          ) : isSubmittedOrGraded ? (
            <div className="flex items-start gap-3 rounded-box border border-success/40 bg-success/10 p-3.5 text-xs leading-relaxed text-base-content">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <div className="space-y-1">
                <p className="text-sm font-semibold">Tugas Sudah Dikumpulkan</p>
                <p className="text-base-content/80">
                  Dikumpulkan pada{' '}
                  <strong className="tabular-nums">
                    {formatIndonesianDateTime(workspace.submittedAt)}
                  </strong>
                  . Jawaban Anda sudah terkunci dan tidak dapat diubah lagi. Nilai serta kunci
                  jawaban baru akan tampil setelah guru menerbitkan hasil penilaian.
                </p>
              </div>
            </div>
          ) : isPastDue ? (
            <div className="flex items-start gap-3 rounded-box border border-error/40 bg-error/10 p-3.5 text-xs leading-relaxed text-base-content">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-error" />
              <div className="space-y-1">
                <p className="text-sm font-semibold">Tenggat Pengumpulan Sudah Berakhir</p>
                <p className="text-base-content/80">
                  Batas waktu berakhir pada{' '}
                  <strong className="tabular-nums">
                    {formatIndonesianDateTime(workspace.dueAt)}
                  </strong>
                  . Tugas ini tidak menerima pengumpulan terlambat sehingga jawaban tidak dapat
                  diubah atau dikumpulkan lagi.
                </p>
              </div>
            </div>
          ) : null}

          {/* Bilah informasi tenggat, status simpan draft, dan petunjuk ringkas */}
          <Card padding="sm" className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-1.5 text-base-content/80">
                <CalendarClock
                  className={`h-4 w-4 shrink-0 ${
                    isPastDue ? 'text-error' : 'text-primary'
                  }`}
                />
                <span>Tenggat:</span>
                <span className="font-semibold text-base-content tabular-nums">
                  {formatIndonesianDateTime(workspace.dueAt)}
                </span>
              </div>

              {!isSubmittedOrGraded && remainingMs !== null ? (
                <Badge
                  variant={
                    remainingMs <= 0
                      ? 'error'
                      : remainingMs < 30 * 60_000
                        ? 'warning'
                        : 'info'
                  }
                  size="sm"
                  className="tabular-nums"
                >
                  {formatRemainingDuration(remainingMs)}
                </Badge>
              ) : null}
            </div>

            {canEdit ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-base-300/70 pt-2 text-[11px] text-base-content/70">
                <span>
                  {saveDraftMutation.isPending
                    ? 'Menyimpan draft jawaban...'
                    : hasUnsavedChanges
                      ? 'Ada perubahan yang belum tersimpan (otomatis disimpan sesaat lagi)...'
                      : lastSavedAt
                        ? `Draft tersimpan pukul ${formatTimeOnly(lastSavedAt)}`
                        : 'Jawaban tersimpan otomatis sebagai draft'}
                </span>

                {workspace.instructions ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                    onClick={() => setShowInstructions((prev) => !prev)}
                  >
                    <span>{showInstructions ? 'Sembunyikan Petunjuk' : 'Lihat Petunjuk'}</span>
                    {showInstructions ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>
                ) : null}
              </div>
            ) : workspace.instructions ? (
              <div className="border-t border-base-300/70 pt-2">
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  onClick={() => setShowInstructions((prev) => !prev)}
                >
                  <span>{showInstructions ? 'Sembunyikan Petunjuk' : 'Lihat Petunjuk'}</span>
                  {showInstructions ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ) : null}

            {showInstructions && workspace.instructions ? (
              <p className="whitespace-pre-line rounded-lg border border-base-300 bg-base-200/35 p-3 text-xs leading-relaxed text-base-content">
                {workspace.instructions}
              </p>
            ) : null}

            {draftErrorMessage ? (
              <div className="flex items-center gap-2 rounded-lg border border-error/40 bg-error/10 px-3 py-2 text-xs text-error">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{draftErrorMessage}</span>
              </div>
            ) : null}
          </Card>

          {/* Navigasi nomor soal (ramah jempol di HP) */}
          <Card padding="sm" className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-base-content">Navigasi Soal</span>
              <span className="text-base-content/75 tabular-nums">
                Terjawab <strong className="text-base-content">{answeredCount}</strong> dari{' '}
                <strong className="text-base-content">{totalQuestions}</strong> soal
              </span>
            </div>

            <progress
              className="progress progress-primary h-2 w-full"
              value={answeredCount}
              max={Math.max(1, totalQuestions)}
            />

            <div className="flex flex-wrap gap-2">
              {workspace.questions.map((q, idx) => {
                const isActive = idx === safeActiveIndex
                const isAnswered = isLocalAnswerFilled(q, answersMap[q.id])
                return (
                  <button
                    key={q.id}
                    type="button"
                    aria-label={`Buka soal nomor ${q.orderNumber}${isAnswered ? ' (sudah dijawab)' : ' (belum dijawab)'}`}
                    aria-current={isActive ? 'step' : undefined}
                    onClick={() => handleJumpToQuestion(idx)}
                    className={`flex h-10 min-w-10 items-center justify-center rounded-lg border px-2 text-sm font-semibold tabular-nums transition-colors ${
                      isActive
                        ? 'border-primary bg-primary text-primary-content'
                        : isAnswered
                          ? 'border-success/60 bg-success/15 text-success hover:bg-success/25'
                          : 'border-base-300 bg-base-100 text-base-content/75 hover:border-base-content/40'
                    }`}
                  >
                    {q.orderNumber}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-base-content/65">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm bg-primary" />
                Sedang dibuka
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm border border-success/60 bg-success/20" />
                Sudah dijawab
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-sm border border-base-300 bg-base-100" />
                Belum dijawab
              </span>
            </div>
          </Card>

          {/* Kartu 1 soal aktif per layar */}
          {currentQuestion ? (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 pb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" size="md" className="tabular-nums">
                    Soal {currentQuestion.orderNumber} / {totalQuestions}
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    {QUESTION_TYPE_LABELS[currentQuestion.questionType]}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  {workspace.resultPublished &&
                  currentQuestion.awardedScore !== undefined &&
                  currentQuestion.awardedScore !== null ? (
                    <Badge
                      variant={
                        currentQuestion.awardedScore >= currentQuestion.maxScore
                          ? 'success'
                          : currentQuestion.awardedScore > 0
                            ? 'info'
                            : 'error'
                      }
                      size="sm"
                      className="tabular-nums"
                    >
                      Skor: {currentQuestion.awardedScore} / {currentQuestion.maxScore}
                    </Badge>
                  ) : (
                    <span className="text-xs font-medium text-base-content/70 tabular-nums">
                      Skor Maks: {currentQuestion.maxScore}
                    </span>
                  )}
                </div>
              </div>

              <div className="whitespace-pre-line text-base leading-relaxed text-base-content">
                {currentQuestion.questionText}
              </div>

              {currentQuestion.questionType === 'pilihan_ganda' && currentQuestion.options ? (
                <div className="space-y-2.5">
                  {currentQuestion.options.map((opt) => {
                    const isSelected = currentAnswer?.selectedOption === opt.label
                    const normalizedKey = workspace.resultPublished
                      ? currentQuestion.answerKey?.trim().toUpperCase() ?? null
                      : null
                    const isCorrectKey = normalizedKey !== null && opt.label === normalizedKey
                    const isWrongSelection =
                      normalizedKey !== null && isSelected && opt.label !== normalizedKey

                    const optionToneClass = isCorrectKey
                      ? 'border-success bg-success/10 text-base-content'
                      : isWrongSelection
                        ? 'border-error bg-error/10 text-base-content'
                        : isSelected
                          ? 'border-primary bg-primary/10 text-base-content'
                          : 'border-base-300 bg-base-100 text-base-content/90 hover:border-base-content/40'

                    const badgeCircleClass = isCorrectKey
                      ? 'border-success bg-success text-success-content'
                      : isWrongSelection
                        ? 'border-error bg-error text-error-content'
                        : isSelected
                          ? 'border-primary bg-primary text-primary-content'
                          : 'border-base-300 bg-base-200 text-base-content/80'

                    return (
                      <button
                        key={opt.label}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleSelectOption(currentQuestion.id, opt.label)}
                        className={`flex min-h-12 w-full items-start gap-3 rounded-box border p-3.5 text-left transition-colors ${optionToneClass} ${
                          !canEdit ? 'cursor-default opacity-95' : 'cursor-pointer'
                        }`}
                      >
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${badgeCircleClass}`}
                        >
                          {opt.label}
                        </span>
                        <span className="flex-1 text-sm leading-relaxed">{opt.text}</span>
                        {isCorrectKey ? (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-success">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Kunci</span>
                          </span>
                        ) : isWrongSelection ? (
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-error">
                            <XCircle className="h-4 w-4" />
                            <span>Pilihan Anda</span>
                          </span>
                        ) : null}
                      </button>
                    )
                  })}

                  {canEdit && currentAnswer?.selectedOption ? (
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => handleSelectOption(currentQuestion.id, null)}
                      >
                        Kosongkan pilihan
                      </Button>
                    </div>
                  ) : null}

                  {workspace.resultPublished && currentQuestion.answerKey ? (
                    <div className="rounded-box border border-success/40 bg-success/10 px-3 py-2 text-xs text-base-content">
                      <span className="font-semibold">Kunci Jawaban: </span>
                      <span className="font-bold text-success">
                        {currentQuestion.answerKey.trim().toUpperCase()}
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`essay-answer-${currentQuestion.id}`}
                      className="block text-xs font-medium text-base-content/80"
                    >
                      Jawaban Anda
                    </label>
                    <textarea
                      id={`essay-answer-${currentQuestion.id}`}
                      rows={6}
                      maxLength={10000}
                      disabled={!canEdit}
                      className="textarea textarea-bordered w-full text-base leading-relaxed"
                      placeholder={
                        canEdit
                          ? 'Tulis jawaban uraian Anda di sini...'
                          : 'Tidak ada jawaban yang diisi.'
                      }
                      value={currentAnswer?.answerText ?? ''}
                      onChange={(e) => handleEssayChange(currentQuestion.id, e.target.value)}
                    />
                    <div className="flex justify-end text-[11px] text-base-content/60 tabular-nums">
                      {(currentAnswer?.answerText ?? '').length} / 10.000 karakter
                    </div>
                  </div>

                  {workspace.resultPublished && currentQuestion.answerKey ? (
                    <div className="space-y-1.5 rounded-box border border-success/40 bg-success/10 p-3 text-xs text-base-content">
                      <div>
                        <span className="font-semibold">Pedoman Jawaban: </span>
                        <span className="whitespace-pre-line text-base-content/85">
                          {currentQuestion.answerKey}
                        </span>
                      </div>
                      {currentQuestion.scoringRubric ? (
                        <div>
                          <span className="font-semibold">Pedoman Penskoran: </span>
                          <span className="whitespace-pre-line text-base-content/85">
                            {currentQuestion.scoringRubric}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}

              {/* Catatan guru (HANYA tampil bila hasil sudah diterbitkan dan guru mengisi catatan) */}
              {workspace.resultPublished && currentQuestion.teacherNotes ? (
                <div className="flex items-start gap-2.5 rounded-box border border-info/40 bg-info/10 p-3 text-xs text-base-content">
                  <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-info" />
                  <div className="space-y-0.5">
                    <p className="font-semibold">Catatan Guru</p>
                    <p className="whitespace-pre-line text-base-content/85">
                      {currentQuestion.teacherNotes}
                    </p>
                  </div>
                </div>
              ) : null}
            </Card>
          ) : (
            <Card>
              <EmptyState
                icon={ClipboardList}
                title="Belum ada soal pada tugas ini"
                description="Hubungi guru pengampu apabila soal belum tampil."
                compact
              />
            </Card>
          )}

          {/* Bilah navigasi soal & aksi Simpan Draft / Kumpulkan (utamakan HP) */}
          <Card padding="sm" className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                icon={ArrowLeft}
                disabled={safeActiveIndex <= 0}
                onClick={() => handleJumpToQuestion(safeActiveIndex - 1)}
                className="w-full"
              >
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="outline"
                trailingIcon={ArrowRight}
                disabled={safeActiveIndex >= totalQuestions - 1}
                onClick={() => handleJumpToQuestion(safeActiveIndex + 1)}
                className="w-full"
              >
                Berikutnya
              </Button>
            </div>

            {canEdit ? (
              <div className="grid grid-cols-1 gap-2 border-t border-base-300/70 pt-3 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  icon={Save}
                  loading={saveDraftMutation.isPending}
                  disabled={submitMutation.isPending}
                  onClick={() => void performSaveDraft(true)}
                  className="w-full"
                >
                  Simpan Draft
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  icon={Send}
                  loading={submitMutation.isPending}
                  disabled={submitMutation.isPending}
                  onClick={() => void handleSubmitAssignment()}
                  className="w-full"
                >
                  Kumpulkan Tugas
                </Button>
              </div>
            ) : (
              <div className="border-t border-base-300/70 pt-3">
                <Button type="button" variant="outline" onClick={onBack} className="w-full">
                  Kembali ke Daftar Tugas Saya
                </Button>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  )
}
