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

// Keputusan Project Owner: maksimal 4 MB per file (dapat diturunkan Admin menjadi 1–4 MB)
export const MIN_UPLOAD_FILE_SIZE_MB = 1
export const MAX_UPLOAD_FILE_SIZE_MB = 4
export const UPLOAD_MAX_SIZE_MB_OPTIONS = [1, 2, 3, 4] as const
export const MAX_MATERIAL_FILE_SIZE_BYTES = MAX_UPLOAD_FILE_SIZE_MB * 1024 * 1024
export const MAX_MATERIAL_FILE_SIZE_LABEL = `${MAX_UPLOAD_FILE_SIZE_MB} MB`

// Pilihan penyedia penyimpanan yang dapat dipilih Admin di halaman Pengaturan (tanpa kunci rahasia)
export const UPLOAD_PROVIDER_PREFERENCES = ['auto', 'supabase', 'r2'] as const
export type UploadProviderPreference = (typeof UPLOAD_PROVIDER_PREFERENCES)[number]

// Kelompok format file yang dapat dicentang Admin di Pengaturan Unggah File
export const UPLOAD_FORMAT_GROUP_KEYS = ['pdf', 'ppt', 'doc', 'image'] as const
export type UploadFormatGroupKey = (typeof UPLOAD_FORMAT_GROUP_KEYS)[number]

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

export interface UploadFormatGroupDefinition {
  key: UploadFormatGroupKey
  label: string
  shortLabel: string
  description: string
  extensions: ReadonlyArray<AllowedMaterialFileExtension>
}

export const UPLOAD_FORMAT_GROUPS: ReadonlyArray<UploadFormatGroupDefinition> = [
  {
    key: 'pdf',
    label: 'Dokumen PDF',
    shortLabel: 'PDF',
    description: 'Modul, bahan ajar, atau lembar kerja siap cetak (.pdf)',
    extensions: ['.pdf'],
  },
  {
    key: 'ppt',
    label: 'Presentasi PowerPoint',
    shortLabel: 'PPT/PPTX',
    description: 'Slide materi pembelajaran di kelas (.ppt, .pptx)',
    extensions: ['.ppt', '.pptx'],
  },
  {
    key: 'doc',
    label: 'Dokumen Word',
    shortLabel: 'DOC/DOCX',
    description: 'LKPD, panduan, atau perangkat ajar teks (.doc, .docx)',
    extensions: ['.doc', '.docx'],
  },
  {
    key: 'image',
    label: 'Gambar (JPG / PNG)',
    shortLabel: 'JPG/PNG',
    description: 'Infografis, bagan, atau foto pendukung materi (.jpg, .jpeg, .png)',
    extensions: ['.jpg', '.jpeg', '.png'],
  },
]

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

export function normalizeUploadFormatGroups(
  rawGroups: ReadonlyArray<string> | null | undefined,
): UploadFormatGroupKey[] {
  if (!rawGroups || rawGroups.length === 0) {
    return [...UPLOAD_FORMAT_GROUP_KEYS]
  }
  const allowedSet = new Set<string>(UPLOAD_FORMAT_GROUP_KEYS)
  const deduped: UploadFormatGroupKey[] = []
  for (const key of UPLOAD_FORMAT_GROUP_KEYS) {
    if (allowedSet.has(key) && rawGroups.includes(key)) {
      deduped.push(key)
    }
  }
  return deduped.length > 0 ? deduped : [...UPLOAD_FORMAT_GROUP_KEYS]
}

export function resolveExtensionsFromFormatGroups(
  groups: ReadonlyArray<UploadFormatGroupKey>,
): AllowedMaterialFileExtension[] {
  const result: AllowedMaterialFileExtension[] = []
  for (const def of UPLOAD_FORMAT_GROUPS) {
    if (groups.includes(def.key)) {
      for (const ext of def.extensions) {
        result.push(ext)
      }
    }
  }
  return result
}

export function buildAcceptAttrFromFormatGroups(
  groups: ReadonlyArray<UploadFormatGroupKey>,
): string {
  const extensions = resolveExtensionsFromFormatGroups(groups)
  const tokens = new Set<string>()
  for (const ext of extensions) {
    tokens.add(ext)
    for (const mime of ALLOWED_MATERIAL_MIME_BY_EXTENSION[ext]) {
      if (mime !== 'image/pjpeg') {
        tokens.add(mime)
      }
    }
  }
  return Array.from(tokens).join(',')
}

export function buildFormatsSummaryFromFormatGroups(
  groups: ReadonlyArray<UploadFormatGroupKey>,
): string {
  const labels = UPLOAD_FORMAT_GROUPS.filter((def) => groups.includes(def.key)).map(
    (def) => def.shortLabel,
  )
  return labels.join(', ')
}

export const ALLOWED_MATERIAL_ACCEPT_ATTR = buildAcceptAttrFromFormatGroups(
  UPLOAD_FORMAT_GROUP_KEYS,
)

export const ALLOWED_MATERIAL_FORMAT_SUMMARY = buildFormatsSummaryFromFormatGroups(
  UPLOAD_FORMAT_GROUP_KEYS,
)

export function formatMaterialFileSize(sizeBytes: number | null | undefined): string {
  if (!sizeBytes || sizeBytes <= 0) return ''
  if (sizeBytes < 1024) return `${sizeBytes} B`
  const kb = sizeBytes / 1024
  if (kb < 1024) return `${Math.round(kb)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(2).replace('.', ',')} MB`
}
