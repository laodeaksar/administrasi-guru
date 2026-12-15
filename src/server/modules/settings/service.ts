import { and, asc, desc, eq, gt, ilike, ne, or, sql } from 'drizzle-orm'
import { clearHomeroomTeacherCache } from '@/server/auth'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  academicYears,
  schoolSettings,
  subjectAssignments,
  teachingSchedules,
} from '@/server/db/schema'
import {
  buildUploadStorageStatus,
  getServerStorageCapabilities,
} from '@/server/modules/material/storage'
import {
  DEFAULT_SCHOOL_DAYS_PER_WEEK,
  normalizeSchoolDaysPerWeek,
  type SchoolDaysPerWeek,
} from '@/shared/constants/calendar'
import {
  normalizeUploadFormatGroups,
  type UploadProviderPreference,
} from '@/shared/constants/material'
import type {
  AcademicYearFormValues,
  AcademicYearSearchParams,
  AttendanceSettingsFormValues,
  GradingSettingsFormValues,
  SchoolIdentityFormValues,
  UploadSettingsFormValues,
} from '@/shared/schemas/settings'
import type {
  AcademicYearDto,
  AcademicYearListResponse,
  SchoolDaysImpactSummaryDto,
  SchoolSettingsDto,
} from '@/shared/types/settings'

function parseNumericOrNull(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') {
    return null
  }
  const parsed = Number(value)
  return Number.isNaN(parsed) ? null : parsed
}

function parseUploadProvider(raw: string | null | undefined): UploadProviderPreference | null {
  if (raw === 'auto' || raw === 'supabase' || raw === 'r2') return raw
  return null
}

function mapSchoolSettingsRow(
  row: typeof schoolSettings.$inferSelect | undefined,
): SchoolSettingsDto {
  const uploadStorageStatus = buildUploadStorageStatus(row)

  if (!row) {
    // Jangan pernah mengisi nilai bawaan untuk rentang nilai, ketuntasan, remedial, dan aturan Sakit/Izin
    // Khusus hari masuk sekolah, bawaan awal adalah 5 hari (Senin–Jumat) sesuai keputusan Project Owner
    return {
      schoolName: null,
      educationLevel: null,
      schoolDaysPerWeek: DEFAULT_SCHOOL_DAYS_PER_WEEK,
      minScore: null,
      maxScore: null,
      passingGrade: null,
      enrichmentThreshold: null,
      remedialRule: null,
      remedialMaxScore: null,
      sickCountsAsPresent: null,
      excusedCountsAsPresent: null,
      uploadEnabled: null,
      uploadProvider: null,
      uploadMaxSizeMb: null,
      uploadAllowedFormats: null,
      uploadStorageStatus,
      updatedAt: null,
    }
  }

  return {
    schoolName: row.schoolName ?? null,
    educationLevel: row.educationLevel ?? null,
    schoolDaysPerWeek: normalizeSchoolDaysPerWeek(row.schoolDaysPerWeek),
    minScore: parseNumericOrNull(row.minScore),
    maxScore: parseNumericOrNull(row.maxScore),
    passingGrade: parseNumericOrNull(row.passingGrade),
    enrichmentThreshold: parseNumericOrNull(row.enrichmentThreshold),
    remedialRule: row.remedialRule ?? null,
    remedialMaxScore: parseNumericOrNull(row.remedialMaxScore),
    sickCountsAsPresent: row.sickCountsAsPresent ?? null,
    excusedCountsAsPresent: row.excusedCountsAsPresent ?? null,
    uploadEnabled: row.uploadEnabled ?? null,
    uploadProvider: parseUploadProvider(row.uploadProvider),
    uploadMaxSizeMb: row.uploadMaxSizeMb ?? null,
    uploadAllowedFormats: row.uploadAllowedFormats
      ? normalizeUploadFormatGroups(row.uploadAllowedFormats)
      : null,
    uploadStorageStatus,
    updatedAt: row.updatedAt.toISOString(),
  }
}

function mapAcademicYearRow(row: typeof academicYears.$inferSelect): AcademicYearDto {
  return {
    id: row.id,
    name: row.name,
    semester: row.semester,
    startDate: row.startDate ?? null,
    endDate: row.endDate ?? null,
    isActive: row.isActive,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

// Menghitung jumlah jadwal hari Sabtu (hari > 5) pada tahun ajaran aktif untuk konfirmasi saat pindah 6 → 5 hari
async function getSchoolDaysImpactSummary(): Promise<SchoolDaysImpactSummaryDto> {
  const db = getDb()
  const activeRows = await db
    .select({
      id: academicYears.id,
      name: academicYears.name,
      semester: academicYears.semester,
    })
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1)

  const activeYear = activeRows[0]
  if (!activeYear) {
    return {
      activeAcademicYearLabel: null,
      saturdayScheduleCount: 0,
    }
  }

  const countRows = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(teachingSchedules)
    .innerJoin(
      subjectAssignments,
      eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id),
    )
    .where(
      and(
        eq(subjectAssignments.academicYearId, activeYear.id),
        gt(teachingSchedules.dayOfWeek, 5),
      ),
    )

  const semesterLabel = activeYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'
  return {
    activeAcademicYearLabel: `${activeYear.name} (${semesterLabel})`,
    saturdayScheduleCount: Number(countRows[0]?.total ?? 0),
  }
}

// Membaca baris tunggal pengaturan_sekolah tanpa mengisi nilai bawaan otomatis
export async function getSchoolSettings(): Promise<SchoolSettingsDto> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const [rows, schoolDaysImpact] = await Promise.all([
    db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1),
    getSchoolDaysImpactSummary(),
  ])

  return {
    ...mapSchoolSettingsRow(rows[0]),
    schoolDaysImpact,
  }
}

// Membaca pola hari masuk sekolah aktif (5 = Senin–Jumat, 6 = Senin–Sabtu) untuk Kalender, Prota/Prosem, dan Jadwal
export async function getSchoolDaysPerWeek(): Promise<SchoolDaysPerWeek> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const rows = await db
    .select({ schoolDaysPerWeek: schoolSettings.schoolDaysPerWeek })
    .from(schoolSettings)
    .where(eq(schoolSettings.id, 1))
    .limit(1)

  return normalizeSchoolDaysPerWeek(rows[0]?.schoolDaysPerWeek)
}

// Menyimpan nama sekolah, jenjang pendidikan, dan pola hari masuk sekolah (/pengaturan/sekolah)
export async function updateSchoolIdentity(
  input: SchoolIdentityFormValues,
): Promise<SchoolSettingsDto> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const now = new Date()
  const schoolDaysPerWeek = normalizeSchoolDaysPerWeek(input.schoolDaysPerWeek)

  const [rows, schoolDaysImpact] = await Promise.all([
    db
      .insert(schoolSettings)
      .values({
        id: 1,
        schoolName: input.schoolName,
        educationLevel: input.educationLevel,
        schoolDaysPerWeek,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schoolSettings.id,
        set: {
          schoolName: input.schoolName,
          educationLevel: input.educationLevel,
          schoolDaysPerWeek,
          updatedAt: now,
        },
      })
      .returning(),
    getSchoolDaysImpactSummary(),
  ])

  return {
    ...mapSchoolSettingsRow(rows[0]),
    schoolDaysImpact,
  }
}

// Menyimpan rentang nilai, batas ketuntasan, dan aturan remedial (/pengaturan/penilaian)
export async function updateGradingSettings(
  input: GradingSettingsFormValues,
): Promise<SchoolSettingsDto> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const now = new Date()

  const remedialMaxScore =
    input.remedialRule === 'batas_maksimal' && input.remedialMaxScore !== null
      ? input.remedialMaxScore.toFixed(2)
      : null

  const enrichmentThreshold =
    input.enrichmentThreshold !== null && input.enrichmentThreshold !== undefined
      ? input.enrichmentThreshold.toFixed(2)
      : null

  const rows = await db
    .insert(schoolSettings)
    .values({
      id: 1,
      minScore: input.minScore.toFixed(2),
      maxScore: input.maxScore.toFixed(2),
      passingGrade: input.passingGrade.toFixed(2),
      enrichmentThreshold,
      remedialRule: input.remedialRule,
      remedialMaxScore,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schoolSettings.id,
      set: {
        minScore: input.minScore.toFixed(2),
        maxScore: input.maxScore.toFixed(2),
        passingGrade: input.passingGrade.toFixed(2),
        enrichmentThreshold,
        remedialRule: input.remedialRule,
        remedialMaxScore,
        updatedAt: now,
      },
    })
    .returning()

  return mapSchoolSettingsRow(rows[0])
}

// Menyimpan aturan apakah Sakit dan Izin dihitung hadir (/pengaturan/presensi)
export async function updateAttendanceSettings(
  input: AttendanceSettingsFormValues,
): Promise<SchoolSettingsDto> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const now = new Date()

  const rows = await db
    .insert(schoolSettings)
    .values({
      id: 1,
      sickCountsAsPresent: input.sickCountsAsPresent,
      excusedCountsAsPresent: input.excusedCountsAsPresent,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schoolSettings.id,
      set: {
        sickCountsAsPresent: input.sickCountsAsPresent,
        excusedCountsAsPresent: input.excusedCountsAsPresent,
        updatedAt: now,
      },
    })
    .returning()

  return mapSchoolSettingsRow(rows[0])
}

// Menyimpan pengaturan unggah file seragam untuk Bank Materi Ajar & Perangkat Ajar (/pengaturan/unggah-file)
export async function updateUploadSettings(
  input: UploadSettingsFormValues,
): Promise<ServiceMutationResult<SchoolSettingsDto>> {
  await ensureDatabaseBootstrapped()

  // Validasi kesiapan penyedia penyimpanan di server saat fitur unggah diaktifkan
  if (input.uploadEnabled) {
    const capabilities = getServerStorageCapabilities()
    if (input.uploadProvider === 'supabase' && !capabilities.supabaseConfigured) {
      return {
        ok: false,
        status: 400,
        code: 'PROVIDER_NOT_CONFIGURED',
        message:
          'Supabase Storage belum dikonfigurasi di pengaturan lingkungan server. Lengkapi variabel SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY terlebih dahulu, atau pilih penyedia lain.',
      }
    }
    if (input.uploadProvider === 'r2' && !capabilities.r2Configured) {
      return {
        ok: false,
        status: 400,
        code: 'PROVIDER_NOT_CONFIGURED',
        message:
          'Cloudflare R2 belum dikonfigurasi di pengaturan lingkungan server. Lengkapi variabel R2_* terlebih dahulu, atau pilih penyedia lain.',
      }
    }
    if (
      input.uploadProvider === 'auto' &&
      !capabilities.supabaseConfigured &&
      !capabilities.r2Configured
    ) {
      return {
        ok: false,
        status: 400,
        code: 'STORAGE_NOT_CONFIGURED',
        message:
          'Belum ada penyedia penyimpanan file (Supabase Storage atau Cloudflare R2) yang dikonfigurasi di server. Nonaktifkan unggah file atau lengkapi pengaturan server terlebih dahulu.',
      }
    }
  }

  const db = getDb()
  const now = new Date()
  const normalizedFormats = normalizeUploadFormatGroups(input.uploadAllowedFormats)

  const rows = await db
    .insert(schoolSettings)
    .values({
      id: 1,
      uploadEnabled: input.uploadEnabled,
      uploadProvider: input.uploadProvider,
      uploadMaxSizeMb: input.uploadMaxSizeMb,
      uploadAllowedFormats: normalizedFormats,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schoolSettings.id,
      set: {
        uploadEnabled: input.uploadEnabled,
        uploadProvider: input.uploadProvider,
        uploadMaxSizeMb: input.uploadMaxSizeMb,
        uploadAllowedFormats: normalizedFormats,
        updatedAt: now,
      },
    })
    .returning()

  return { ok: true, data: mapSchoolSettingsRow(rows[0]) }
}

// Mengambil daftar tahun ajaran dengan pencarian, urutan, dan pembagian halaman di server
export async function listAcademicYears(
  params: AcademicYearSearchParams,
): Promise<AcademicYearListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const trimmedSearch = params.search.trim()
  const searchPattern = `%${trimmedSearch}%`
  const whereCondition = trimmedSearch
    ? or(
        ilike(academicYears.name, searchPattern),
        sql`CAST(${academicYears.semester} AS TEXT) ILIKE ${searchPattern}`,
      )
    : undefined

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'semester':
        return [sortOrder(academicYears.semester), desc(academicYears.name)]
      case 'isActive':
        return [sortOrder(academicYears.isActive), desc(academicYears.name)]
      case 'startDate':
        return [sortOrder(academicYears.startDate), desc(academicYears.name)]
      case 'name':
      default:
        return [sortOrder(academicYears.name), asc(academicYears.semester)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows, activeRows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(academicYears)
      .where(whereCondition),
    db
      .select()
      .from(academicYears)
      .where(whereCondition)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
    db
      .select({ id: academicYears.id })
      .from(academicYears)
      .where(eq(academicYears.isActive, true))
      .limit(1),
  ])

  return {
    items: rows.map(mapAcademicYearRow),
    total: countRows[0]?.total ?? 0,
    activeYearId: activeRows[0]?.id ?? null,
  }
}

export type ServiceMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 404 | 409; code: string; message: string }

// Menambah tahun ajaran baru (hanya satu tahun ajaran yang boleh aktif)
export async function createAcademicYear(
  input: AcademicYearFormValues,
): Promise<ServiceMutationResult<AcademicYearDto>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const duplicate = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(and(eq(academicYears.name, input.name), eq(academicYears.semester, input.semester)))
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'DUPLICATE_ACADEMIC_YEAR',
      message: `Tahun ajaran ${input.name} semester ${input.semester} sudah ada.`,
    }
  }

  const now = new Date()
  const created = await db.transaction(async (tx) => {
    // Jika ditandai aktif, nonaktifkan tahun ajaran lain terlebih dahulu agar tidak melanggar indeks unik parsial
    if (input.isActive) {
      await tx.update(academicYears).set({ isActive: false, updatedAt: now })
    }

    const inserted = await tx
      .insert(academicYears)
      .values({
        name: input.name,
        semester: input.semester,
        startDate: input.startDate || null,
        endDate: input.endDate || null,
        isActive: input.isActive,
        createdAt: now,
        updatedAt: now,
      })
      .returning()

    return inserted[0]
  })

  clearHomeroomTeacherCache()
  return { ok: true, data: mapAcademicYearRow(created) }
}

// Mengubah tahun ajaran (hanya satu tahun ajaran yang boleh aktif)
export async function updateAcademicYear(
  id: string,
  input: AcademicYearFormValues,
): Promise<ServiceMutationResult<AcademicYearDto>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data tahun ajaran tidak ditemukan.',
    }
  }

  const duplicate = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(
      and(
        eq(academicYears.name, input.name),
        eq(academicYears.semester, input.semester),
        ne(academicYears.id, id),
      ),
    )
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'DUPLICATE_ACADEMIC_YEAR',
      message: `Tahun ajaran ${input.name} semester ${input.semester} sudah ada.`,
    }
  }

  const now = new Date()
  const updated = await db.transaction(async (tx) => {
    if (input.isActive) {
      await tx
        .update(academicYears)
        .set({ isActive: false, updatedAt: now })
        .where(ne(academicYears.id, id))
    }

    const rows = await tx
      .update(academicYears)
      .set({
        name: input.name,
        semester: input.semester,
        startDate: input.startDate || null,
        endDate: input.endDate || null,
        isActive: input.isActive,
        updatedAt: now,
      })
      .where(eq(academicYears.id, id))
      .returning()

    return rows[0]
  })

  clearHomeroomTeacherCache()
  return { ok: true, data: mapAcademicYearRow(updated) }
}

// Menandai satu tahun ajaran sebagai aktif (otomatis menonaktifkan yang lain)
export async function activateAcademicYear(
  id: string,
): Promise<ServiceMutationResult<AcademicYearDto>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data tahun ajaran tidak ditemukan.',
    }
  }

  const now = new Date()
  const activated = await db.transaction(async (tx) => {
    await tx
      .update(academicYears)
      .set({ isActive: false, updatedAt: now })
      .where(ne(academicYears.id, id))

    const rows = await tx
      .update(academicYears)
      .set({ isActive: true, updatedAt: now })
      .where(eq(academicYears.id, id))
      .returning()

    return rows[0]
  })

  clearHomeroomTeacherCache()
  return { ok: true, data: mapAcademicYearRow(activated) }
}

// Menghapus tahun ajaran (menolak jika masih dipakai oleh kelas, anggota kelas, atau penugasan guru)
export async function deleteAcademicYear(id: string): Promise<ServiceMutationResult<{ id: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data tahun ajaran tidak ditemukan.',
    }
  }

  try {
    await db.delete(academicYears).where(eq(academicYears.id, id))
    clearHomeroomTeacherCache()
    return { ok: true, data: { id } }
  } catch (error) {
    const pgCode =
      error && typeof error === 'object' && 'code' in error ? String(error.code) : undefined
    if (pgCode === '23503') {
      return {
        ok: false,
        status: 409,
        code: 'ACADEMIC_YEAR_IN_USE',
        message:
          'Tahun ajaran ini tidak dapat dihapus karena sudah terhubung dengan data kelas atau penugasan mengajar.',
      }
    }
    throw error
  }
}
