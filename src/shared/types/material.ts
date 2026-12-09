import type {
  AllowedMaterialFileExtension,
  MaterialSourceType,
  MaterialStorageProvider,
  TeachingMaterialType,
  UploadFormatGroupKey,
} from '@/shared/constants/material'

// Tipe data bersama untuk fitur Bank Materi Ajar

export interface MaterialSubjectOptionDto {
  id: string
  code: string
  name: string
  label: string
}

export interface MaterialStorageInfoDto {
  activeProvider: MaterialStorageProvider
  fileUploadEnabled: boolean
  disabledByAdmin: boolean
  maxFileSizeBytes: number
  maxFileSizeLabel: string
  allowedFormatGroups: UploadFormatGroupKey[]
  allowedExtensions: AllowedMaterialFileExtension[]
  allowedAcceptAttr: string
  allowedFormatsLabel: string
}

export interface TeachingMaterialDto {
  id: string
  teacherId: string
  teacherName: string
  isOwner: boolean
  subjectId: string
  subjectCode: string
  subjectName: string
  title: string
  type: TeachingMaterialType
  sourceType: MaterialSourceType
  externalUrl: string | null
  fileName: string | null
  fileMimeType: string | null
  fileSizeBytes: number | null
  storageProvider: string | null
  description: string | null
  createdAt: string
  updatedAt: string
}

export interface MaterialOptionsResponse {
  subjects: MaterialSubjectOptionDto[]
  storageInfo: MaterialStorageInfoDto
}

export interface TeachingMaterialListResponse {
  items: TeachingMaterialDto[]
  total: number
  storageInfo: MaterialStorageInfoDto
}
