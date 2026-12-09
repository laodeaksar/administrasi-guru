import type {
  AnalysisDifficultyCategory,
  AnalysisDiscriminationCategory,
} from '@/shared/constants/item-analysis'
import type { AnalyzedItemRowDto, ItemAnalysisSummaryDto } from '@/shared/types/item-analysis'

// Modul kalkulasi murni Analisis Butir Soal (Standar Arikunto) di sisi server.
// Menjamin tidak ada pembagian dengan nol pada kondisi data kosong atau peserta < 2.

export interface CalculatorItemInput {
  id: string
  questionItemId: string | null
  questionNumber: number
  label: string
  learningObjective: string | null
  questionType: string | null
  maxScore: number
}

export interface CalculatorScoreInput {
  analysisItemId: string
  studentId: string
  score: number
}

function roundToTwo(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

// Ambang Tingkat Kesukaran (Indeks P, rentang 0,00 - 1,00) — Standar Arikunto:
// 0,00 - 0,30: Sukar | 0,31 - 0,70: Sedang | 0,71 - 1,00: Mudah
export function classifyDifficultyIndex(p: number | null): AnalysisDifficultyCategory {
  if (p === null || !Number.isFinite(p)) return 'belum_cukup_data'
  if (p <= 0.3) return 'sukar'
  if (p <= 0.7) return 'sedang'
  return 'mudah'
}

// Ambang Daya Pembeda (Indeks D, rentang -1,00 - 1,00) — Standar Arikunto:
// < 0,00: Sangat Jelek | 0,00 - 0,20: Jelek | 0,21 - 0,40: Cukup | 0,41 - 0,70: Baik | 0,71 - 1,00: Sangat Baik
export function classifyDiscriminationIndex(d: number | null): AnalysisDiscriminationCategory {
  if (d === null || !Number.isFinite(d)) return 'belum_cukup_data'
  if (d < 0) return 'sangat_jelek'
  if (d <= 0.2) return 'jelek'
  if (d <= 0.4) return 'cukup'
  if (d <= 0.7) return 'baik'
  return 'sangat_baik'
}

export interface ComputedItemAnalysisResult {
  analyzedItems: AnalyzedItemRowDto[]
  analyzedStudentCount: number
  upperGroupSize: number
  lowerGroupSize: number
  difficultyCounts: ItemAnalysisSummaryDto['difficultyCounts']
  discriminationCounts: ItemAnalysisSummaryDto['discriminationCounts']
}

// Menghitung Indeks Tingkat Kesukaran (P) dan Daya Pembeda (D) untuk seluruh butir soal pada satu asesmen.
// Kelompok Atas = 50% teratas & Kelompok Bawah = 50% terbawah berdasarkan total skor butir siswa
// (cocok untuk kelas kecil sekitar 20 siswa agar kelompok tidak kosong).
export function computeItemAnalysis(
  items: CalculatorItemInput[],
  scores: CalculatorScoreInput[],
): ComputedItemAnalysisResult {
  const validItemIds = new Set(items.map((item) => item.id))

  // Kumpulkan skor per siswa & per butir
  const studentTotals = new Map<string, number>()
  const scoresByItem = new Map<string, Map<string, number>>()

  for (const entry of scores) {
    if (!validItemIds.has(entry.analysisItemId)) continue
    if (!Number.isFinite(entry.score) || entry.score < 0) continue

    studentTotals.set(
      entry.studentId,
      (studentTotals.get(entry.studentId) ?? 0) + entry.score,
    )

    let itemMap = scoresByItem.get(entry.analysisItemId)
    if (!itemMap) {
      itemMap = new Map<string, number>()
      scoresByItem.set(entry.analysisItemId, itemMap)
    }
    itemMap.set(entry.studentId, entry.score)
  }

  // Urutkan peserta berdasarkan total skor tertinggi ke terendah (tie-breaker deterministik berdasarkan studentId)
  const rankedStudentIds = Array.from(studentTotals.entries())
    .sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1]
      return a[0].localeCompare(b[0])
    })
    .map(([studentId]) => studentId)

  const analyzedStudentCount = rankedStudentIds.length
  const groupSize = analyzedStudentCount >= 2 ? Math.floor(analyzedStudentCount / 2) : 0
  const upperGroupIds = groupSize > 0 ? rankedStudentIds.slice(0, groupSize) : []
  const lowerGroupIds =
    groupSize > 0 ? rankedStudentIds.slice(analyzedStudentCount - groupSize) : []

  const difficultyCounts: ItemAnalysisSummaryDto['difficultyCounts'] = {
    sukar: 0,
    sedang: 0,
    mudah: 0,
    belum_cukup_data: 0,
  }
  const discriminationCounts: ItemAnalysisSummaryDto['discriminationCounts'] = {
    sangat_jelek: 0,
    jelek: 0,
    cukup: 0,
    baik: 0,
    sangat_baik: 0,
    belum_cukup_data: 0,
  }

  const sortedItems = [...items].sort((a, b) => a.questionNumber - b.questionNumber)

  const analyzedItems: AnalyzedItemRowDto[] = sortedItems.map((item) => {
    const itemScores = scoresByItem.get(item.id)
    const respondentCount = itemScores ? itemScores.size : 0

    // Aman terhadap pembagian nol: butuh minimal 1 responden dan maxScore > 0
    let averageScore: number | null = null
    let difficultyIndex: number | null = null
    if (respondentCount > 0 && item.maxScore > 0 && itemScores) {
      let sum = 0
      for (const value of itemScores.values()) {
        sum += value
      }
      const rawAvg = sum / respondentCount
      const rawP = Math.max(0, Math.min(1, rawAvg / item.maxScore))
      averageScore = roundToTwo(rawAvg)
      difficultyIndex = roundToTwo(rawP)
    }

    const difficultyCategory = classifyDifficultyIndex(difficultyIndex)
    difficultyCounts[difficultyCategory] += 1

    // Daya Pembeda: rata-rata proporsi Kelompok Atas dikurangi rata-rata proporsi Kelompok Bawah
    let upperGroupAverage: number | null = null
    let lowerGroupAverage: number | null = null
    let discriminationIndex: number | null = null

    if (groupSize > 0 && item.maxScore > 0 && itemScores) {
      let upperSum = 0
      let upperCount = 0
      for (const sid of upperGroupIds) {
        const val = itemScores.get(sid)
        if (val !== undefined) {
          upperSum += val
          upperCount += 1
        }
      }

      let lowerSum = 0
      let lowerCount = 0
      for (const sid of lowerGroupIds) {
        const val = itemScores.get(sid)
        if (val !== undefined) {
          lowerSum += val
          lowerCount += 1
        }
      }

      if (upperCount > 0 && lowerCount > 0) {
        const upperAvg = upperSum / upperCount
        const lowerAvg = lowerSum / lowerCount
        const rawD = Math.max(-1, Math.min(1, upperAvg / item.maxScore - lowerAvg / item.maxScore))
        upperGroupAverage = roundToTwo(upperAvg)
        lowerGroupAverage = roundToTwo(lowerAvg)
        discriminationIndex = roundToTwo(rawD)
      }
    }

    const discriminationCategory = classifyDiscriminationIndex(discriminationIndex)
    discriminationCounts[discriminationCategory] += 1

    return {
      id: item.id,
      questionItemId: item.questionItemId,
      questionNumber: item.questionNumber,
      label: item.label,
      learningObjective: item.learningObjective,
      questionType: item.questionType,
      maxScore: roundToTwo(item.maxScore),
      respondentCount,
      averageScore,
      difficultyIndex,
      difficultyCategory,
      upperGroupAverage,
      lowerGroupAverage,
      discriminationIndex,
      discriminationCategory,
    }
  })

  return {
    analyzedItems,
    analyzedStudentCount,
    upperGroupSize: groupSize,
    lowerGroupSize: groupSize,
    difficultyCounts,
    discriminationCounts,
  }
}
