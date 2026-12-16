import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Link2,
  Lock,
  Pencil,
  Send,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { formatIndonesianDateTime } from '@/features/assignment/columns/assignments-columns'
import { useAssignmentDetailQuery } from '@/features/assignment/queries/assignment-queries'
import {
  ONLINE_ASSIGNMENT_STATUS,
  ONLINE_ASSIGNMENT_STATUS_LABELS,
} from '@/shared/constants/assignment'
import { QUESTION_TYPE_LABELS } from '@/shared/constants/question-bank'
import type { OnlineAssignmentDetailDto } from '@/shared/types/assignment'

export interface AssignmentDetailModalProps {
  open: boolean
  assignmentId: string | null
  canManage: boolean
  isPublishing?: boolean
  onClose: () => void
  onOpenSubmissions?: (id: string) => void
  onEdit?: (id: string) => void
  onPublish?: (detail: OnlineAssignmentDetailDto) => void
}

// Modal pratinjau lengkap Tugas Online beserta susunan soal, kunci jawaban, dan aturan pengerjaan
export function AssignmentDetailModal({
  open,
  assignmentId,
  canManage,
  isPublishing = false,
  onClose,
  onOpenSubmissions,
  onEdit,
  onPublish,
}: AssignmentDetailModalProps) {
  const detailQuery = useAssignmentDetailQuery(open ? assignmentId : null)
  const detail = detailQuery.data ?? null

  const isDraft = detail?.status === ONLINE_ASSIGNMENT_STATUS.DRAFT
  const canManageThisDetail = canManage && detail?.canManageItem !== false

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title={detail ? detail.title : 'Detail Tugas Online'}
      description={
        detail
          ? `${detail.className} — ${detail.subjectName} (${detail.subjectCode})`
          : 'Memuat rincian tugas dan daftar soal...'
      }
      footer={
        canManageThisDetail && detail && isDraft && onEdit && onPublish ? (
          <>
            <Button type="button" variant="outline" icon={Pencil} onClick={() => onEdit(detail.id)}>
              Ubah
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={Send}
              loading={isPublishing}
              onClick={() => onPublish(detail)}
            >
              Terbitkan
            </Button>
          </>
        ) : canManageThisDetail && detail && !isDraft && onEdit && onOpenSubmissions ? (
          <>
            <Button type="button" variant="outline" icon={Pencil} onClick={() => onEdit(detail.id)}>
              Ubah
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={ClipboardCheck}
              onClick={() => onOpenSubmissions(detail.id)}
            >
              Pengerjaan
            </Button>
          </>
        ) : detail && (!isDraft || detail.startedAttemptCount > 0) && onOpenSubmissions ? (
          <>
            <Button type="button" variant="outline" onClick={onClose}>
              Tutup
            </Button>
            <Button
              type="button"
              variant="primary"
              icon={ClipboardCheck}
              onClick={() => onOpenSubmissions(detail.id)}
            >
              Lihat Hasil
            </Button>
          </>
        ) : canManageThisDetail && detail && onEdit ? (
          <>
            <Button type="button" variant="outline" onClick={onClose}>
              Tutup
            </Button>
            <Button type="button" variant="primary" icon={Pencil} onClick={() => onEdit(detail.id)}>
              Ubah
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" onClick={onClose}>
            Tutup
          </Button>
        )
      }
    >
      {detailQuery.isLoading ? (
        <LoadingState variant="form" rows={4} />
      ) : detailQuery.isError || !detail ? (
        <EmptyState
          icon={AlertTriangle}
          title="Gagal memuat detail tugas"
          description="Data tugas tidak dapat ditampilkan. Tutup modal ini lalu coba lagi."
          compact
        />
      ) : (
        <div className="space-y-5">
          {/* Ringkasan status & jadwal */}
          <div className="grid grid-cols-1 gap-3 rounded-box border border-base-300 bg-base-200/40 p-3.5 sm:grid-cols-2">
            <div className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Badge
                  variant={
                    detail.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED ? 'success' : 'warning'
                  }
                  size="sm"
                >
                  {ONLINE_ASSIGNMENT_STATUS_LABELS[detail.status]}
                </Badge>
                {detail.isQuestionsLocked ? (
                  <Badge variant="info" size="sm" className="gap-1">
                    <Lock className="h-3 w-3" />
                    <span>Soal Terkunci</span>
                  </Badge>
                ) : null}
              </div>
              <div className="text-base-content/75">
                Guru Pengampu: <span className="font-medium text-base-content">{detail.teacherName}</span>
              </div>
              <div className="text-base-content/75 tabular-nums">
                Jumlah Soal: <span className="font-semibold text-base-content">{detail.questionCount}</span>{' '}
                (PG {detail.multipleChoiceCount}, Uraian {detail.essayCount}) • Skor Maksimal:{' '}
                <span className="font-semibold text-base-content">{detail.totalMaxScore}</span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center gap-1.5 text-base-content/80">
                <CalendarClock className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>Waktu Buka: </span>
                <span className="font-medium text-base-content tabular-nums">
                  {formatIndonesianDateTime(detail.openAt)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-base-content/80">
                <CalendarClock className="h-3.5 w-3.5 shrink-0 text-error" />
                <span>Tenggat: </span>
                <span className="font-medium text-base-content tabular-nums">
                  {formatIndonesianDateTime(detail.dueAt)}
                </span>
              </div>
              {detail.assessmentTitle ? (
                <div className="flex items-center gap-1.5 text-primary">
                  <Link2 className="h-3.5 w-3.5 shrink-0" />
                  <span>Terhubung ke Asesmen: {detail.assessmentTitle}</span>
                </div>
              ) : (
                <div className="text-base-content/60">Tidak ditautkan ke asesmen di menu Nilai</div>
              )}
            </div>
          </div>

          {/* Peringatan soal terkunci bila sudah ada siswa yang mengerjakan */}
          {detail.isQuestionsLocked ? (
            <div className="flex items-start gap-2.5 rounded-box border border-warning/40 bg-warning/10 p-3 text-xs text-base-content">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <div className="space-y-0.5">
                <p className="font-semibold">Soal Tugas Terkunci</p>
                <p className="text-base-content/80">
                  Sudah ada <span className="font-semibold tabular-nums">{detail.startedAttemptCount}</span>{' '}
                  siswa yang mulai atau mengumpulkan tugas ini. Susunan soal, isi soal, dan skor tidak
                  dapat diubah lagi agar penilaian tetap adil.
                </p>
              </div>
            </div>
          ) : null}

          {/* Petunjuk pengerjaan */}
          {detail.instructions ? (
            <div className="space-y-1">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-base-content/60">
                Petunjuk Pengerjaan
              </h4>
              <p className="whitespace-pre-line rounded-box border border-base-300 bg-base-100 p-3 text-sm text-base-content">
                {detail.instructions}
              </p>
            </div>
          ) : null}

          {/* Aturan pengerjaan siswa */}
          <div className="rounded-box border border-base-300 bg-base-100 px-3.5 py-2.5 text-xs text-base-content/75">
            Aturan pengerjaan siswa: <strong>1 kali kesempatan</strong>,{' '}
            <strong>tidak menerima pengumpulan terlambat</strong>, dan nilai beserta kunci jawaban
            baru tampil setelah guru menerbitkan hasil penilaian.
          </div>

          {/* Daftar soal */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-base-content">
                Daftar Soal ({detail.questions.length})
              </h4>
              <span className="text-xs text-base-content/65 tabular-nums">
                Total Skor Maksimal: {detail.totalMaxScore}
              </span>
            </div>

            {detail.questions.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="Belum ada soal"
                description="Tambahkan minimal 1 soal sebelum menerbitkan tugas ini ke kelas."
                compact
              />
            ) : (
              <div className="space-y-3">
                {detail.questions.map((q) => (
                  <div
                    key={q.id}
                    className="space-y-2.5 rounded-box border border-base-300 bg-base-100 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="neutral" size="xs" className="tabular-nums">
                          Soal #{q.orderNumber}
                        </Badge>
                        <Badge variant="primary" size="xs">
                          {QUESTION_TYPE_LABELS[q.questionType]}
                        </Badge>
                        <Badge variant="secondary" size="xs">
                          {q.questionItemId ? 'Dari Bank Soal' : 'Tulis Langsung'}
                        </Badge>
                      </div>
                      <span className="text-xs font-semibold text-base-content tabular-nums">
                        Skor Maks: {q.maxScore}
                      </span>
                    </div>

                    <p className="whitespace-pre-line text-sm text-base-content">{q.questionText}</p>

                    {q.questionType === 'pilihan_ganda' && q.options ? (
                      <div className="space-y-1.5">
                        {q.options.map((opt) => {
                          const isKey = opt.label.toUpperCase() === q.answerKey.trim().toUpperCase()
                          return (
                            <div
                              key={opt.label}
                              className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                                isKey
                                  ? 'border-success/50 bg-success/10 text-base-content'
                                  : 'border-base-300/80 bg-base-200/30 text-base-content/85'
                              }`}
                            >
                              <span className="font-semibold">{opt.label}.</span>
                              <span className="flex-1">{opt.text}</span>
                              {isKey ? (
                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                              ) : null}
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="space-y-1.5 rounded-lg border border-base-300/80 bg-base-200/30 p-2.5 text-xs">
                        <div>
                          <span className="font-semibold text-base-content">Pedoman Jawaban: </span>
                          <span className="whitespace-pre-line text-base-content/85">
                            {q.answerKey}
                          </span>
                        </div>
                        {q.scoringRubric ? (
                          <div>
                            <span className="font-semibold text-base-content">
                              Pedoman Penskoran:{' '}
                            </span>
                            <span className="whitespace-pre-line text-base-content/85">
                              {q.scoringRubric}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}
