import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  attitudeNotes,
  classes,
  classMembers,
  students,
  subjectAssignments,
  users,
} from '@/server/db/schema'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  AttitudeNotePayload,
  AttitudeNoteSearchParams,
} from '@/shared/schemas/attitude'
import type {
  AttitudeAcademicYearDto,
  AttitudeClassOptionDto,
  AttitudeNoteDto,
  AttitudeNoteListResponse,
  AttitudeNoteOptionsResponse,
  AttitudeStudentOptionDto,
} from '@/shared/types/attitude'
import type { AuthUser } from '@/shared/types/auth'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

export type AttitudeServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404; code: string; message: string }

function toAcademicYearDto(
  activeYear: Awaited<ReturnType<typeof getActiveAcademicYear>>,
): AttitudeAcademicYearDto | null {
  if (!activeYear) return null
  return {
    id: activeYear.id,
    name: activeYear.name,
    semester: activeYear.semester,
  }
}

// Mengambil daftar ID kelas yang diampu guru (pengampu_mapel) dan kelas perwalian (wali_kelas_id)
async function getTeacherClassScopes(
  teacherId: string,
  academicYearId: string,
): Promise<{ taughtClassIds: string[]; homeroomClassIds: string[] }> {
  const db = getDb()

  const [taughtRows, homeroomRows] = await Promise.all([
    db
      .selectDistinct({ classId: subjectAssignments.classId })
      .from(subjectAssignments)
      .where(
        and(
          eq(subjectAssignments.teacherId, teacherId),
          eq(subjectAssignments.academicYearId, academicYearId),
        ),
      ),
    db
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.homeroomTeacherId, teacherId),
          eq(classes.academicYearId, academicYearId),
        ),
      ),
  ])

  return {
    taughtClassIds: taughtRows.map((row) => row.classId),
    homeroomClassIds: homeroomRows.map((row) => row.id),
  }
}

// Memastikan siswa berada di salah satu kelas yang diampu oleh guru pada tahun ajaran terkait
async function canTeacherRecordForStudent(
  teacherId: string,
  studentId: string,
  academicYearId: string,
): Promise<boolean> {
  const db = getDb()
  const { taughtClassIds } = await getTeacherClassScopes(teacherId, academicYearId)
  if (taughtClassIds.length === 0) {
    return false
  }

  const membership = await db
    .select({ id: classMembers.id })
    .from(classMembers)
    .innerJoin(students, eq(classMembers.studentId, students.id))
    .where(
      and(
        eq(classMembers.studentId, studentId),
        eq(classMembers.academicYearId, academicYearId),
        inArray(classMembers.classId, taughtClassIds),
      ),
    )
    .limit(1)

  return membership.length > 0
}

// Memeriksa apakah peran pengguna berhak mengakses fitur Catatan Sikap & Konseling (hanya Guru & Kepala Sekolah)
function canReadAttitudeFeature(user: AuthUser): boolean {
  return user.role === USER_ROLES.TEACHER || user.role === USER_ROLES.HEADMASTER
}

// Mengambil opsi kelas (untuk filter) dan daftar siswa yang boleh dicatat oleh Guru di modal
export async function getAttitudeNoteOptions(
  user: AuthUser,
): Promise<AttitudeServiceResult<AttitudeNoteOptionsResponse>> {
  if (!canReadAttitudeFeature(user)) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki hak akses untuk melihat catatan sikap dan konseling.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        activeAcademicYear: null,
        canCreate: false,
        isHomeroomTeacher: false,
        classes: [],
        recordableStudents: [],
      },
    }
  }

  // Kepala Sekolah: baca semua kelas pada tahun ajaran aktif, tidak bisa membuat catatan
  if (user.role === USER_ROLES.HEADMASTER) {
    const allClasses = await db
      .select({
        id: classes.id,
        name: classes.name,
        gradeLevel: classes.gradeLevel,
      })
      .from(classes)
      .where(eq(classes.academicYearId, activeAcademicYear.id))
      .orderBy(asc(classes.gradeLevel), asc(classes.name))

    return {
      ok: true,
      data: {
        activeAcademicYear: toAcademicYearDto(activeAcademicYear),
        canCreate: false,
        isHomeroomTeacher: false,
        classes: allClasses.map((cls) => ({
          id: cls.id,
          name: cls.name,
          gradeLevel: cls.gradeLevel,
          isHomeroomClass: false,
          isTaughtClass: false,
        })),
        recordableStudents: [],
      },
    }
  }

  // Guru (termasuk Wali Kelas): kelas filter mencakup kelas diampu + kelas perwalian; siswa pencatatan hanya dari kelas yang diampu
  const { taughtClassIds, homeroomClassIds } = await getTeacherClassScopes(
    user.id,
    activeAcademicYear.id,
  )
  const taughtSet = new Set(taughtClassIds)
  const homeroomSet = new Set(homeroomClassIds)
  const visibleClassIds = Array.from(new Set([...taughtClassIds, ...homeroomClassIds]))

  let classOptions: AttitudeClassOptionDto[] = []
  if (visibleClassIds.length > 0) {
    const classRows = await db
      .select({
        id: classes.id,
        name: classes.name,
        gradeLevel: classes.gradeLevel,
      })
      .from(classes)
      .where(inArray(classes.id, visibleClassIds))
      .orderBy(asc(classes.gradeLevel), asc(classes.name))

    classOptions = classRows.map((cls) => ({
      id: cls.id,
      name: cls.name,
      gradeLevel: cls.gradeLevel,
      isHomeroomClass: homeroomSet.has(cls.id),
      isTaughtClass: taughtSet.has(cls.id),
    }))
  }

  let recordableStudents: AttitudeStudentOptionDto[] = []
  if (taughtClassIds.length > 0) {
    const studentRows = await db
      .select({
        id: students.id,
        nisn: students.nisn,
        name: students.name,
        classId: classes.id,
        className: classes.name,
      })
      .from(classMembers)
      .innerJoin(students, eq(classMembers.studentId, students.id))
      .innerJoin(classes, eq(classMembers.classId, classes.id))
      .where(
        and(
          eq(classMembers.academicYearId, activeAcademicYear.id),
          inArray(classMembers.classId, taughtClassIds),
          eq(students.isActive, true),
        ),
      )
      .orderBy(asc(classes.name), asc(students.name))

    recordableStudents = studentRows
  }

  return {
    ok: true,
    data: {
      activeAcademicYear: toAcademicYearDto(activeAcademicYear),
      canCreate: true,
      isHomeroomTeacher: homeroomClassIds.length > 0,
      classes: classOptions,
      recordableStudents,
    },
  }
}

// Mengambil daftar catatan sikap dan konseling dengan pembatasan hak akses ketat di server
export async function listAttitudeNotes(
  params: AttitudeNoteSearchParams,
  user: AuthUser,
): Promise<AttitudeServiceResult<AttitudeNoteListResponse>> {
  if (!canReadAttitudeFeature(user)) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki hak akses untuk melihat catatan sikap dan konseling.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        activeAcademicYear: null,
        items: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
      },
    }
  }

  const conditions = [eq(attitudeNotes.academicYearId, activeAcademicYear.id)]

  // Aturan akses baca sesuai keputusan Project Owner:
  // - Guru pencatat hanya melihat catatan buatannya sendiri
  // - Wali Kelas melihat catatan buatannya sendiri + seluruh catatan (positif, pelanggaran, konseling) siswa di kelas perwaliannya
  // - Kepala Sekolah membaca seluruh catatan
  // - Admin dan Siswa ditolak sepenuhnya (403)
  if (user.role === USER_ROLES.TEACHER) {
    const { homeroomClassIds } = await getTeacherClassScopes(user.id, activeAcademicYear.id)
    if (homeroomClassIds.length > 0) {
      const accessCondition = or(
        eq(attitudeNotes.teacherId, user.id),
        inArray(classMembers.classId, homeroomClassIds),
      )
      if (accessCondition) {
        conditions.push(accessCondition)
      }
    } else {
      conditions.push(eq(attitudeNotes.teacherId, user.id))
    }
  }

  if (params.category !== 'all') {
    conditions.push(eq(attitudeNotes.category, params.category))
  }

  if (isUuid(params.classId)) {
    conditions.push(eq(classMembers.classId, params.classId))
  }

  if (params.dateFrom) {
    conditions.push(gte(attitudeNotes.date, params.dateFrom))
  }

  if (params.dateTo) {
    conditions.push(lte(attitudeNotes.date, params.dateTo))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchCondition = or(
      ilike(students.name, pattern),
      ilike(students.nisn, pattern),
      ilike(attitudeNotes.description, pattern),
      ilike(users.name, pattern),
      ilike(classes.name, pattern),
    )
    if (searchCondition) {
      conditions.push(searchCondition)
    }
  }

  const whereClause = and(...conditions)

  const countRows = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(attitudeNotes)
    .innerJoin(students, eq(attitudeNotes.studentId, students.id))
    .innerJoin(users, eq(attitudeNotes.teacherId, users.id))
    .leftJoin(
      classMembers,
      and(
        eq(classMembers.studentId, students.id),
        eq(classMembers.academicYearId, attitudeNotes.academicYearId),
      ),
    )
    .leftJoin(classes, eq(classMembers.classId, classes.id))
    .where(whereClause)

  const total = countRows[0]?.total ?? 0
  const offset = (params.page - 1) * params.pageSize

  const sortOrder = (() => {
    const dir = params.sortDir === 'asc' ? asc : desc
    switch (params.sortBy) {
      case 'studentName':
        return [dir(students.name), desc(attitudeNotes.date), desc(attitudeNotes.createdAt)]
      case 'category':
        return [dir(attitudeNotes.category), desc(attitudeNotes.date), desc(attitudeNotes.createdAt)]
      case 'teacherName':
        return [dir(users.name), desc(attitudeNotes.date), desc(attitudeNotes.createdAt)]
      default:
        return [dir(attitudeNotes.date), desc(attitudeNotes.createdAt)]
    }
  })()

  const rows = await db
    .select({
      id: attitudeNotes.id,
      studentId: attitudeNotes.studentId,
      studentName: students.name,
      studentNisn: students.nisn,
      classId: classes.id,
      className: classes.name,
      teacherId: attitudeNotes.teacherId,
      teacherName: users.name,
      date: attitudeNotes.date,
      category: attitudeNotes.category,
      description: attitudeNotes.description,
      createdAt: attitudeNotes.createdAt,
      updatedAt: attitudeNotes.updatedAt,
    })
    .from(attitudeNotes)
    .innerJoin(students, eq(attitudeNotes.studentId, students.id))
    .innerJoin(users, eq(attitudeNotes.teacherId, users.id))
    .leftJoin(
      classMembers,
      and(
        eq(classMembers.studentId, students.id),
        eq(classMembers.academicYearId, attitudeNotes.academicYearId),
      ),
    )
    .leftJoin(classes, eq(classMembers.classId, classes.id))
    .where(whereClause)
    .orderBy(...sortOrder)
    .limit(params.pageSize)
    .offset(offset)

  const items: AttitudeNoteDto[] = rows.map((row) => ({
    id: row.id,
    studentId: row.studentId,
    studentName: row.studentName,
    studentNisn: row.studentNisn,
    classId: row.classId ?? null,
    className: row.className ?? null,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    date: row.date,
    category: row.category,
    description: row.description,
    canEdit: user.role === USER_ROLES.TEACHER && row.teacherId === user.id,
    isHomeroomOnly: user.role === USER_ROLES.TEACHER && row.teacherId !== user.id,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }))

  return {
    ok: true,
    data: {
      activeAcademicYear: toAcademicYearDto(activeAcademicYear),
      items,
      total,
      page: params.page,
      pageSize: params.pageSize,
    },
  }
}

// Mengambil satu catatan sikap secara aman (memeriksa hak lihat di server)
export async function getAttitudeNoteDetail(
  id: string,
  user: AuthUser,
): Promise<AttitudeServiceResult<AttitudeNoteDto>> {
  if (!canReadAttitudeFeature(user)) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki hak akses untuk melihat catatan sikap dan konseling.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: attitudeNotes.id,
      studentId: attitudeNotes.studentId,
      studentName: students.name,
      studentNisn: students.nisn,
      academicYearId: attitudeNotes.academicYearId,
      classId: classes.id,
      className: classes.name,
      homeroomTeacherId: classes.homeroomTeacherId,
      teacherId: attitudeNotes.teacherId,
      teacherName: users.name,
      date: attitudeNotes.date,
      category: attitudeNotes.category,
      description: attitudeNotes.description,
      createdAt: attitudeNotes.createdAt,
      updatedAt: attitudeNotes.updatedAt,
    })
    .from(attitudeNotes)
    .innerJoin(students, eq(attitudeNotes.studentId, students.id))
    .innerJoin(users, eq(attitudeNotes.teacherId, users.id))
    .leftJoin(
      classMembers,
      and(
        eq(classMembers.studentId, students.id),
        eq(classMembers.academicYearId, attitudeNotes.academicYearId),
      ),
    )
    .leftJoin(classes, eq(classMembers.classId, classes.id))
    .where(eq(attitudeNotes.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Catatan sikap tidak ditemukan.',
    }
  }

  if (user.role === USER_ROLES.TEACHER) {
    const isAuthor = row.teacherId === user.id
    const isHomeroomViewer = Boolean(row.homeroomTeacherId && row.homeroomTeacherId === user.id)
    if (!isAuthor && !isHomeroomViewer) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN',
        message: 'Anda tidak berhak melihat catatan sikap siswa di luar kewenangan Anda.',
      }
    }
  }

  return {
    ok: true,
    data: {
      id: row.id,
      studentId: row.studentId,
      studentName: row.studentName,
      studentNisn: row.studentNisn,
      classId: row.classId ?? null,
      className: row.className ?? null,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      date: row.date,
      category: row.category,
      description: row.description,
      canEdit: user.role === USER_ROLES.TEACHER && row.teacherId === user.id,
      isHomeroomOnly: user.role === USER_ROLES.TEACHER && row.teacherId !== user.id,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  }
}

// Membuat catatan sikap/konseling baru (hanya Guru untuk siswa di kelas yang ia ampu)
export async function createAttitudeNote(
  payload: AttitudeNotePayload,
  user: AuthUser,
): Promise<AttitudeServiceResult<{ id: string; message: string }>> {
  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru yang dapat membuat catatan sikap dan konseling.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Hubungi Admin sekolah untuk mengaktifkannya.',
    }
  }

  const allowed = await canTeacherRecordForStudent(
    user.id,
    payload.studentId,
    activeAcademicYear.id,
  )
  if (!allowed) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat membuat catatan untuk siswa di kelas yang Anda ampu.',
    }
  }

  const inserted = await db
    .insert(attitudeNotes)
    .values({
      studentId: payload.studentId,
      teacherId: user.id,
      academicYearId: activeAcademicYear.id,
      date: payload.date,
      category: payload.category,
      description: payload.description,
    })
    .returning({ id: attitudeNotes.id })

  const created = inserted[0]
  if (!created) {
    return {
      ok: false,
      status: 400,
      code: 'CREATE_FAILED',
      message: 'Gagal menyimpan catatan sikap.',
    }
  }

  return {
    ok: true,
    data: {
      id: created.id,
      message: 'Catatan sikap berhasil disimpan.',
    },
  }
}

// Memperbarui catatan sikap/konseling (hanya Guru pencatat pemilik catatan)
export async function updateAttitudeNote(
  id: string,
  payload: AttitudeNotePayload,
  user: AuthUser,
): Promise<AttitudeServiceResult<{ id: string; message: string }>> {
  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru yang dapat mengubah catatan sikap dan konseling.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: attitudeNotes.id,
      teacherId: attitudeNotes.teacherId,
      academicYearId: attitudeNotes.academicYearId,
    })
    .from(attitudeNotes)
    .where(eq(attitudeNotes.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Catatan sikap tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengubah catatan sikap yang Anda buat sendiri.',
    }
  }

  const allowed = await canTeacherRecordForStudent(
    user.id,
    payload.studentId,
    existing.academicYearId,
  )
  if (!allowed) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat memilih siswa di kelas yang Anda ampu.',
    }
  }

  await db
    .update(attitudeNotes)
    .set({
      studentId: payload.studentId,
      date: payload.date,
      category: payload.category,
      description: payload.description,
      updatedAt: new Date(),
    })
    .where(and(eq(attitudeNotes.id, id), eq(attitudeNotes.teacherId, user.id)))

  return {
    ok: true,
    data: {
      id,
      message: 'Catatan sikap berhasil diperbarui.',
    },
  }
}

// Menghapus catatan sikap/konseling (hanya Guru pencatat pemilik catatan)
export async function deleteAttitudeNote(
  id: string,
  user: AuthUser,
): Promise<AttitudeServiceResult<{ id: string; message: string }>> {
  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru yang dapat menghapus catatan sikap dan konseling.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: attitudeNotes.id,
      teacherId: attitudeNotes.teacherId,
    })
    .from(attitudeNotes)
    .where(eq(attitudeNotes.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Catatan sikap tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menghapus catatan sikap yang Anda buat sendiri.',
    }
  }

  await db
    .delete(attitudeNotes)
    .where(and(eq(attitudeNotes.id, id), eq(attitudeNotes.teacherId, user.id)))

  return {
    ok: true,
    data: {
      id,
      message: 'Catatan sikap berhasil dihapus.',
    },
  }
}
