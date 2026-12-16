import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FilePenLine,
  History,
  Lock,
  Paperclip,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useState } from 'react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useSupervisionDocumentDetailQuery,
  useSupervisionReviewMutation,
} from '@/features/supervision/queries/supervision-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  TEACHING_DOCUMENT_STATUS_LABELS,
  TEACHING_DOCUMENT_TYPE_LABELS,
  type TeachingDocumentStatus,
  type TeachingDocumentType,
} from '@/shared/constants/teaching-document'
import type {
  CpAtpContent,
  ModulAjarContent,
  ProsemContent,
  ProtaContent,
} from '@/shared/schemas/teaching-document'

export interface SupervisionReviewModalProps {
  documentId: string | null
  open: boolean
  canReview: boolean
  onClose: () => void
}

const STATUS_BADGE: Record<TeachingDocumentStatus, BadgeVariant> = {
  draft: 'neutral',
  menunggu_review: 'warning',
  disetujui: 'success',
}

const TYPE_BADGE: Record<TeachingDocumentType, BadgeVariant> = {
  cp_atp: 'primary',
  modul_ajar: 'info',
  prota: 'primary',
  prosem: 'info',
  lkpd: 'neutral',
}

function formatDateTimeId(isoString: string | null): string {
  if (!isoString) return '—'
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return isoString
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed)
}

function formatFileSize(bytes: number | null): string {
  if (!bytes || bytes <= 0) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function ContentBlock({ label, value }: { label: string; value?: string | null }) {
  if (!value || !value.trim()) return null
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">{label}</p>
      <p className="whitespace-pre-wrap rounded-field border border-base-300 bg-base-100 p-3 text-sm leading-relaxed text-base-content">
        {value}
      </p>
    </div>
  )
}

function CpAtpSummary({ content }: { content: CpAtpContent }) {
  const objectives = content.learningObjectives ?? []
  const totalJp = objectives.reduce((sum, item) => sum + (Number(item.jpAllocation) || 0), 0)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-base-content/65">Fase</p>
          <p className="font-semibold text-base-content">{content.phase}</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Elemen</p>
          <p className="font-semibold text-base-content">{content.element}</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Alokasi ATP</p>
          <p className="font-semibold text-base-content tabular-nums">
            {objectives.length} TP · {totalJp} JP
          </p>
        </div>
      </div>
      <ContentBlock label="Rumusan Capaian Pembelajaran (CP)" value={content.cpStatement} />
      {objectives.length > 0 ? (
        <div className="overflow-x-auto rounded-field border border-base-300">
          <table className="table table-sm w-full">
            <thead className="bg-base-200 text-xs text-base-content/75">
              <tr>
                <th className="w-20">Kode</th>
                <th>Tujuan Pembelajaran</th>
                <th className="w-20 text-right">JP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-300 text-sm">
              {objectives.map((item, idx) => (
                <tr key={`${item.code}-${idx}`} className="border-base-300 align-top">
                  <td className="font-medium tabular-nums">{item.code}</td>
                  <td className="whitespace-pre-wrap">{item.objective}</td>
                  <td className="text-right font-medium tabular-nums">{item.jpAllocation} JP</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <ContentBlock label="Catatan" value={content.notes} />
    </div>
  )
}

function ModulAjarSummary({ content }: { content: ModulAjarContent }) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-base-content/65">Fase</p>
          <p className="font-semibold text-base-content">{content.phase}</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Alokasi Waktu</p>
          <p className="font-semibold text-base-content tabular-nums">{content.jpAllocation} JP</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Model Pembelajaran</p>
          <p className="font-medium text-base-content">{content.learningModel || '—'}</p>
        </div>
      </div>
      <ContentBlock label="Tujuan Pembelajaran" value={content.learningObjectives} />
      <ContentBlock label="Pemahaman Bermakna" value={content.meaningfulUnderstanding} />
      <ContentBlock label="Kegiatan Pendahuluan" value={content.openingActivities} />
      <ContentBlock label="Kegiatan Inti" value={content.coreActivities} />
      <ContentBlock label="Kegiatan Penutup" value={content.closingActivities} />
      <ContentBlock label="Asesmen" value={content.assessment} />
      <ContentBlock label="Pengayaan & Remedial" value={content.enrichmentAndRemedial} />
    </div>
  )
}

function ProtaSummary({ content }: { content: ProtaContent }) {
  const items = content.items ?? []
  const totalJp = items.reduce((sum, i) => sum + (Number(i.jpAllocation) || 0), 0)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-base-content/65">Fase</p>
          <p className="font-semibold text-base-content">{content.phase}</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Alokasi Mingguan</p>
          <p className="font-semibold text-base-content tabular-nums">
            {content.jpPerWeek} JP · {content.meetingsPerWeek}x/mgg
          </p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Total Prota</p>
          <p className="font-semibold text-base-content tabular-nums">
            {items.length} baris · {totalJp} JP
          </p>
        </div>
      </div>
      {items.length > 0 ? (
        <div className="overflow-x-auto rounded-field border border-base-300">
          <table className="table table-sm w-full">
            <thead className="bg-base-200 text-xs text-base-content/75">
              <tr>
                <th className="w-24">Semester</th>
                <th className="w-20">Kode</th>
                <th>Tujuan Pembelajaran / Materi</th>
                <th className="w-20 text-right">JP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-300 text-sm">
              {items.map((item, idx) => (
                <tr key={`${item.code}-${idx}`} className="border-base-300 align-top">
                  <td>
                    <Badge variant={item.semester === 'ganjil' ? 'primary' : 'info'} size="xs">
                      {item.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
                    </Badge>
                  </td>
                  <td className="font-medium tabular-nums">{item.code}</td>
                  <td className="whitespace-pre-wrap">{item.topic}</td>
                  <td className="text-right font-medium tabular-nums">{item.jpAllocation} JP</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <ContentBlock label="Catatan Prota" value={content.notes} />
    </div>
  )
}

function ProsemSummary({ content }: { content: ProsemContent }) {
  const items = content.items ?? []
  const totalJp = items.reduce((sum, i) => sum + (Number(i.jpAllocation) || 0), 0)
  const totalMeetings = items.reduce((sum, i) => sum + (Number(i.plannedMeetings) || 0), 0)
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3 text-sm sm:grid-cols-4">
        <div>
          <p className="text-xs text-base-content/65">Fase &amp; Semester</p>
          <p className="font-semibold text-base-content">
            {content.phase} · {content.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
          </p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Alokasi Mingguan</p>
          <p className="font-semibold text-base-content tabular-nums">
            {content.jpPerWeek} JP · {content.meetingsPerWeek}x/mgg
          </p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Total JP</p>
          <p className="font-semibold text-base-content tabular-nums">{totalJp} JP</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Rencana Pertemuan</p>
          <p className="font-semibold text-primary tabular-nums">{totalMeetings} pertemuan</p>
        </div>
      </div>
      {items.length > 0 ? (
        <div className="overflow-x-auto rounded-field border border-base-300">
          <table className="table table-sm w-full">
            <thead className="bg-base-200 text-xs text-base-content/75">
              <tr>
                <th className="w-20">Kode</th>
                <th>Tujuan Pembelajaran / Materi</th>
                <th className="w-20 text-right">JP</th>
                <th className="w-24 text-right">Pertemuan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-300 text-sm">
              {items.map((item, idx) => (
                <tr key={`${item.code}-${idx}`} className="border-base-300 align-top">
                  <td className="font-medium tabular-nums">{item.code}</td>
                  <td className="whitespace-pre-wrap">{item.topic}</td>
                  <td className="text-right font-medium tabular-nums">{item.jpAllocation} JP</td>
                  <td className="text-right font-semibold tabular-nums">{item.plannedMeetings}x</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <ContentBlock label="Catatan Prosem" value={content.notes} />
    </div>
  )
}

// Modal peninjauan & keputusan supervisi perangkat ajar khusus Kepala Sekolah
export function SupervisionReviewModal({
  documentId,
  open,
  canReview,
  onClose,
}: SupervisionReviewModalProps) {
  const confirm = useConfirm()
  const toast = useToast()

  const detailQuery = useSupervisionDocumentDetailQuery(open ? documentId : null)
  const reviewMutation = useSupervisionReviewMutation()

  const [draftNotesByDoc, setDraftNotesByDoc] = useState<Record<string, string>>({})
  const [notesError, setNotesError] = useState('')

  const data = detailQuery.data ?? null
  const activeKey = data?.id ?? documentId ?? 'none'
  const notesValue = draftNotesByDoc[activeKey] ?? ''
  const isBusy = reviewMutation.isPending

  const handleClose = () => {
    setNotesError('')
    onClose()
  }

  const handleDecision = async (decision: 'approve' | 'return_to_draft') => {
    if (!data || !canReview) return
    const trimmed = notesValue.trim()

    if (decision === 'return_to_draft' && trimmed.length < 3) {
      setNotesError(
        'Tuliskan catatan revisi minimal 3 karakter agar guru mengetahui bagian yang perlu diperbaiki.',
      )
      return
    }
    setNotesError('')

    const ok = await confirm({
      variant: decision === 'approve' ? 'info' : 'warning',
      title:
        decision === 'approve'
          ? 'Setujui Perangkat Ajar Ini?'
          : data.status === 'disetujui'
            ? 'Buka Kunci & Kembalikan ke Draft?'
            : 'Kembalikan Perangkat Ajar ke Draft?',
      description:
        decision === 'approve'
          ? `Dokumen "${data.title}" milik ${data.teacherName} akan berstatus Disetujui, dikunci, dan dicatat pada riwayat supervisi.`
          : `Dokumen "${data.title}" milik ${data.teacherName} akan dikembalikan ke Draft beserta catatan revisi Anda.`,
      confirmLabel: decision === 'approve' ? 'Setujui' : 'Kembalikan',
      cancelLabel: 'Batal',
    })
    if (!ok) return

    try {
      const res = await reviewMutation.mutateAsync({
        documentId: data.id,
        payload: {
          decision,
          reviewNotes: trimmed,
        },
      })
      setDraftNotesByDoc((prev) => ({ ...prev, [activeKey]: '' }))
      toast.success(res.message)
      onClose()
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal menyimpan keputusan supervisi perangkat ajar.'))
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="xl"
      title={data ? data.title : 'Tinjau Perangkat Ajar'}
      description={
        data
          ? `${TEACHING_DOCUMENT_TYPE_LABELS[data.type]} · ${data.teacherName} · Kelas ${data.className} — ${data.subjectName}`
          : 'Peninjauan supervisi perangkat ajar guru oleh Kepala Sekolah.'
      }
      footer={
        canReview && data?.canReview && data.status === 'menunggu_review' ? (
          <>
            <Button
              variant="outline"
              icon={RotateCcw}
              loading={isBusy}
              disabled={isBusy}
              onClick={() => void handleDecision('return_to_draft')}
            >
              Kembalikan
            </Button>
            <Button
              variant="primary"
              icon={CheckCircle2}
              loading={isBusy}
              disabled={isBusy}
              onClick={() => void handleDecision('approve')}
            >
              Setujui
            </Button>
          </>
        ) : canReview && data?.canReview ? (
          <>
            <Button variant="outline" onClick={handleClose} disabled={isBusy}>
              Tutup
            </Button>
            <Button
              variant="primary"
              icon={RotateCcw}
              loading={isBusy}
              disabled={isBusy}
              onClick={() => void handleDecision('return_to_draft')}
            >
              Kembalikan
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={handleClose} disabled={isBusy}>
            Tutup
          </Button>
        )
      }
    >
      {detailQuery.isLoading ? (
        <LoadingState variant="form" rows={5} label="Memuat isi perangkat ajar..." />
      ) : detailQuery.isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat dokumen perangkat ajar"
          description={getErrorMessage(
            detailQuery.error,
            'Dokumen perangkat ajar tidak dapat diambil untuk ditinjau.',
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void detailQuery.refetch()}
            >
              Coba Lagi
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Header ringkas status, guru, dan lampiran */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/45 p-3.5 text-sm">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={TYPE_BADGE[data.type]} size="sm" icon={BookOpen}>
                  {TEACHING_DOCUMENT_TYPE_LABELS[data.type]}
                </Badge>
                <Badge
                  variant={STATUS_BADGE[data.status]}
                  size="sm"
                  icon={
                    data.status === 'disetujui'
                      ? CheckCircle2
                      : data.status === 'menunggu_review'
                        ? Clock
                        : FilePenLine
                  }
                >
                  {TEACHING_DOCUMENT_STATUS_LABELS[data.status]}
                </Badge>
                {data.status === 'disetujui' ? (
                  <Badge variant="neutral" size="sm" icon={Lock}>
                    Terkunci
                  </Badge>
                ) : null}
              </div>
              <p className="text-xs text-base-content/75">
                Guru: <strong className="text-base-content">{data.teacherName}</strong>
                {data.submittedAt ? ` · Diajukan: ${formatDateTimeId(data.submittedAt)}` : ''}
              </p>
            </div>

            {data.attachment ? (
              <a
                href={data.attachment.downloadUrl}
                className="btn btn-outline btn-sm gap-1.5"
                download={data.attachment.fileName}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-[180px] truncate">{data.attachment.fileName}</span>
                {data.attachment.fileSizeBytes ? (
                  <span className="text-xs opacity-70">
                    ({formatFileSize(data.attachment.fileSizeBytes)})
                  </span>
                ) : null}
              </a>
            ) : null}
          </div>

          {data.attachment ? (
            <div className="flex items-center gap-2 rounded-field border border-base-300 bg-base-100 px-3 py-2 text-xs text-base-content/80">
              <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                Lampiran file: <strong className="text-base-content">{data.attachment.fileName}</strong>
              </span>
            </div>
          ) : null}

          {/* Ringkasan isi dokumen */}
          {data.type === 'cp_atp' ? (
            <CpAtpSummary content={data.content} />
          ) : data.type === 'modul_ajar' ? (
            <ModulAjarSummary content={data.content} />
          ) : data.type === 'prota' ? (
            <ProtaSummary content={data.content} />
          ) : data.type === 'prosem' ? (
            <ProsemSummary content={data.content} />
          ) : null}

          {/* Riwayat Catatan Supervisi (catatan_supervisi) */}
          <div className="space-y-2 rounded-field border border-base-300 bg-base-100 p-3.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-base-content/70 uppercase">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Riwayat Catatan Supervisi ({data.reviewHistory.length})
            </p>
            {data.reviewHistory.length > 0 ? (
              <ul className="space-y-2">
                {data.reviewHistory.map((log) => (
                  <li
                    key={log.id}
                    className="rounded-field border border-base-300/80 bg-base-200/35 px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={log.action === 'disetujui' ? 'success' : 'warning'}
                          size="xs"
                        >
                          {log.action === 'disetujui' ? 'Disetujui' : 'Dikembalikan ke Draft'}
                        </Badge>
                        <span className="font-medium text-base-content">
                          {log.reviewerName ?? 'Kepala Sekolah'}
                        </span>
                      </div>
                      <span className="text-base-content/65">{formatDateTimeId(log.createdAt)}</span>
                    </div>
                    {log.notes ? (
                      <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-base-content">
                        {log.notes}
                      </p>
                    ) : (
                      <p className="mt-1 italic text-base-content/60">Tanpa catatan tambahan.</p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-base-content/65">
                Belum ada riwayat catatan supervisi untuk dokumen ini.
              </p>
            )}
          </div>

          {/* Form catatan keputusan Kepala Sekolah */}
          {canReview && data.canReview ? (
            <div className="space-y-2 rounded-field border border-primary/30 bg-base-200/40 p-4">
              <label
                htmlFor="supervision-review-notes"
                className="block text-sm font-semibold text-base-content"
              >
                Catatan Supervisi Kepala Sekolah
              </label>
              <p className="text-xs text-base-content/70">
                Opsional saat menyetujui; wajib diisi minimal 3 karakter saat mengembalikan ke
                draft. Catatan akan tersimpan di riwayat supervisi dan tampil di halaman Guru.
              </p>
              <textarea
                id="supervision-review-notes"
                rows={3}
                value={notesValue}
                onChange={(e) => {
                  const next = e.target.value
                  setDraftNotesByDoc((prev) => ({ ...prev, [activeKey]: next }))
                  if (notesError) setNotesError('')
                }}
                placeholder="Tulis catatan apresiasi atau arahan revisi untuk guru..."
                className="textarea textarea-bordered w-full bg-base-100 text-sm text-base-content"
                disabled={isBusy}
              />
              {notesError ? <p className="text-xs font-medium text-error">{notesError}</p> : null}
            </div>
          ) : null}
        </div>
      )}
    </Modal>
  )
}
