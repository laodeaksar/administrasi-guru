import { ClipboardEdit } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { LinkButton } from '@/components/ui/link-button'
import { formatScoreValue } from '@/features/item-analysis/utils/item-analysis-format'
import type { RemedialStudentRowDto } from '@/shared/types/item-analysis'

export interface RemedialStudentIdentityCellProps {
  studentName: string
  nisn: string
}

export function RemedialStudentIdentityCell({
  studentName,
  nisn,
}: RemedialStudentIdentityCellProps) {
  return (
    <div>
      <p className="font-medium text-base-content">{studentName}</p>
      <p className="text-xs text-base-content/60 tabular-nums">NISN {nisn}</p>
    </div>
  )
}

export interface RemedialScoreCellProps {
  score: number | null
  emphasis?: boolean
}

export function RemedialScoreCell({ score, emphasis = false }: RemedialScoreCellProps) {
  return (
    <span className={`${emphasis ? 'font-medium ' : ''}tabular-nums`}>
      {formatScoreValue(score)}
    </span>
  )
}

export interface RemedialFinalScoreCellProps {
  finalScore: number | null
  status: RemedialStudentRowDto['status']
}

export function RemedialFinalScoreCell({ finalScore, status }: RemedialFinalScoreCellProps) {
  return (
    <span
      className={`font-semibold tabular-nums ${
        status === 'tuntas_setelah_remedial' ? 'text-success' : 'text-error'
      }`}
    >
      {formatScoreValue(finalScore)}
    </span>
  )
}

export interface RemedialStatusCellProps {
  status: RemedialStudentRowDto['status']
  gapToPassing: number
}

export function RemedialStatusCell({ status, gapToPassing }: RemedialStatusCellProps) {
  if (status === 'tuntas_setelah_remedial') {
    return (
      <Badge variant="success" size="xs">
        Tuntas Setelah Remedial
      </Badge>
    )
  }
  if (status === 'masih_belum_tuntas') {
    return (
      <Badge variant="warning" size="xs">
        Masih di Bawah Batas
      </Badge>
    )
  }
  return (
    <Badge variant="error" size="xs">
      Perlu Remedial (-{formatScoreValue(gapToPassing)})
    </Badge>
  )
}

export interface RemedialActionsCellProps {
  assessmentId: string
  onlineAssignmentId?: string
  canManage: boolean
}

export function RemedialActionsCell({
  assessmentId,
  onlineAssignmentId,
  canManage,
}: RemedialActionsCellProps) {
  if (assessmentId) {
    return (
      <LinkButton
        to="/nilai/$assessmentId"
        params={{ assessmentId }}
        variant={canManage ? 'outline' : 'ghost'}
        size="xs"
        icon={ClipboardEdit}
      >
        {canManage ? 'Input Nilai Remedial' : 'Lihat Nilai'}
      </LinkButton>
    )
  }

  if (onlineAssignmentId) {
    return (
      <LinkButton
        to="/tugas/$tugasId/pengerjaan"
        params={{ tugasId: onlineAssignmentId }}
        variant={canManage ? 'outline' : 'ghost'}
        size="xs"
        icon={ClipboardEdit}
      >
        {canManage ? 'Lihat Pengerjaan' : 'Pantau Tugas'}
      </LinkButton>
    )
  }

  return null
}
