import type { SchoolDaysPerWeek } from '@/shared/constants/calendar'
import type {
  MaterialStorageProvider,
  UploadFormatGroupKey,
  UploadProviderPreference,
} from '@/shared/constants/material'

// Tipe data bersama untuk fitur pengaturan sekolah dan tahun ajaran

export type RemedialRule = 'ganti_nilai_awal' | 'batas_maksimal'
export type AcademicSemester = 'ganjil' | 'genap'

export interface UploadStorageStatusDto {
  supabaseConfigured: boolean
  r2Configured: boolean
  envDefaultProvider: MaterialStorageProvider
  effectiveProvider: MaterialStorageProvider
  effectiveUploadEnabled: boolean
  effectiveMaxSizeMb: number
  effectiveAllowedFormats: UploadFormatGroupKey[]
}

export interface SchoolDaysImpactSummaryDto {
  activeAcademicYearLabel: string | null
  saturdayScheduleCount: number
}

export interface SchoolSettingsDto {
  schoolName: string | null
  educationLevel: string | null
  schoolDaysPerWeek: SchoolDaysPerWeek
  schoolDaysImpact?: SchoolDaysImpactSummaryDto
  minScore: number | null
  maxScore: number | null
  passingGrade: number | null
  enrichmentThreshold: number | null
  remedialRule: RemedialRule | null
  remedialMaxScore: number | null
  sickCountsAsPresent: boolean | null
  excusedCountsAsPresent: boolean | null
  uploadEnabled: boolean | null
  uploadProvider: UploadProviderPreference | null
  uploadMaxSizeMb: number | null
  uploadAllowedFormats: UploadFormatGroupKey[] | null
  uploadStorageStatus?: UploadStorageStatusDto
  updatedAt: string | null
}

export interface AcademicYearDto {
  id: string
  name: string
  semester: AcademicSemester
  startDate: string | null
  endDate: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface AcademicYearListResponse {
  items: AcademicYearDto[]
  total: number
  activeYearId: string | null
}
