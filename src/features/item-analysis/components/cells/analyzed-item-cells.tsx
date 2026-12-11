import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { formatIndexValue, formatScoreValue } from '@/features/item-analysis/utils/item-analysis-format'
import {
  ANALYSIS_DIFFICULTY_LABELS,
  ANALYSIS_DISCRIMINATION_LABELS,
  type AnalysisDifficultyCategory,
  type AnalysisDiscriminationCategory,
} from '@/shared/constants/item-analysis'

function getDifficultyBadgeVariant(category: AnalysisDifficultyCategory): BadgeVariant {
  if (category === 'sukar') return 'error'
  if (category === 'sedang') return 'warning'
  if (category === 'mudah') return 'success'
  return 'neutral'
}

function getDiscriminationBadgeVariant(category: AnalysisDiscriminationCategory): BadgeVariant {
  if (category === 'sangat_jelek' || category === 'jelek') return 'error'
  if (category === 'cukup') return 'warning'
  if (category === 'baik') return 'success'
  if (category === 'sangat_baik') return 'primary'
  return 'neutral'
}

export interface AnalyzedItemNumberCellProps {
  questionNumber: number
}

export function AnalyzedItemNumberCell({ questionNumber }: AnalyzedItemNumberCellProps) {
  return <span className="font-semibold tabular-nums text-base-content">{questionNumber}</span>
}

export interface AnalyzedItemLabelCellProps {
  label: string
  learningObjective: string | null
}

export function AnalyzedItemLabelCell({
  label,
  learningObjective,
}: AnalyzedItemLabelCellProps) {
  return (
    <div className="min-w-[180px] max-w-sm space-y-0.5">
      <p className="line-clamp-2 font-medium text-base-content">{label}</p>
      {learningObjective ? (
        <p className="line-clamp-1 text-xs text-base-content/65">TP: {learningObjective}</p>
      ) : null}
    </div>
  )
}

export interface AnalyzedItemMaxScoreCellProps {
  maxScore: number
}

export function AnalyzedItemMaxScoreCell({ maxScore }: AnalyzedItemMaxScoreCellProps) {
  return <span className="tabular-nums">{formatScoreValue(maxScore)}</span>
}

export interface AnalyzedItemAverageCellProps {
  averageScore: number | null
  respondentCount: number
}

export function AnalyzedItemAverageCell({
  averageScore,
  respondentCount,
}: AnalyzedItemAverageCellProps) {
  return (
    <div className="flex flex-col items-center tabular-nums">
      <span className="font-medium">{formatScoreValue(averageScore)}</span>
      <span className="text-[11px] text-base-content/60">{respondentCount} siswa</span>
    </div>
  )
}

export interface AnalyzedItemDifficultyCellProps {
  difficultyIndex: number | null
  difficultyCategory: AnalysisDifficultyCategory
}

export function AnalyzedItemDifficultyCell({
  difficultyIndex,
  difficultyCategory,
}: AnalyzedItemDifficultyCellProps) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-semibold tabular-nums">{formatIndexValue(difficultyIndex)}</span>
      <Badge variant={getDifficultyBadgeVariant(difficultyCategory)} size="xs">
        {ANALYSIS_DIFFICULTY_LABELS[difficultyCategory]}
      </Badge>
    </div>
  )
}

export interface AnalyzedItemDiscriminationCellProps {
  discriminationIndex: number | null
  discriminationCategory: AnalysisDiscriminationCategory
}

export function AnalyzedItemDiscriminationCell({
  discriminationIndex,
  discriminationCategory,
}: AnalyzedItemDiscriminationCellProps) {
  return (
    <div className="flex flex-col items-center gap-1">
      <span className="font-semibold tabular-nums">{formatIndexValue(discriminationIndex)}</span>
      <Badge variant={getDiscriminationBadgeVariant(discriminationCategory)} size="xs">
        {ANALYSIS_DISCRIMINATION_LABELS[discriminationCategory]}
      </Badge>
    </div>
  )
}
