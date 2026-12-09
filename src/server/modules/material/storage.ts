import { createHash, createHmac, randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { getDb } from '@/server/db/client'
import { schoolSettings } from '@/server/db/schema'
import {
  ALLOWED_MATERIAL_FILE_EXTENSIONS,
  ALLOWED_MATERIAL_FORMAT_SUMMARY,
  ALLOWED_MATERIAL_MIME_BY_EXTENSION,
  type AllowedMaterialFileExtension,
  buildAcceptAttrFromFormatGroups,
  buildFormatsSummaryFromFormatGroups,
  MAX_MATERIAL_FILE_SIZE_BYTES,
  MAX_MATERIAL_FILE_SIZE_LABEL,
  MAX_UPLOAD_FILE_SIZE_MB,
  MIN_UPLOAD_FILE_SIZE_MB,
  type MaterialStorageProvider,
  normalizeUploadFormatGroups,
  resolveExtensionsFromFormatGroups,
  type UploadFormatGroupKey,
  type UploadProviderPreference,
} from '@/shared/constants/material'
import type { MaterialStorageInfoDto } from '@/shared/types/material'
import type { UploadStorageStatusDto } from '@/shared/types/settings'

interface SupabaseStorageConfig {
  provider: 'supabase'
  baseUrl: string
  serviceRoleKey: string
  bucket: string
}

interface R2StorageConfig {
  provider: 'r2'
  accountId: string
  accessKeyId: string
  secretAccessKey: string
  bucket: string
}

type ResolvedStorageConfig = SupabaseStorageConfig | R2StorageConfig | { provider: 'none' }

const SAFE_R2_ACCOUNT_REGEX = /^[a-z0-9-]+$/i
const SAFE_R2_BUCKET_REGEX = /^[a-z0-9.-]+$/i

function normalizeSupabaseBaseUrl(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim()
  if (!trimmed) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null
    }
    return parsed.toString().replace(/\/+$/, '')
  } catch {
    return null
  }
}

function getSupabaseConfig(): SupabaseStorageConfig | null {
  const baseUrl = normalizeSupabaseBaseUrl(process.env.SUPABASE_URL)
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  const bucket = process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'materi-ajar'

  if (!baseUrl || !serviceRoleKey) {
    return null
  }

  return {
    provider: 'supabase',
    baseUrl,
    serviceRoleKey,
    bucket,
  }
}

function getR2Config(): R2StorageConfig | null {
  const accountId = process.env.R2_ACCOUNT_ID?.trim()
  const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim()
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim()
  const bucket = process.env.R2_BUCKET?.trim()

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    return null
  }

  if (!SAFE_R2_ACCOUNT_REGEX.test(accountId) || !SAFE_R2_BUCKET_REGEX.test(bucket)) {
    return null
  }

  return {
    provider: 'r2',
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
  }
}

// Menentukan penyedia penyimpanan file bawaan berdasarkan variabel lingkungan server
export function resolveActiveStorageConfig(): ResolvedStorageConfig {
  const explicitProvider = process.env.STORAGE_PROVIDER?.trim().toLowerCase() ?? ''

  if (explicitProvider === 'none') {
    return { provider: 'none' }
  }

  if (explicitProvider === 'supabase') {
    return getSupabaseConfig() ?? { provider: 'none' }
  }

  if (explicitProvider === 'r2') {
    return getR2Config() ?? { provider: 'none' }
  }

  // Jika STORAGE_PROVIDER belum diisi eksplisit, aktifkan otomatis bila salah satu konfigurasi sudah lengkap
  const supabase = getSupabaseConfig()
  if (supabase) return supabase

  const r2 = getR2Config()
  if (r2) return r2

  return { provider: 'none' }
}

export interface ServerStorageCapabilities {
  supabaseConfigured: boolean
  r2Configured: boolean
  envDefaultProvider: MaterialStorageProvider
}

export function getServerStorageCapabilities(): ServerStorageCapabilities {
  return {
    supabaseConfigured: Boolean(getSupabaseConfig()),
    r2Configured: Boolean(getR2Config()),
    envDefaultProvider: resolveActiveStorageConfig().provider,
  }
}

export interface StoredUploadPolicyRow {
  uploadEnabled: boolean | null
  uploadProvider: string | null
  uploadMaxSizeMb: number | null
  uploadAllowedFormats: string[] | null
}

// Fungsi murni penggabungan kebijakan Admin di database + kesiapan penyedia di server (env)
export function evaluateUploadPolicy(
  policy: StoredUploadPolicyRow | null | undefined,
  capabilities: ServerStorageCapabilities = getServerStorageCapabilities(),
): {
  storageInfo: MaterialStorageInfoDto
  status: UploadStorageStatusDto
} {
  const disabledByAdmin = policy?.uploadEnabled === false
  const rawProvider = policy?.uploadProvider
  const providerPreference: UploadProviderPreference =
    rawProvider === 'supabase' || rawProvider === 'r2' || rawProvider === 'auto'
      ? rawProvider
      : 'auto'

  let effectiveProvider: MaterialStorageProvider = 'none'
  if (!disabledByAdmin) {
    if (providerPreference === 'supabase') {
      effectiveProvider = capabilities.supabaseConfigured ? 'supabase' : 'none'
    } else if (providerPreference === 'r2') {
      effectiveProvider = capabilities.r2Configured ? 'r2' : 'none'
    } else {
      effectiveProvider = capabilities.envDefaultProvider
    }
  }

  const rawMaxMb =
    typeof policy?.uploadMaxSizeMb === 'number' && Number.isInteger(policy.uploadMaxSizeMb)
      ? policy.uploadMaxSizeMb
      : MAX_UPLOAD_FILE_SIZE_MB
  const effectiveMaxSizeMb = Math.min(
    MAX_UPLOAD_FILE_SIZE_MB,
    Math.max(MIN_UPLOAD_FILE_SIZE_MB, rawMaxMb),
  )

  const effectiveAllowedFormats: UploadFormatGroupKey[] = normalizeUploadFormatGroups(
    policy?.uploadAllowedFormats,
  )
  const allowedExtensions = resolveExtensionsFromFormatGroups(effectiveAllowedFormats)
  const allowedAcceptAttr = buildAcceptAttrFromFormatGroups(effectiveAllowedFormats)
  const allowedFormatsLabel = buildFormatsSummaryFromFormatGroups(effectiveAllowedFormats)
  const fileUploadEnabled = !disabledByAdmin && effectiveProvider !== 'none'

  return {
    storageInfo: {
      activeProvider: effectiveProvider,
      fileUploadEnabled,
      disabledByAdmin,
      maxFileSizeBytes: effectiveMaxSizeMb * 1024 * 1024,
      maxFileSizeLabel: `${effectiveMaxSizeMb} MB`,
      allowedFormatGroups: effectiveAllowedFormats,
      allowedExtensions,
      allowedAcceptAttr,
      allowedFormatsLabel,
    },
    status: {
      supabaseConfigured: capabilities.supabaseConfigured,
      r2Configured: capabilities.r2Configured,
      envDefaultProvider: capabilities.envDefaultProvider,
      effectiveProvider,
      effectiveUploadEnabled: fileUploadEnabled,
      effectiveMaxSizeMb,
      effectiveAllowedFormats,
    },
  }
}

async function loadStoredUploadPolicy(): Promise<StoredUploadPolicyRow | null> {
  try {
    const db = getDb()
    const rows = await db
      .select({
        uploadEnabled: schoolSettings.uploadEnabled,
        uploadProvider: schoolSettings.uploadProvider,
        uploadMaxSizeMb: schoolSettings.uploadMaxSizeMb,
        uploadAllowedFormats: schoolSettings.uploadAllowedFormats,
      })
      .from(schoolSettings)
      .where(eq(schoolSettings.id, 1))
      .limit(1)
    return rows[0] ?? null
  } catch {
    return null
  }
}

// Membaca kebijakan unggah efektif (gabungan pengaturan Admin di DB & kesiapan penyedia server)
export async function getMaterialStorageInfo(): Promise<MaterialStorageInfoDto> {
  const policy = await loadStoredUploadPolicy()
  return evaluateUploadPolicy(policy).storageInfo
}

export function buildUploadStorageStatus(
  policy: StoredUploadPolicyRow | null | undefined,
): UploadStorageStatusDto {
  return evaluateUploadPolicy(policy).status
}

function resolveConcreteStorageConfig(
  provider: MaterialStorageProvider,
): SupabaseStorageConfig | R2StorageConfig | null {
  if (provider === 'supabase') return getSupabaseConfig()
  if (provider === 'r2') return getR2Config()
  return null
}

export interface ValidatedMaterialFile {
  bytes: Uint8Array
  extension: AllowedMaterialFileExtension
  mimeType: string
  safeFileName: string
  sizeBytes: number
}

export type MaterialFileValidationResult =
  | { ok: true; file: ValidatedMaterialFile }
  | { ok: false; code: 'INVALID_FILE_TYPE' | 'FILE_TOO_LARGE' | 'EMPTY_FILE'; message: string }

function getLowercaseExtension(filename: string): string {
  const trimmed = filename.trim()
  const lastDot = trimmed.lastIndexOf('.')
  if (lastDot < 0) return ''
  return trimmed.slice(lastDot).toLowerCase()
}

export function sanitizeDisplayFileName(rawName: string): string {
  const baseName = rawName.split(/[/\\]/).pop() ?? 'materi'
  const cleaned = Array.from(baseName)
    .filter((char) => {
      const code = char.charCodeAt(0)
      return code >= 32 && code !== 127 && char !== '"' && char !== "'"
    })
    .join('')
    .trim()
    .slice(0, 180)
  return cleaned || 'materi'
}

function startsWithBytes(bytes: Uint8Array, signature: ReadonlyArray<number>): boolean {
  if (bytes.length < signature.length) return false
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[i] !== signature[i]) return false
  }
  return true
}

// Memverifikasi magic bytes isi file agar ekstensi palsu (misalnya .html/.exe diganti menjadi .pdf) selalu ditolak di server
export function validateMaterialFileSignature(
  bytes: Uint8Array,
  extension: AllowedMaterialFileExtension,
): boolean {
  switch (extension) {
    case '.pdf':
      // %PDF-
      return startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])
    case '.png':
      // \x89PNG\r\n\x1a\n
      return startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    case '.jpg':
    case '.jpeg':
      // FF D8 FF
      return startsWithBytes(bytes, [0xff, 0xd8, 0xff])
    case '.pptx':
    case '.docx':
      // PK\x03\x04 (arsip OOXML berbasis ZIP)
      return startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04])
    case '.ppt':
    case '.doc':
      // D0 CF 11 E0 A1 B1 1A E1 (dokumen biner OLE2)
      return startsWithBytes(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
    default:
      return false
  }
}

export interface UploadValidationPolicy {
  maxFileSizeBytes: number
  maxFileSizeLabel: string
  allowedExtensions: ReadonlyArray<AllowedMaterialFileExtension>
  allowedFormatsLabel: string
}

// Validasi ukuran, ekstensi, tipe MIME, dan isi file di server sesuai kebijakan unggah Admin
export async function validateUploadedMaterialFile(
  file: File,
  policy?: UploadValidationPolicy,
): Promise<MaterialFileValidationResult> {
  const maxBytes = policy?.maxFileSizeBytes ?? MAX_MATERIAL_FILE_SIZE_BYTES
  const maxLabel = policy?.maxFileSizeLabel ?? MAX_MATERIAL_FILE_SIZE_LABEL
  const allowedExtensions = policy?.allowedExtensions ?? ALLOWED_MATERIAL_FILE_EXTENSIONS
  const allowedLabel = policy?.allowedFormatsLabel ?? ALLOWED_MATERIAL_FORMAT_SUMMARY

  if (file.size <= 0) {
    return {
      ok: false,
      code: 'EMPTY_FILE',
      message: 'File yang diunggah kosong. Pilih file yang valid.',
    }
  }

  if (file.size > maxBytes) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: `Ukuran file melebihi batas maksimal ${maxLabel}.`,
    }
  }

  const ext = getLowercaseExtension(file.name)
  if (!allowedExtensions.includes(ext as AllowedMaterialFileExtension)) {
    return {
      ok: false,
      code: 'INVALID_FILE_TYPE',
      message: `Jenis file tidak diizinkan. Format yang diizinkan saat ini: ${allowedLabel}.`,
    }
  }

  const allowedExtension = ext as AllowedMaterialFileExtension
  const allowedMimes = ALLOWED_MATERIAL_MIME_BY_EXTENSION[allowedExtension]
  const rawMime = file.type.trim().toLowerCase()

  if (rawMime && rawMime !== 'application/octet-stream' && !allowedMimes.includes(rawMime)) {
    return {
      ok: false,
      code: 'INVALID_FILE_TYPE',
      message: `Tipe file (${rawMime}) tidak sesuai dengan format ${allowedLabel}.`,
    }
  }

  const arrayBuffer = await file.arrayBuffer()
  const bytes = new Uint8Array(arrayBuffer)

  if (bytes.byteLength <= 0) {
    return {
      ok: false,
      code: 'EMPTY_FILE',
      message: 'File yang diunggah kosong.',
    }
  }

  if (bytes.byteLength > maxBytes) {
    return {
      ok: false,
      code: 'FILE_TOO_LARGE',
      message: `Ukuran file melebihi batas maksimal ${maxLabel}.`,
    }
  }

  if (!validateMaterialFileSignature(bytes, allowedExtension)) {
    return {
      ok: false,
      code: 'INVALID_FILE_TYPE',
      message: `Isi file tidak cocok dengan format ${allowedExtension.toUpperCase()}. Pastikan file asli bertipe ${allowedLabel}.`,
    }
  }

  return {
    ok: true,
    file: {
      bytes,
      extension: allowedExtension,
      mimeType: allowedMimes[0],
      safeFileName: sanitizeDisplayFileName(file.name),
      sizeBytes: bytes.byteLength,
    },
  }
}

function buildStorageObjectKey(
  teacherId: string,
  extension: AllowedMaterialFileExtension,
  folderPrefix = 'materi-ajar',
): string {
  const safeTeacherSegment = teacherId.replace(/[^a-zA-Z0-9_-]/g, '') || 'guru'
  const safeFolder = folderPrefix.replace(/[^a-zA-Z0-9_-]/g, '') || 'materi-ajar'
  return `${safeFolder}/${safeTeacherSegment}/${randomUUID()}${extension}`
}

function encodeObjectPath(objectKey: string): string {
  return objectKey
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

// ============================================================================
// Implementasi AWS Signature V4 (Node crypto bawaan) untuk Cloudflare R2
// ============================================================================
function sha256Hex(data: string | Uint8Array): string {
  return createHash('sha256').update(data).digest('hex')
}

function hmacSha256(key: string | Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest()
}

export function buildR2SignedHeaders(params: {
  method: 'GET' | 'PUT' | 'DELETE'
  config: R2StorageConfig
  objectKey: string
  payload: Uint8Array
  contentType?: string
  now?: Date
}): { url: string; headers: Record<string, string> } {
  const now = params.now ?? new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const region = 'auto'
  const service = 's3'

  const host = `${params.config.accountId}.r2.cloudflarestorage.com`
  const canonicalUri = `/${encodeURIComponent(params.config.bucket)}/${encodeObjectPath(params.objectKey)}`
  const payloadHash = sha256Hex(params.payload)

  const headerEntries: Array<[string, string]> = [
    ['host', host],
    ['x-amz-content-sha256', payloadHash],
    ['x-amz-date', amzDate],
  ]
  if (params.contentType) {
    headerEntries.push(['content-type', params.contentType])
  }
  headerEntries.sort((a, b) => a[0].localeCompare(b[0]))

  const canonicalHeaders = headerEntries.map(([k, v]) => `${k}:${v}\n`).join('')
  const signedHeaders = headerEntries.map(([k]) => k).join(';')
  const canonicalRequest = [
    params.method,
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n')

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n')

  const kDate = hmacSha256(`AWS4${params.config.secretAccessKey}`, dateStamp)
  const kRegion = hmacSha256(kDate, region)
  const kService = hmacSha256(kRegion, service)
  const kSigning = hmacSha256(kService, 'aws4_request')
  const signature = createHmac('sha256', kSigning).update(stringToSign).digest('hex')

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${params.config.accessKeyId}/${credentialScope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`

  const headers: Record<string, string> = {
    Authorization: authorization,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  }
  if (params.contentType) {
    headers['Content-Type'] = params.contentType
  }

  return {
    url: `https://${host}${canonicalUri}`,
    headers,
  }
}

export async function uploadMaterialObject(params: {
  teacherId: string
  file: ValidatedMaterialFile
  folderPrefix?: string
  targetProvider?: MaterialStorageProvider
}): Promise<{ storageProvider: 'supabase' | 'r2'; storageKey: string }> {
  const effectiveProvider =
    params.targetProvider ?? (await getMaterialStorageInfo()).activeProvider
  const config = resolveConcreteStorageConfig(effectiveProvider)
  if (!config) {
    throw new Error('STORAGE_NOT_CONFIGURED')
  }

  const objectKey = buildStorageObjectKey(
    params.teacherId,
    params.file.extension,
    params.folderPrefix,
  )

  if (config.provider === 'supabase') {
    const endpoint = `${config.baseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeObjectPath(objectKey)}`
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.serviceRoleKey}`,
        apikey: config.serviceRoleKey,
        'Content-Type': params.file.mimeType,
        'x-upsert': 'false',
      },
      body: Buffer.from(params.file.bytes),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => '')
      throw new Error(`Gagal mengunggah file ke Supabase Storage (${response.status}): ${errorText}`)
    }

    return { storageProvider: 'supabase', storageKey: objectKey }
  }

  const signed = buildR2SignedHeaders({
    method: 'PUT',
    config,
    objectKey,
    payload: params.file.bytes,
    contentType: params.file.mimeType,
  })

  const response = await fetch(signed.url, {
    method: 'PUT',
    headers: signed.headers,
    body: Buffer.from(params.file.bytes),
  })

  if (!response.ok) {
    const errorText = await response.text().catch(() => '')
    throw new Error(`Gagal mengunggah file ke Cloudflare R2 (${response.status}): ${errorText}`)
  }

  return { storageProvider: 'r2', storageKey: objectKey }
}

export async function downloadMaterialObject(params: {
  storageProvider: string
  storageKey: string
}): Promise<{ bytes: Uint8Array; contentType: string | null } | null> {
  if (params.storageProvider === 'supabase') {
    const config = getSupabaseConfig()
    if (!config) return null

    const endpoint = `${config.baseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeObjectPath(params.storageKey)}`
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${config.serviceRoleKey}`,
        apikey: config.serviceRoleKey,
      },
    })

    if (!response.ok) return null
    const buf = await response.arrayBuffer()
    return {
      bytes: new Uint8Array(buf),
      contentType: response.headers.get('content-type'),
    }
  }

  if (params.storageProvider === 'r2') {
    const config = getR2Config()
    if (!config) return null

    const signed = buildR2SignedHeaders({
      method: 'GET',
      config,
      objectKey: params.storageKey,
      payload: new Uint8Array(0),
    })

    const response = await fetch(signed.url, {
      method: 'GET',
      headers: signed.headers,
    })

    if (!response.ok) return null
    const buf = await response.arrayBuffer()
    return {
      bytes: new Uint8Array(buf),
      contentType: response.headers.get('content-type'),
    }
  }

  return null
}

export async function deleteMaterialObjectBestEffort(params: {
  storageProvider: string | null | undefined
  storageKey: string | null | undefined
}): Promise<void> {
  if (!params.storageProvider || !params.storageKey) return

  try {
    if (params.storageProvider === 'supabase') {
      const config = getSupabaseConfig()
      if (!config) return
      const endpoint = `${config.baseUrl}/storage/v1/object/${encodeURIComponent(config.bucket)}/${encodeObjectPath(params.storageKey)}`
      await fetch(endpoint, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${config.serviceRoleKey}`,
          apikey: config.serviceRoleKey,
        },
      })
      return
    }

    if (params.storageProvider === 'r2') {
      const config = getR2Config()
      if (!config) return
      const signed = buildR2SignedHeaders({
        method: 'DELETE',
        config,
        objectKey: params.storageKey,
        payload: new Uint8Array(0),
      })
      await fetch(signed.url, {
        method: 'DELETE',
        headers: signed.headers,
      })
    }
  } catch {
    // Penghapusan objek lama di penyimpanan eksternal bersifat best-effort agar transaksi database tetap bersih
  }
}
