import { z } from 'zod'
import { MATERIAL_SOURCE_TYPES, MATERIAL_TYPES } from '@/shared/constants/material'
import { createTableSearchSchema } from './table-search'

// Memastikan hanya URL web aman (http/https) yang diterima untuk mencegah skema berbahaya seperti javascript: atau data:
export function sanitizeExternalHttpUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null
  const trimmed = rawUrl.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null
    }
    return parsed.toString()
  } catch {
    return null
  }
}

export const materialTypeSchema = z.enum(
  [
    MATERIAL_TYPES.PRESENTATION,
    MATERIAL_TYPES.PDF_MODULE,
    MATERIAL_TYPES.VIDEO_LINK,
    MATERIAL_TYPES.WORKSHEET,
  ],
  {
    error: 'Jenis materi ajar wajib dipilih',
  },
)

export const materialTypeFilterSchema = z
  .enum([
    'all',
    MATERIAL_TYPES.PRESENTATION,
    MATERIAL_TYPES.PDF_MODULE,
    MATERIAL_TYPES.VIDEO_LINK,
    MATERIAL_TYPES.WORKSHEET,
  ])
  .optional()
  .default('all')
  .catch('all')

export const materialSourceTypeSchema = z.enum(
  [MATERIAL_SOURCE_TYPES.LINK, MATERIAL_SOURCE_TYPES.FILE],
  {
    error: 'Sumber materi ajar wajib dipilih',
  },
)

export const externalHttpUrlSchema = z
  .string()
  .trim()
  .min(1, 'Tautan materi wajib diisi')
  .max(2000, 'Tautan materi maksimal 2000 karakter')
  .refine((val) => sanitizeExternalHttpUrl(val) !== null, {
    message: 'Tautan harus berupa alamat web yang valid (diawali http:// atau https://)',
  })

// Skema tambah & ubah materi ajar berbasis tautan online (dipakai di layar dan server)
export const teachingMaterialLinkPayloadSchema = z.object({
  subjectId: z.string().uuid('Mata pelajaran wajib dipilih'),
  title: z
    .string()
    .trim()
    .min(3, 'Judul materi minimal 3 karakter')
    .max(200, 'Judul materi maksimal 200 karakter'),
  type: materialTypeSchema,
  externalUrl: externalHttpUrlSchema,
  description: z
    .string()
    .trim()
    .max(1000, 'Keterangan maksimal 1000 karakter')
    .optional()
    .default(''),
})

export type TeachingMaterialLinkPayload = z.infer<typeof teachingMaterialLinkPayloadSchema>

// Skema validasi metadata saat guru mengunggah file atau memperbarui materi berbasis file (file fisiknya divalidasi di server)
export const teachingMaterialMetadataSchema = z.object({
  subjectId: z.string().uuid('Mata pelajaran wajib dipilih'),
  title: z
    .string()
    .trim()
    .min(3, 'Judul materi minimal 3 karakter')
    .max(200, 'Judul materi maksimal 200 karakter'),
  type: materialTypeSchema,
  description: z
    .string()
    .trim()
    .max(1000, 'Keterangan maksimal 1000 karakter')
    .optional()
    .default(''),
})

export type TeachingMaterialMetadataPayload = z.infer<typeof teachingMaterialMetadataSchema>

// Parameter URL untuk halaman Bank Materi Ajar (/bank-materi)
export const teachingMaterialSearchSchema = createTableSearchSchema({
  sortBy: 'createdAt',
  sortDir: 'desc',
  pageSize: 10,
}).extend({
  type: materialTypeFilterSchema,
  subjectId: z.string().optional().default('all').catch('all'),
  ownerFilter: z.enum(['all', 'mine']).optional().default('all').catch('all'),
})

export type TeachingMaterialSearchParams = z.infer<typeof teachingMaterialSearchSchema>
