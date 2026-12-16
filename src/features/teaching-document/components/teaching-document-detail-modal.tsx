import { useForm } from '@tanstack/react-form'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  FilePenLine,
  Lock,
  Paperclip,
  Pencil,
  RefreshCw,
  RotateCcw,
  Send,
} from 'lucide-react'
import { useEffect } from 'react'
import { mapZodIssuesToFormFields, TextareaField } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getButtonClasses } from '@/components/ui/button-styles'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  TEACHING_DOCUMENT_STATUS_BADGE,
  TEACHING_DOCUMENT_TYPE_BADGE,
} from '@/features/teaching-document/columns/teaching-document-columns'
import {
  useRecallTeachingDocumentMutation,
  useReviewTeachingDocumentMutation,
  useSubmitTeachingDocumentMutation,
  useTeachingDocumentDetailQuery,
} from '@/features/teaching-document/queries/teaching-document-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { formatDateTime } from '@/lib/format'
import { formatMaterialFileSize } from '@/shared/constants/material'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import {
  TEACHING_DOCUMENT_STATUS_LABELS,
  TEACHING_DOCUMENT_TYPE_LABELS,
} from '@/shared/constants/teaching-document'
import {
  type CpAtpContent,
  type ModulAjarContent,
  type ProsemContent,
  type ProtaContent,
  reviewTeachingDocumentSchema,
} from '@/shared/schemas/teaching-document'
import type { TeachingDocumentDetailDto } from '@/shared/types/teaching-document'

export interface TeachingDocumentDetailModalProps {
  documentId: string | null
  open: boolean
  role: UserRole
  onClose: () => void
  onEdit?: (doc: TeachingDocumentDetailDto) => void
}

function formatDateTimeId(isoString: string | null): string {
  if (!isoString) return '—'
  return formatDateTime(isoString)
}

function DetailSection({ label, value }: { label: string; value?: string | null }) {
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

function CpAtpContentPreview({ content }: { content: CpAtpContent }) {
  const totalJp = (content.learningObjectives ?? []).reduce(
    (sum, item) => sum + (Number(item.jpAllocation) || 0),
    0,
  )

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 text-sm sm:grid-cols-3">
        <div>
          <p className="text-xs text-base-content/65">Fase Kurikulum Merdeka</p>
          <p className="mt-0.5 font-semibold text-base-content">{content.phase}</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Elemen Capaian Pembelajaran</p>
          <p className="mt-0.5 font-semibold text-base-content">{content.element}</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Total Alokasi ATP</p>
          <p className="mt-0.5 font-semibold text-base-content tabular-nums">
            {content.learningObjectives?.length ?? 0} TP · {totalJp} JP
          </p>
        </div>
      </div>

      <DetailSection label="Rumusan Capaian Pembelajaran (CP)" value={content.cpStatement} />

      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">
          Alur Tujuan Pembelajaran (ATP) Berurutan
        </p>
        <div className="overflow-x-auto rounded-field border border-base-300">
          <table className="table table-sm w-full">
            <thead className="bg-base-200 text-xs text-base-content/75">
              <tr>
                <th className="w-24">Kode</th>
                <th>Tujuan Pembelajaran (TP)</th>
                <th className="w-40">Lingkup Materi</th>
                <th className="w-20 text-right">JP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-300 text-sm">
              {(content.learningObjectives ?? []).map((item, idx) => (
                <tr key={`${item.code}-${idx}`} className="border-base-300 align-top">
                  <td className="font-medium text-base-content tabular-nums">{item.code}</td>
                  <td className="whitespace-pre-wrap text-base-content">{item.objective}</td>
                  <td className="text-xs text-base-content/75">{item.topicScope || '—'}</td>
                  <td className="text-right font-medium text-base-content tabular-nums">
                    {item.jpAllocation} JP
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DetailSection label="Catatan Penyesuaian / Referensi" value={content.notes} />
    </div>
  )
}

function ModulAjarContentPreview({ content }: { content: ModulAjarContent }) {
  return (
    <div className="space-y-5">
      {/* 1. Informasi Umum */}
      <div className="space-y-3">
        <h4 className="border-b border-base-300 pb-1.5 text-sm font-semibold text-base-content">
          1. Informasi Umum
        </h4>
        <div className="grid grid-cols-1 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 text-sm sm:grid-cols-3">
          <div>
            <p className="text-xs text-base-content/65">Fase</p>
            <p className="mt-0.5 font-semibold text-base-content">{content.phase}</p>
          </div>
          <div>
            <p className="text-xs text-base-content/65">Alokasi Waktu</p>
            <p className="mt-0.5 font-semibold text-base-content tabular-nums">
              {content.jpAllocation} JP
            </p>
          </div>
          <div>
            <p className="text-xs text-base-content/65">Model Pembelajaran</p>
            <p className="mt-0.5 font-medium text-base-content">{content.learningModel || '—'}</p>
          </div>
        </div>

        {content.pancasilaProfile && content.pancasilaProfile.length > 0 ? (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">
              Profil Pelajar Pancasila
            </p>
            <div className="flex flex-wrap gap-1.5">
              {content.pancasilaProfile.map((dimension) => (
                <Badge key={dimension} variant="info" size="sm">
                  {dimension}
                </Badge>
              ))}
            </div>
          </div>
        ) : null}

        <DetailSection label="Kompetensi Awal" value={content.initialCompetency} />
        <DetailSection label="Sarana dan Prasarana" value={content.facilitiesAndInfrastructure} />
        <DetailSection label="Target Peserta Didik" value={content.targetStudents} />
      </div>

      {/* 2. Komponen Inti */}
      <div className="space-y-3">
        <h4 className="border-b border-base-300 pb-1.5 text-sm font-semibold text-base-content">
          2. Komponen Inti
        </h4>
        <DetailSection label="Tujuan Pembelajaran" value={content.learningObjectives} />
        <DetailSection label="Pemahaman Bermakna" value={content.meaningfulUnderstanding} />
        <DetailSection label="Pertanyaan Pemantik" value={content.triggerQuestions} />
        <DetailSection label="Kegiatan Pendahuluan" value={content.openingActivities} />
        <DetailSection label="Kegiatan Inti" value={content.coreActivities} />
        <DetailSection label="Kegiatan Penutup" value={content.closingActivities} />
        <DetailSection label="Asesmen (Diagnostik / Formatif / Sumatif)" value={content.assessment} />
        <DetailSection label="Pengayaan dan Remedial" value={content.enrichmentAndRemedial} />
      </div>

      {/* 3. Lampiran Teks */}
      {content.appendixNotes?.trim() ? (
        <div className="space-y-3">
          <h4 className="border-b border-base-300 pb-1.5 text-sm font-semibold text-base-content">
            3. Lampiran (Bahan Bacaan, Glosarium, &amp; Daftar Pustaka)
          </h4>
          <DetailSection label="Ringkasan Lampiran" value={content.appendixNotes} />
        </div>
      ) : null}
    </div>
  )
}

const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const

function formatWeekKeyChip(weekKey: string): string {
  const [ym, weekPart] = weekKey.split(':')
  if (!ym || !weekPart) return weekKey
  const [year, monthStr] = ym.split('-')
  const monthIdx = Number(monthStr) - 1
  const shortMonth = MONTH_SHORT_ID[monthIdx] ?? monthStr
  return `${shortMonth} ${year.slice(-2)} · ${weekPart.replace('W', 'M')}`
}

function ProtaContentPreview({ content }: { content: ProtaContent }) {
  const items = content.items ?? []
  const ganjilItems = items.filter((i) => i.semester === 'ganjil')
  const genapItems = items.filter((i) => i.semester === 'genap')
  const ganjilJp = ganjilItems.reduce((sum, i) => sum + (Number(i.jpAllocation) || 0), 0)
  const genapJp = genapItems.reduce((sum, i) => sum + (Number(i.jpAllocation) || 0), 0)
  const totalJp = ganjilJp + genapJp

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 text-sm sm:grid-cols-4">
        <div>
          <p className="text-xs text-base-content/65">Fase</p>
          <p className="mt-0.5 font-semibold text-base-content">{content.phase}</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Alokasi Mingguan</p>
          <p className="mt-0.5 font-semibold text-base-content tabular-nums">
            {content.jpPerWeek} JP · {content.meetingsPerWeek}x/mgg
          </p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Ganjil / Genap</p>
          <p className="mt-0.5 font-semibold text-base-content tabular-nums">
            {ganjilJp} JP / {genapJp} JP
          </p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Total Alokasi Tahunan</p>
          <p className="mt-0.5 font-semibold text-base-content tabular-nums">
            {items.length} baris · {totalJp} JP
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">
          Rincian Program Tahunan (Prota)
        </p>
        <div className="overflow-x-auto rounded-field border border-base-300">
          <table className="table table-sm w-full">
            <thead className="bg-base-200 text-xs text-base-content/75">
              <tr>
                <th className="w-28">Semester</th>
                <th className="w-24">Kode</th>
                <th>Tujuan Pembelajaran / Lingkup Materi</th>
                <th className="w-20 text-right">JP</th>
                <th className="w-36">Keterangan</th>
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
                  <td className="font-medium text-base-content tabular-nums">{item.code}</td>
                  <td className="whitespace-pre-wrap text-base-content">{item.topic}</td>
                  <td className="text-right font-medium text-base-content tabular-nums">
                    {item.jpAllocation} JP
                  </td>
                  <td className="text-xs text-base-content/70">{item.notes || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DetailSection label="Catatan Penyesuaian Tahunan" value={content.notes} />
    </div>
  )
}

function ProsemContentPreview({ content }: { content: ProsemContent }) {
  const items = content.items ?? []
  const totalJp = items.reduce((sum, i) => sum + (Number(i.jpAllocation) || 0), 0)
  const totalMeetings = items.reduce((sum, i) => sum + (Number(i.plannedMeetings) || 0), 0)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-field border border-base-300 bg-base-200/40 p-3.5 text-sm sm:grid-cols-4">
        <div>
          <p className="text-xs text-base-content/65">Fase &amp; Semester</p>
          <p className="mt-0.5 font-semibold text-base-content">
            {content.phase} · {content.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
          </p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Alokasi Mingguan</p>
          <p className="mt-0.5 font-semibold text-base-content tabular-nums">
            {content.jpPerWeek} JP · {content.meetingsPerWeek}x/mgg
          </p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Total Alokasi JP</p>
          <p className="mt-0.5 font-semibold text-base-content tabular-nums">{totalJp} JP</p>
        </div>
        <div>
          <p className="text-xs text-base-content/65">Total Rencana Pertemuan</p>
          <p className="mt-0.5 font-semibold text-primary tabular-nums">{totalMeetings} pertemuan</p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-semibold tracking-wide text-base-content/65 uppercase">
          Distribusi Program Semester (Prosem)
        </p>
        <div className="overflow-x-auto rounded-field border border-base-300">
          <table className="table table-sm w-full">
            <thead className="bg-base-200 text-xs text-base-content/75">
              <tr>
                <th className="w-24">Kode</th>
                <th>Tujuan Pembelajaran / Materi Pokok</th>
                <th className="w-20 text-right">JP</th>
                <th className="w-24 text-right">Pertemuan</th>
                <th className="w-48">Minggu Pelaksanaan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-300 text-sm">
              {items.map((item, idx) => (
                <tr key={`${item.code}-${idx}`} className="border-base-300 align-top">
                  <td className="font-medium text-base-content tabular-nums">{item.code}</td>
                  <td className="space-y-1">
                    <p className="whitespace-pre-wrap text-base-content">{item.topic}</p>
                    {item.notes ? (
                      <p className="text-xs text-base-content/65">Ket: {item.notes}</p>
                    ) : null}
                  </td>
                  <td className="text-right font-medium text-base-content tabular-nums">
                    {item.jpAllocation} JP
                  </td>
                  <td className="text-right font-semibold text-base-content tabular-nums">
                    {item.plannedMeetings}x
                  </td>
                  <td>
                    {item.scheduledWeeks && item.scheduledWeeks.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {item.scheduledWeeks.map((wk) => (
                          <Badge key={wk} variant="info" size="xs">
                            {formatWeekKeyChip(wk)}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-base-content/55">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DetailSection label="Catatan Pelaksanaan Semester" value={content.notes} />
    </div>
  )
}

// Modal detail Perangkat Ajar sekaligus panel review khusus Kepala Sekolah berbasis TanStack React Form
export function TeachingDocumentDetailModal({
  documentId,
  open,
  role,
  onClose,
  onEdit,
}: TeachingDocumentDetailModalProps) {
  const confirm = useConfirm()
  const toast = useToast()

  const detailQuery = useTeachingDocumentDetailQuery(open ? documentId : null)
  const submitMutation = useSubmitTeachingDocumentMutation()
  const recallMutation = useRecallTeachingDocumentMutation()
  const reviewMutation = useReviewTeachingDocumentMutation()

  const data = detailQuery.data ?? null
  const isHeadmaster = role === USER_ROLES.HEADMASTER
  const isBusy =
    submitMutation.isPending || recallMutation.isPending || reviewMutation.isPending

  // Form review Kepala Sekolah memakai TanStack React Form + validasi Zod bersama
  const reviewForm = useForm({
    defaultValues: {
      decision: 'approve' as 'approve' | 'return_to_draft',
      reviewNotes: data?.reviewNotes ?? '',
    },
    validators: {
      onSubmit: ({ value }) => {
        const parsed = reviewTeachingDocumentSchema.safeParse(value)
        if (!parsed.success) {
          const { fields, firstMessage } = mapZodIssuesToFormFields(parsed.error.issues)
          return {
            form: firstMessage ?? 'Periksa kembali catatan review.',
            fields,
          }
        }
        return undefined
      },
    },
    onSubmitInvalid: () => {
      toast.error(
        'Tuliskan catatan revisi minimal 3 karakter agar guru mengetahui bagian yang perlu diperbaiki.',
        'Catatan Revisi Diperlukan',
      )
    },
    onSubmit: async ({ value }) => {
      if (!data) return
      const parsed = reviewTeachingDocumentSchema.safeParse(value)
      if (!parsed.success) return

      const { decision, reviewNotes } = parsed.data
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
            ? `Setelah disetujui, dokumen "${data.title}" akan terkunci dan tidak dapat diubah guru kecuali Anda mengembalikannya ke draft.`
            : `Dokumen "${data.title}" akan dikembalikan ke status Draft agar guru dapat merevisinya sesuai catatan Anda.`,
        confirmLabel: decision === 'approve' ? 'Setujui' : 'Kembalikan',
        cancelLabel: 'Batal',
      })
      if (!ok) return

      try {
        const res = await reviewMutation.mutateAsync({
          id: data.id,
          payload: {
            decision,
            reviewNotes,
          },
        })
        toast.success(res.message)
        onClose()
      } catch (error) {
        toast.error(getErrorMessage(error, 'Gagal menyimpan hasil review perangkat ajar.'))
      }
    },
  })

  // Segarkan isi form catatan review setiap kali dokumen yang dibuka berubah
  useEffect(() => {
    if (!open) return
    reviewForm.reset({
      decision: 'approve',
      reviewNotes: data?.reviewNotes ?? '',
    })
  }, [open, data?.id, data?.reviewNotes, reviewForm])

  const handleClose = () => {
    reviewForm.reset({
      decision: 'approve',
      reviewNotes: '',
    })
    onClose()
  }

  const handleSubmitForReview = async () => {
    if (!data) return
    const ok = await confirm({
      variant: 'info',
      title: 'Kirim untuk Review Kepala Sekolah?',
      description: `Dokumen "${data.title}" akan berstatus Menunggu Review dan tidak bisa diubah selama proses peninjauan berlangsung.`,
      confirmLabel: 'Ajukan',
      cancelLabel: 'Batal',
    })
    if (!ok) return

    try {
      const res = await submitMutation.mutateAsync(data.id)
      toast.success(res.message)
      onClose()
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal mengajukan perangkat ajar untuk review.'))
    }
  }

  const handleRecallToDraft = async () => {
    if (!data) return
    const ok = await confirm({
      variant: 'warning',
      title: 'Tarik Kembali ke Draft?',
      description: `Dokumen "${data.title}" akan dikembalikan ke status Draft sehingga Anda dapat memperbaruinya kembali.`,
      confirmLabel: 'Tarik Draft',
      cancelLabel: 'Batal',
    })
    if (!ok) return

    try {
      const res = await recallMutation.mutateAsync(data.id)
      toast.success(res.message)
      onClose()
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal menarik perangkat ajar kembali ke draft.'))
    }
  }

  const handleTriggerReviewDecision = (decision: 'approve' | 'return_to_draft') => {
    reviewForm.setFieldValue('decision', decision)
    void reviewForm.handleSubmit()
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="xl"
      title={data ? data.title : 'Detail Perangkat Ajar'}
      description={
        data
          ? `${TEACHING_DOCUMENT_TYPE_LABELS[data.type]} · ${data.className} · ${data.subjectName} (${data.subjectCode})`
          : 'Rincian dokumen perangkat ajar Kurikulum Merdeka.'
      }
      footer={
        isHeadmaster && data?.canReview && data.status === 'menunggu_review' ? (
          <>
            <Button
              variant="outline"
              icon={RotateCcw}
              loading={reviewMutation.isPending}
              disabled={isBusy}
              onClick={() => handleTriggerReviewDecision('return_to_draft')}
            >
              Kembalikan
            </Button>
            <Button
              variant="primary"
              icon={CheckCircle2}
              loading={reviewMutation.isPending}
              disabled={isBusy}
              onClick={() => handleTriggerReviewDecision('approve')}
            >
              Setujui
            </Button>
          </>
        ) : isHeadmaster && data?.canReview ? (
          <>
            <Button variant="outline" onClick={handleClose} disabled={isBusy}>
              Tutup
            </Button>
            <Button
              variant="primary"
              icon={RotateCcw}
              loading={reviewMutation.isPending}
              disabled={isBusy}
              onClick={() => handleTriggerReviewDecision('return_to_draft')}
            >
              Kembalikan
            </Button>
          </>
        ) : data?.canEdit && onEdit && data.canSubmit ? (
          <>
            <Button
              variant="outline"
              icon={Pencil}
              disabled={isBusy}
              onClick={() => onEdit(data)}
            >
              Ubah
            </Button>
            <Button
              variant="primary"
              icon={Send}
              loading={submitMutation.isPending}
              disabled={isBusy}
              onClick={() => void handleSubmitForReview()}
            >
              Ajukan
            </Button>
          </>
        ) : data?.canRecall ? (
          <>
            <Button variant="outline" onClick={handleClose} disabled={isBusy}>
              Tutup
            </Button>
            <Button
              variant="primary"
              icon={RotateCcw}
              loading={recallMutation.isPending}
              disabled={isBusy}
              onClick={() => void handleRecallToDraft()}
            >
              Tarik Draft
            </Button>
          </>
        ) : data?.canEdit && onEdit ? (
          <>
            <Button variant="outline" onClick={handleClose} disabled={isBusy}>
              Tutup
            </Button>
            <Button
              variant="primary"
              icon={Pencil}
              disabled={isBusy}
              onClick={() => onEdit(data)}
            >
              Ubah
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
        <LoadingState variant="form" rows={5} label="Memuat detail perangkat ajar..." />
      ) : detailQuery.isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat perangkat ajar"
          description={getErrorMessage(detailQuery.error, 'Data perangkat ajar tidak dapat diambil.')}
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
          {/* Metadata status, guru, & informasi review */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-field border border-base-300 bg-base-200/50 p-3.5 text-sm">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={TEACHING_DOCUMENT_TYPE_BADGE[data.type]} size="sm" icon={BookOpen}>
                  {TEACHING_DOCUMENT_TYPE_LABELS[data.type]}
                </Badge>
                <Badge
                  variant={TEACHING_DOCUMENT_STATUS_BADGE[data.status]}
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
                Penyusun: <span className="font-medium text-base-content">{data.teacherName}</span>
                {' · '}Diperbarui: {formatDateTimeId(data.updatedAt)}
              </p>
              {data.reviewedByName && data.reviewedAt ? (
                <p className="text-xs text-base-content/70">
                  Terakhir direview oleh{' '}
                  <span className="font-medium text-base-content">{data.reviewedByName}</span> pada{' '}
                  {formatDateTimeId(data.reviewedAt)}
                </p>
              ) : null}
            </div>

            {data.attachment ? (
              <a
                href={data.attachment.downloadUrl}
                className={getButtonClasses({ variant: 'outline', size: 'sm' })}
                download={data.attachment.fileName}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="max-w-[180px] truncate">{data.attachment.fileName}</span>
                {data.attachment.fileSizeBytes ? (
                  <span className="text-xs opacity-70">
                    ({formatMaterialFileSize(data.attachment.fileSizeBytes)})
                  </span>
                ) : null}
              </a>
            ) : null}
          </div>

          {/* Catatan review terakhir (jika ada) */}
          {data.reviewNotes ? (
            <div className="rounded-field border border-info/40 bg-info/10 p-3.5 text-sm text-base-content">
              <p className="text-xs font-semibold tracking-wide text-base-content/75 uppercase">
                Catatan Review Terakhir Kepala Sekolah
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{data.reviewNotes}</p>
            </div>
          ) : null}

          {/* Riwayat Catatan Supervisi (catatan_supervisi) — terlihat oleh Guru & Kepala Sekolah */}
          {data.reviewHistory && data.reviewHistory.length > 0 ? (
            <div className="space-y-2 rounded-field border border-base-300 bg-base-100 p-3.5">
              <p className="text-xs font-semibold tracking-wide text-base-content/70 uppercase">
                Riwayat Supervisi &amp; Review ({data.reviewHistory.length})
              </p>
              <ul className="space-y-2.5">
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
            </div>
          ) : null}

          {/* Lampiran info bila ada */}
          {data.attachment ? (
            <div className="flex items-center gap-2 rounded-field border border-base-300 bg-base-100 px-3 py-2 text-xs text-base-content/80">
              <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                Lampiran file tersedia:{' '}
                <strong className="font-medium text-base-content">{data.attachment.fileName}</strong>
              </span>
            </div>
          ) : null}

          {/* Isi terstruktur sesuai jenis dokumen */}
          {data.type === 'cp_atp' ? (
            <CpAtpContentPreview content={data.content} />
          ) : data.type === 'modul_ajar' ? (
            <ModulAjarContentPreview content={data.content} />
          ) : data.type === 'prota' ? (
            <ProtaContentPreview content={data.content} />
          ) : data.type === 'prosem' ? (
            <ProsemContentPreview content={data.content} />
          ) : null}

          {/* Panel catatan & aksi review khusus Kepala Sekolah berbasis TanStack React Form */}
          {isHeadmaster && data.canReview ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                event.stopPropagation()
                void reviewForm.handleSubmit()
              }}
              noValidate
              className="rounded-field border border-base-300 bg-base-200/40 p-4"
            >
              <reviewForm.Subscribe selector={(state) => state.submissionAttempts > 0}>
                {(hasSubmitted) => (
                  <reviewForm.Field name="reviewNotes">
                    {(field) => (
                      <TextareaField
                        field={field}
                        label="Catatan Review Kepala Sekolah"
                        rows={3}
                        maxLength={2000}
                        disabled={isBusy}
                        showErrorAlways={hasSubmitted}
                        placeholder="Tulis catatan apresiasi atau poin revisi untuk guru..."
                        helperText="Opsional saat menyetujui; wajib diisi minimal 3 karakter saat mengembalikan dokumen ke draft agar guru mengetahui bagian yang perlu diperbaiki."
                      />
                    )}
                  </reviewForm.Field>
                )}
              </reviewForm.Subscribe>
            </form>
          ) : null}
        </div>
      )}
    </Modal>
  )
}
