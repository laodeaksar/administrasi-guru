import { formatDate } from '@/lib/format'
import type { GradingRuleSummaryDto } from '@/shared/types/assessment'

// Helper tampilan untuk fitur Penilaian & Kelas Perwalian

export function formatAssessmentDate(isoDate: string): string {
  const formatted = formatDate(isoDate, 'medium')
  return formatted === '-' ? isoDate : formatted
}

export function formatScoreValue(score: number | null | undefined): string {
  if (score === null || score === undefined || !Number.isFinite(score)) return '—'
  return Number.isInteger(score) ? String(score) : score.toFixed(1)
}

export function formatRemedialRuleLabel(rule: GradingRuleSummaryDto): string {
  if (!rule.remedialRule) return 'Belum diatur'
  if (rule.remedialRule === 'ganti_nilai_awal') {
    return 'Remedial menggantikan nilai awal'
  }
  return `Remedial dibatasi maksimal ${rule.remedialMaxScore ?? '-'}`
}

// Pratinjau nilai akhir di layar saat guru mengetik (perhitungan resmi tetap dilakukan di server)
export function previewRemedialFinalScore(params: {
  initialScore: number | null
  remedialScore: number | null
  gradingRule: GradingRuleSummaryDto
}): number | null {
  if (params.initialScore === null || !Number.isFinite(params.initialScore)) {
    return null
  }
  if (params.remedialScore === null || !Number.isFinite(params.remedialScore)) {
    return Math.round(params.initialScore * 100) / 100
  }
  if (params.gradingRule.remedialRule === 'ganti_nilai_awal') {
    return Math.round(params.remedialScore * 100) / 100
  }
  const cap = params.gradingRule.remedialMaxScore ?? params.remedialScore
  return Math.round(Math.min(params.remedialScore, cap) * 100) / 100
}
