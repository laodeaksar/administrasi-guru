// Konstanta bersama untuk fitur Bank Materi Ajar (Tahap 2 Aktif)

export const MATERIAL_TYPES = {
  PRESENTATION: 'presentasi',
  PDF_MODULE: 'modul_pdf',
  VIDEO_LINK: 'tautan_video',
  WORKSHEET: 'lkpd',
} as const

export type TeachingMaterialType = (typeof MATERIAL_TYPES)[keyof typeof MATERIAL_TYPES]

export const MATERIAL_TYPE_LABELS: Record<TeachingMaterialType, string> = {
  presentasi: 'Presentasi',
  modul_pdf: 'Modul PDF',
  tautan_video: 'Tautan Video',
  lkpd: 'LKPD',
}

export const MATERIAL_TYPE_OPTIONS = [
  { value: MATERIAL_TYPES.PRESENTATION, label: 'Presentasi' },
  { value: MATERIAL_TYPES.PDF_MODULE, label: 'Modul PDF' },
  { value: MATERIAL_TYPES.VIDEO_LINK, label: 'Tautan Video' },
  { value: MATERIAL_TYPES.WORKSHEET, label: 'LKPD' },
] as const

export const MATERIAL_TYPE_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Jenis' },
  ...MATERIAL_TYPE_OPTIONS,
] as const

export const MATERIAL_SOURCE_TYPES = {
  LINK: 'tautan',
  FILE: 'file',
} as const

export type MaterialSourceType = (typeof MATERIAL_SOURCE_TYPES)[keyof typeof MATERIAL_SOURCE_TYPES]

export const MATERIAL_SOURCE_LABELS: Record<MaterialSourceType, string> = {
  tautan: 'Tautan Online',
  file: 'Unggah File',
}

export type MaterialStorageProvider = 'none' | 'supabase' | 'r2'

export const MATERIAL_STORAGE_PROVIDER_LABELS: Record<MaterialStorageProvider, string> = {
  none: 'Hanya Tautan Online (Penyimpanan file belum diaktifkan)',
  supabase: 'Supabase Storage (Paket Gratis)',
  r2: 'Cloudflare R2 (Paket Gratis)',
}

// Keputusan Project Owner: maksimal 4 MB per file
export const MAX_MATERIAL_FILE_SIZE_BYTES = 4 * 1024 * 1024
export const MAX_MATERIAL_FILE_SIZE_LABEL = '4 MB'

// Keputusan Project Owner: PDF, PPT/PPTX, DOC/DOCX, dan gambar JPG/PNG
export const ALLOWED_MATERIAL_FILE_EXTENSIONS = [
  '.pdf',
  '.ppt',
  '.pptx',
  '.doc',
  '.docx',
  '.jpg',
  '.jpeg',
  '.png',
] as const

export type AllowedMaterialFileExtension = (typeof ALLOWED_MATERIAL_FILE_EXTENSIONS)[number]

export const ALLOWED_MATERIAL_MIME_BY_EXTENSION: Record<
  AllowedMaterialFileExtension,
  ReadonlyArray<string>
> = {
  '.pdf': ['application/pdf'],
  '.ppt': ['application/vnd.ms-powerpoint'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.jpg': ['image/jpeg', 'image/pjpeg'],
  '.jpeg': ['image/jpeg', 'image/pjpeg'],
  '.png': ['image/png'],
}

export const ALLOWED_MATERIAL_ACCEPT_ATTR =
  '.pdf,.ppt,.pptx,.doc,.docx,.jpg,.jpeg,.png,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png'

export const ALLOWED_MATERIAL_FORMAT_SUMMARY = 'PDF, PPT/PPTX, DOC/DOCX, JPG/PNG'

export function formatMaterialFileSize(sizeBytes: number | null | undefined): string {
  if (!sizeBytes || sizeBytes <= 0) return ''
  if (sizeBytes < 1024) return `${sizeBytes} B`
  const kb = sizeBytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(2).replace('.', ',')} MB`
}
