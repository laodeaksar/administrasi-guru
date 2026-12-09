import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import { subjects, teachingMaterials, users } from '@/server/db/schema'
import {
  deleteMaterialObjectBestEffort,
  downloadMaterialObject,
  getMaterialStorageInfo,
  sanitizeDisplayFileName,
  uploadMaterialObject,
  validateUploadedMaterialFile,
} from '@/server/modules/material/storage'
import { MATERIAL_SOURCE_TYPES } from '@/shared/constants/material'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  sanitizeExternalHttpUrl,
  type TeachingMaterialLinkPayload,
  type TeachingMaterialMetadataPayload,
  type TeachingMaterialSearchParams,
} from '@/shared/schemas/material'
import type { AuthUser } from '@/shared/types/auth'
import type {
  MaterialOptionsResponse,
  TeachingMaterialDto,
  TeachingMaterialListResponse,
} from '@/shared/types/material'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

export type MaterialServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404 | 502 | 503; code: string; message: string }

function mapMaterialRow(
  row: {
    id: string
    teacherId: string
    teacherName: string
    subjectId: string
    subjectCode: string
    subjectName: string
    title: string
    type: TeachingMaterialDto['type']
    sourceType: TeachingMaterialDto['sourceType']
    externalUrl: string | null
    fileName: string | null
    fileMimeType: string | null
    fileSizeBytes: number | null
    storageProvider: string | null
    description: string | null
    createdAt: Date
    updatedAt: Date
  },
  currentUserId: string,
): TeachingMaterialDto {
  return {
    id: row.id,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    isOwner: row.teacherId === currentUserId,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    title: row.title,
    type: row.type,
    sourceType: row.sourceType,
    externalUrl: row.externalUrl ?? null,
    fileName: row.fileName ?? null,
    fileMimeType: row.fileMimeType ?? null,
    fileSizeBytes: row.fileSizeBytes ?? null,
    storageProvider: row.storageProvider ?? null,
    description: row.description ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

// Mengambil daftar mata pelajaran dan status penyedia penyimpanan file (Guru, Kepsek, dan Siswa)
export async function getMaterialOptions(): Promise<MaterialOptionsResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const subjectRows = await db
    .select({
      id: subjects.id,
      code: subjects.code,
      name: subjects.name,
    })
    .from(subjects)
    .orderBy(asc(subjects.name), asc(subjects.code))

  const storageInfo = await getMaterialStorageInfo()

  return {
    subjects: subjectRows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      label: `${row.name} (${row.code})`,
    })),
    storageInfo,
  }
}

// Mengambil daftar materi ajar dengan pencarian, filter jenis & mata pelajaran, dan pagination di server
export async function listTeachingMaterials(
  params: TeachingMaterialSearchParams,
  user: AuthUser,
): Promise<TeachingMaterialListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const conditions = []

  if (params.type !== 'all') {
    conditions.push(eq(teachingMaterials.type, params.type))
  }

  if (params.subjectId !== 'all' && isUuid(params.subjectId)) {
    conditions.push(eq(teachingMaterials.subjectId, params.subjectId))
  }

  if (user.role === USER_ROLES.TEACHER && params.ownerFilter === 'mine') {
    conditions.push(eq(teachingMaterials.teacherId, user.id))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchCondition = or(
      ilike(teachingMaterials.title, pattern),
      ilike(teachingMaterials.description, pattern),
      ilike(teachingMaterials.fileName, pattern),
      ilike(subjects.name, pattern),
      ilike(subjects.code, pattern),
      ilike(users.name, pattern),
    )
    if (searchCondition) {
      conditions.push(searchCondition)
    }
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'title':
        return [sortOrder(teachingMaterials.title), desc(teachingMaterials.createdAt)]
      case 'type':
        return [sortOrder(teachingMaterials.type), desc(teachingMaterials.createdAt)]
      case 'subjectName':
        return [sortOrder(subjects.name), desc(teachingMaterials.createdAt)]
      case 'teacherName':
        return [sortOrder(users.name), desc(teachingMaterials.createdAt)]
      case 'createdAt':
      default:
        return [sortOrder(teachingMaterials.createdAt), asc(teachingMaterials.title)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(teachingMaterials)
      .innerJoin(subjects, eq(teachingMaterials.subjectId, subjects.id))
      .innerJoin(users, eq(teachingMaterials.teacherId, users.id))
      .where(whereClause),
    db
      .select({
        id: teachingMaterials.id,
        teacherId: teachingMaterials.teacherId,
        teacherName: users.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        title: teachingMaterials.title,
        type: teachingMaterials.type,
        sourceType: teachingMaterials.sourceType,
        externalUrl: teachingMaterials.externalUrl,
        fileName: teachingMaterials.fileName,
        fileMimeType: teachingMaterials.fileMimeType,
        fileSizeBytes: teachingMaterials.fileSizeBytes,
        storageProvider: teachingMaterials.storageProvider,
        description: teachingMaterials.description,
        createdAt: teachingMaterials.createdAt,
        updatedAt: teachingMaterials.updatedAt,
      })
      .from(teachingMaterials)
      .innerJoin(subjects, eq(teachingMaterials.subjectId, subjects.id))
      .innerJoin(users, eq(teachingMaterials.teacherId, users.id))
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const storageInfo = await getMaterialStorageInfo()

  return {
    items: rows.map((row) => mapMaterialRow(row, user.id)),
    total: countRows[0]?.total ?? 0,
    storageInfo,
  }
}

async function verifySubjectExists(subjectId: string): Promise<boolean> {
  const db = getDb()
  const rows = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.id, subjectId))
    .limit(1)
  return Boolean(rows[0])
}

// Menambah materi ajar berbasis tautan online (khusus Guru)
export async function createTeachingMaterialFromLink(
  input: TeachingMaterialLinkPayload,
  user: AuthUser,
): Promise<MaterialServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  if (!(await verifySubjectExists(input.subjectId))) {
    return {
      ok: false,
      status: 400,
      code: 'SUBJECT_NOT_FOUND',
      message: 'Mata pelajaran yang dipilih tidak ditemukan.',
    }
  }

  const safeUrl = sanitizeExternalHttpUrl(input.externalUrl)
  if (!safeUrl) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_URL',
      message: 'Tautan materi harus berupa alamat web http:// atau https:// yang valid.',
    }
  }

  const inserted = await db
    .insert(teachingMaterials)
    .values({
      teacherId: user.id,
      subjectId: input.subjectId,
      title: input.title,
      type: input.type,
      sourceType: MATERIAL_SOURCE_TYPES.LINK,
      externalUrl: safeUrl,
      description: input.description.trim() || null,
    })
    .returning({ id: teachingMaterials.id })

  return {
    ok: true,
    data: {
      id: inserted[0].id,
      message: 'Materi ajar berupa tautan berhasil disimpan.',
    },
  }
}

// Menambah materi ajar dengan unggahan file fisik ke Supabase Storage atau Cloudflare R2 (khusus Guru)
export async function createTeachingMaterialFromFile(
  params: {
    metadata: TeachingMaterialMetadataPayload
    file: File
  },
  user: AuthUser,
): Promise<MaterialServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const storageInfo = await getMaterialStorageInfo()
  if (!storageInfo.fileUploadEnabled) {
    return {
      ok: false,
      status: 503,
      code: storageInfo.disabledByAdmin ? 'UPLOAD_DISABLED' : 'STORAGE_NOT_CONFIGURED',
      message: storageInfo.disabledByAdmin
        ? 'Fitur unggah file baru sedang dinonaktifkan oleh Admin sekolah. Silakan gunakan mode Tautan Online.'
        : 'Penyimpanan file (Supabase Storage atau Cloudflare R2) belum diaktifkan di pengaturan server. Gunakan mode Tautan Online atau hubungi Admin sekolah.',
    }
  }

  if (!(await verifySubjectExists(params.metadata.subjectId))) {
    return {
      ok: false,
      status: 400,
      code: 'SUBJECT_NOT_FOUND',
      message: 'Mata pelajaran yang dipilih tidak ditemukan.',
    }
  }

  const validated = await validateUploadedMaterialFile(params.file, storageInfo)
  if (!validated.ok) {
    return {
      ok: false,
      status: 400,
      code: validated.code,
      message: validated.message,
    }
  }

  let uploaded: { storageProvider: 'supabase' | 'r2'; storageKey: string }
  try {
    uploaded = await uploadMaterialObject({
      teacherId: user.id,
      file: validated.file,
      targetProvider: storageInfo.activeProvider,
    })
  } catch (err) {
    return {
      ok: false,
      status: 502,
      code: 'STORAGE_UPLOAD_FAILED',
      message:
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah file materi ke penyimpanan eksternal.',
    }
  }

  try {
    const inserted = await db
      .insert(teachingMaterials)
      .values({
        teacherId: user.id,
        subjectId: params.metadata.subjectId,
        title: params.metadata.title,
        type: params.metadata.type,
        sourceType: MATERIAL_SOURCE_TYPES.FILE,
        externalUrl: null,
        storageProvider: uploaded.storageProvider,
        storageKey: uploaded.storageKey,
        fileName: validated.file.safeFileName,
        fileMimeType: validated.file.mimeType,
        fileSizeBytes: validated.file.sizeBytes,
        description: params.metadata.description.trim() || null,
      })
      .returning({ id: teachingMaterials.id })

    return {
      ok: true,
      data: {
        id: inserted[0].id,
        message: 'File materi ajar berhasil diunggah dan disimpan.',
      },
    }
  } catch (err) {
    await deleteMaterialObjectBestEffort({
      storageProvider: uploaded.storageProvider,
      storageKey: uploaded.storageKey,
    })
    throw err
  }
}

// Mengubah materi ajar menjadi atau tetap berbasis tautan online (hanya Guru pemilik)
export async function updateTeachingMaterialFromLink(
  id: string,
  input: TeachingMaterialLinkPayload,
  user: AuthUser,
): Promise<MaterialServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select()
    .from(teachingMaterials)
    .where(eq(teachingMaterials.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Materi ajar tidak ditemukan.',
    }
  }

  // Pemeriksaan kepemilikan wajib di server: guru lain dilarang mengubah materi milik guru ini
  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak mengubah materi ajar milik guru lain.',
    }
  }

  if (!(await verifySubjectExists(input.subjectId))) {
    return {
      ok: false,
      status: 400,
      code: 'SUBJECT_NOT_FOUND',
      message: 'Mata pelajaran yang dipilih tidak ditemukan.',
    }
  }

  const safeUrl = sanitizeExternalHttpUrl(input.externalUrl)
  if (!safeUrl) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_URL',
      message: 'Tautan materi harus berupa alamat web http:// atau https:// yang valid.',
    }
  }

  await db
    .update(teachingMaterials)
    .set({
      subjectId: input.subjectId,
      title: input.title,
      type: input.type,
      sourceType: MATERIAL_SOURCE_TYPES.LINK,
      externalUrl: safeUrl,
      storageProvider: null,
      storageKey: null,
      fileName: null,
      fileMimeType: null,
      fileSizeBytes: null,
      description: input.description.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(teachingMaterials.id, id))

  if (existing.sourceType === MATERIAL_SOURCE_TYPES.FILE && existing.storageKey) {
    await deleteMaterialObjectBestEffort({
      storageProvider: existing.storageProvider,
      storageKey: existing.storageKey,
    })
  }

  return {
    ok: true,
    data: {
      id,
      message: 'Materi ajar berhasil diperbarui.',
    },
  }
}

// Mengubah metadata materi berbasis file atau mengganti file dengan file baru (hanya Guru pemilik)
export async function updateTeachingMaterialFromFile(
  id: string,
  params: {
    metadata: TeachingMaterialMetadataPayload
    file: File | null
  },
  user: AuthUser,
): Promise<MaterialServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select()
    .from(teachingMaterials)
    .where(eq(teachingMaterials.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Materi ajar tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak mengubah materi ajar milik guru lain.',
    }
  }

  if (!(await verifySubjectExists(params.metadata.subjectId))) {
    return {
      ok: false,
      status: 400,
      code: 'SUBJECT_NOT_FOUND',
      message: 'Mata pelajaran yang dipilih tidak ditemukan.',
    }
  }

  if (!params.file) {
    if (existing.sourceType !== MATERIAL_SOURCE_TYPES.FILE || !existing.storageKey) {
      return {
        ok: false,
        status: 400,
        code: 'FILE_REQUIRED',
        message: 'Pilih file materi yang akan diunggah.',
      }
    }

    await db
      .update(teachingMaterials)
      .set({
        subjectId: params.metadata.subjectId,
        title: params.metadata.title,
        type: params.metadata.type,
        description: params.metadata.description.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(teachingMaterials.id, id))

    return {
      ok: true,
      data: {
        id,
        message: 'Informasi materi ajar berhasil diperbarui.',
      },
    }
  }

  const storageInfo = await getMaterialStorageInfo()
  if (!storageInfo.fileUploadEnabled) {
    return {
      ok: false,
      status: 503,
      code: storageInfo.disabledByAdmin ? 'UPLOAD_DISABLED' : 'STORAGE_NOT_CONFIGURED',
      message: storageInfo.disabledByAdmin
        ? 'Fitur unggah file baru sedang dinonaktifkan oleh Admin sekolah.'
        : 'Penyimpanan file (Supabase Storage atau Cloudflare R2) belum diaktifkan di pengaturan server.',
    }
  }

  const validated = await validateUploadedMaterialFile(params.file, storageInfo)
  if (!validated.ok) {
    return {
      ok: false,
      status: 400,
      code: validated.code,
      message: validated.message,
    }
  }

  let uploaded: { storageProvider: 'supabase' | 'r2'; storageKey: string }
  try {
    uploaded = await uploadMaterialObject({
      teacherId: user.id,
      file: validated.file,
      targetProvider: storageInfo.activeProvider,
    })
  } catch (err) {
    return {
      ok: false,
      status: 502,
      code: 'STORAGE_UPLOAD_FAILED',
      message:
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah file pengganti ke penyimpanan eksternal.',
    }
  }

  try {
    await db
      .update(teachingMaterials)
      .set({
        subjectId: params.metadata.subjectId,
        title: params.metadata.title,
        type: params.metadata.type,
        sourceType: MATERIAL_SOURCE_TYPES.FILE,
        externalUrl: null,
        storageProvider: uploaded.storageProvider,
        storageKey: uploaded.storageKey,
        fileName: validated.file.safeFileName,
        fileMimeType: validated.file.mimeType,
        fileSizeBytes: validated.file.sizeBytes,
        description: params.metadata.description.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(teachingMaterials.id, id))
  } catch (err) {
    await deleteMaterialObjectBestEffort({
      storageProvider: uploaded.storageProvider,
      storageKey: uploaded.storageKey,
    })
    throw err
  }

  if (existing.sourceType === MATERIAL_SOURCE_TYPES.FILE && existing.storageKey) {
    await deleteMaterialObjectBestEffort({
      storageProvider: existing.storageProvider,
      storageKey: existing.storageKey,
    })
  }

  return {
    ok: true,
    data: {
      id,
      message: 'Materi ajar dan file baru berhasil diperbarui.',
    },
  }
}

// Menghapus materi ajar (hanya Guru pemilik)
export async function deleteTeachingMaterial(
  id: string,
  user: AuthUser,
): Promise<MaterialServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select()
    .from(teachingMaterials)
    .where(eq(teachingMaterials.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Materi ajar tidak ditemukan.',
    }
  }

  // Pemeriksaan kepemilikan wajib di server
  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak menghapus materi ajar milik guru lain.',
    }
  }

  await db.delete(teachingMaterials).where(eq(teachingMaterials.id, id))

  if (existing.sourceType === MATERIAL_SOURCE_TYPES.FILE && existing.storageKey) {
    await deleteMaterialObjectBestEffort({
      storageProvider: existing.storageProvider,
      storageKey: existing.storageKey,
    })
  }

  return {
    ok: true,
    data: {
      id,
      message: 'Materi ajar berhasil dihapus.',
    },
  }
}

// Mengambil isi file materi dari penyimpanan eksternal (Guru, Kepsek, dan Siswa yang terautentikasi)
export async function downloadTeachingMaterialFile(id: string): Promise<
  MaterialServiceResult<{
    bytes: Uint8Array
    fileName: string
    mimeType: string
  }>
> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select()
    .from(teachingMaterials)
    .where(eq(teachingMaterials.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Materi ajar tidak ditemukan.',
    }
  }

  if (row.sourceType !== MATERIAL_SOURCE_TYPES.FILE || !row.storageProvider || !row.storageKey) {
    return {
      ok: false,
      status: 400,
      code: 'NOT_A_FILE',
      message: 'Materi ini berupa tautan online, bukan file unggahan.',
    }
  }

  const downloaded = await downloadMaterialObject({
    storageProvider: row.storageProvider,
    storageKey: row.storageKey,
  })

  if (!downloaded) {
    return {
      ok: false,
      status: 502,
      code: 'FILE_UNAVAILABLE',
      message:
        'File materi belum dapat diambil dari penyimpanan. Pastikan konfigurasi penyimpanan aktif dan file tersedia.',
    }
  }

  return {
    ok: true,
    data: {
      bytes: downloaded.bytes,
      fileName: sanitizeDisplayFileName(row.fileName ?? 'materi'),
      mimeType: row.fileMimeType || downloaded.contentType || 'application/octet-stream',
    },
  }
}
