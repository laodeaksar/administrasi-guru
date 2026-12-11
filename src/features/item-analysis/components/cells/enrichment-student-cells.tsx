import { Badge } from '@/components/ui/badge'
import { formatScoreValue } from '@/features/item-analysis/utils/item-analysis-format'

export interface EnrichmentStudentIdentityCellProps {
  studentName: string
  nisn: string
}

export function EnrichmentStudentIdentityCell({
  studentName,
  nisn,
}: EnrichmentStudentIdentityCellProps) {
  return (
    <div>
      <p className="font-medium text-base-content">{studentName}</p>
      <p className="text-xs text-base-content/60 tabular-nums">NISN {nisn}</p>
    </div>
  )
}

export interface EnrichmentInitialScoreCellProps {
  score: number | null
}

export function EnrichmentInitialScoreCell({ score }: EnrichmentInitialScoreCellProps) {
  return <span className="tabular-nums">{formatScoreValue(score)}</span>
}

export interface EnrichmentFinalScoreCellProps {
  score: number | null
}

export function EnrichmentFinalScoreCell({ score }: EnrichmentFinalScoreCellProps) {
  return <span className="font-semibold text-success tabular-nums">{formatScoreValue(score)}</span>
}

export interface EnrichmentMarginCellProps {
  marginAboveThreshold: number
}

export function EnrichmentMarginCell({ marginAboveThreshold }: EnrichmentMarginCellProps) {
  return (
    <Badge variant="info" size="xs" className="tabular-nums">
      +{formatScoreValue(marginAboveThreshold)}
    </Badge>
  )
}
