import { CheckCircle2, Clock, Eye, FilePenLine } from 'lucide-react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import {
  TEACHING_DOCUMENT_STATUS_LABELS,
  TEACHING_DOCUMENT_TYPE_LABELS,
  type TeachingDocumentStatus,
  type TeachingDocumentType,
} from '@/shared/constants/teaching-document'

const DOC_STATUS_BADGE: Record<TeachingDocumentStatus, BadgeVariant> = {
  draft: 'neutral',
  menunggu_review: 'warning',
  disetujui: 'success',
}

function formatShortDateTime(iso: string | null): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export interface SupervisionDocumentSummaryCellProps {
  type: TeachingDocumentType
  title: string
  className: string
  subjectCode: string
  subjectName: string
}

export function SupervisionDocumentSummaryCell({
  type,
  title,
  className,
  subjectCode,
  subjectName,
}: SupervisionDocumentSummaryCellProps) {
  return (
    <div className="min-w-[200px] space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="info" size="xs">
          {TEACHING_DOCUMENT_TYPE_LABELS[type]}
        </Badge>
        <span className="font-medium text-base-content">{title}</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/70">
        <span>Kelas {className}</span>
        <span aria-hidden="true">·</span>
        <SubjectLabel
          code={subjectCode}
          name={subjectName}
          nameClassName="font-medium text-base-content/80"
        />
      </div>
    </div>
  )
}

export interface SupervisionDocumentTeacherCellProps {
  teacherName: string
  teacherNip: string | null
}

export function SupervisionDocumentTeacherCell({
  teacherName,
  teacherNip,
}: SupervisionDocumentTeacherCellProps) {
  return (
    <div>
      <p className="font-medium text-base-content">{teacherName}</p>
      {teacherNip ? <p className="text-xs text-base-content/65">NIP {teacherNip}</p> : null}
    </div>
  )
}

export interface SupervisionDocumentStatusCellProps {
  status: TeachingDocumentStatus
  reviewHistoryCount: number
}

export function SupervisionDocumentStatusCell({
  status,
  reviewHistoryCount,
}: SupervisionDocumentStatusCellProps) {
  const statusIcon =
    status === 'disetujui' ? CheckCircle2 : status === 'menunggu_review' ? Clock : FilePenLine

  return (
    <div className="space-y-1">
      <Badge variant={DOC_STATUS_BADGE[status]} size="sm" icon={statusIcon}>
        {TEACHING_DOCUMENT_STATUS_LABELS[status]}
      </Badge>
      {reviewHistoryCount > 0 ? (
        <p className="text-[11px] text-base-content/65">{reviewHistoryCount} riwayat catatan</p>
      ) : null}
    </div>
  )
}

export interface SupervisionDocumentDateCellProps {
  submittedAt: string | null
  updatedAt: string
}

export function SupervisionDocumentDateCell({
  submittedAt,
  updatedAt,
}: SupervisionDocumentDateCellProps) {
  return (
    <span className="text-xs text-base-content/75 tabular-nums">
      {formatShortDateTime(submittedAt ?? updatedAt)}
    </span>
  )
}

export interface SupervisionDocumentNotesCellProps {
  reviewNotes: string | null
}

export function SupervisionDocumentNotesCell({ reviewNotes }: SupervisionDocumentNotesCellProps) {
  return (
    <p className="max-w-[240px] truncate text-xs text-base-content/75">{reviewNotes || '—'}</p>
  )
}

export interface SupervisionDocumentActionsCellProps {
  documentId: string
  status: TeachingDocumentStatus
  canReview: boolean
  onReview: (documentId: string) => void
}

export function SupervisionDocumentActionsCell({
  documentId,
  status,
  canReview,
  onReview,
}: SupervisionDocumentActionsCellProps) {
  if (!canReview) {
    return <span className="text-xs text-base-content/55">Baca-saja</span>
  }

  return (
    <Button
      variant={status === 'menunggu_review' ? 'primary' : 'outline'}
      size="xs"
      icon={Eye}
      onClick={() => onReview(documentId)}
    >
      {status === 'menunggu_review' ? 'Tinjau' : 'Detail'}
    </Button>
  )
}
