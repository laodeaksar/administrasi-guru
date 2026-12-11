import { AlertTriangle, CheckCircle2, Clock, FilePenLine, FileX2 } from 'lucide-react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  SUPERVISION_DOCUMENT_AGGREGATE_LABELS,
  type SupervisionDocumentAggregateStatus,
} from '@/shared/constants/supervision'

const AGGREGATE_DOC_BADGE: Record<SupervisionDocumentAggregateStatus, BadgeVariant> = {
  belum_ada: 'error',
  draft: 'neutral',
  menunggu_review: 'warning',
  disetujui: 'success',
}

export interface SupervisionTeacherIdentityCellProps {
  teacherName: string
  teacherNip: string | null
  teacherEmail: string
}

export function SupervisionTeacherIdentityCell({
  teacherName,
  teacherNip,
  teacherEmail,
}: SupervisionTeacherIdentityCellProps) {
  return (
    <div className="min-w-[160px]">
      <p className="font-medium text-base-content">{teacherName}</p>
      <p className="text-xs text-base-content/65">
        {teacherNip ? `NIP ${teacherNip}` : teacherEmail}
      </p>
    </div>
  )
}

export interface SupervisionTeacherAssignmentCountCellProps {
  assignmentCount: number
}

export function SupervisionTeacherAssignmentCountCell({
  assignmentCount,
}: SupervisionTeacherAssignmentCountCellProps) {
  return (
    <span className="font-medium tabular-nums text-base-content">{assignmentCount} kelas</span>
  )
}

export interface SupervisionTeacherDocumentsCellProps {
  documentStatus: SupervisionDocumentAggregateStatus
  totalDocuments: number
  approvedDocuments: number
  waitingReviewDocuments: number
  draftDocuments: number
}

export function SupervisionTeacherDocumentsCell({
  documentStatus,
  totalDocuments,
  approvedDocuments,
  waitingReviewDocuments,
  draftDocuments,
}: SupervisionTeacherDocumentsCellProps) {
  const statusIcon =
    documentStatus === 'disetujui'
      ? CheckCircle2
      : documentStatus === 'menunggu_review'
        ? Clock
        : documentStatus === 'draft'
          ? FilePenLine
          : FileX2

  return (
    <div className="space-y-1">
      <Badge variant={AGGREGATE_DOC_BADGE[documentStatus]} size="xs" icon={statusIcon}>
        {SUPERVISION_DOCUMENT_AGGREGATE_LABELS[documentStatus]}
      </Badge>
      {totalDocuments > 0 ? (
        <p className="text-[11px] text-base-content/70 tabular-nums">
          Setuju {approvedDocuments} · Review {waitingReviewDocuments} · Draft {draftDocuments}
        </p>
      ) : (
        <p className="text-[11px] text-base-content/60">Belum menyusun perangkat</p>
      )}
    </div>
  )
}

export interface SupervisionTeacherMetricCellProps {
  done: boolean
  count: number
  unitLabel: string
}

export function SupervisionTeacherMetricCell({
  done,
  count,
  unitLabel,
}: SupervisionTeacherMetricCellProps) {
  return (
    <div className="space-y-0.5">
      <Badge variant={done ? 'success' : 'warning'} size="xs">
        {done ? 'Sudah' : 'Belum'}
      </Badge>
      <p className="text-[11px] text-base-content/70 tabular-nums">
        {count} {unitLabel}
      </p>
    </div>
  )
}

export interface SupervisionTeacherStatusCellProps {
  isComplete: boolean
  totalDocuments: number
  onViewDocuments: () => void
}

export function SupervisionTeacherStatusCell({
  isComplete,
  totalDocuments,
  onViewDocuments,
}: SupervisionTeacherStatusCellProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge
        variant={isComplete ? 'success' : 'warning'}
        size="sm"
        icon={isComplete ? CheckCircle2 : AlertTriangle}
      >
        {isComplete ? 'Lengkap' : 'Belum Lengkap'}
      </Badge>
      {totalDocuments > 0 ? (
        <Button variant="ghost" size="xs" onClick={onViewDocuments}>
          Lihat Dokumen
        </Button>
      ) : null}
    </div>
  )
}
