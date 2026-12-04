import { randomUUID } from 'node:crypto'
import { hashPassword } from 'better-auth/crypto'
import { and, asc, desc, eq, ilike, isNotNull, isNull, ne, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  academicYears,
  accounts,
  assessmentCategories,
  classes,
  classMembers,
  sessions,
  studentAttendances,
  studentScores,
  students,
  subjectAssignments,
  subjects,
  teachingJournals,
  teachingSchedules,
  users,
} from '@/server/db/schema'
import { buildStudentInternalEmail } from '@/server/modules/auth/service'
import {
  generateCompliantPassword,
  regenerateUserPassword,
} from '@/server/modules/user-management/service'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  ClassFormValues,
  ClassSearchParams,
  StudentFormValues,
  StudentSearchParams,
  SubjectAssignmentFormValues,
  SubjectAssignmentSearchParams,
  SubjectFormValues,
  SubjectSearchParams,
} from '@/shared/schemas/master-data'
import type {
  ActiveAcademicYearSummary,
  ClassDto,
  ClassListResponse,
  MasterDataOptionsResponse,
  StudentDto,
  StudentListResponse,
  SubjectAssignmentDto,
  SubjectAssignmentListResponse,
  SubjectDto,
  SubjectListResponse,
} from '@/shared/types/master-data'
import type { GeneratedUserPasswordResult } from '@/shared/types/user-management'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

function formatAcademicYearLabel(name: string, semester: 'ganjil' | 'genap'): string {
  return `${name} (${semester === 'ganjil' ? 'Ganjil' : 'Genap'})`
}

export type MasterDataMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 404 | 409; code: string; message: string }

// Mengambil ringkasan tahun ajaran yang sedang aktif (hanya boleh satu)
export async function getActiveAcademicYear(): Promise<ActiveAcademicYearSummary | null> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: academicYears.id,
      name: academicYears.name,
      semester: academicYears.semester,
    })
    .from(academicYears)
    .where(eq(academicYears.isActive, true))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return null
  }

  return {
    id: row.id,
    name: row.name,
    semester: row.semester,
    label: formatAcademicYearLabel(row.name, row.semester),
  }
}

// Mengambil daftar opsi dropdown untuk seluruh halaman Data Dasar
export async function getMasterDataOptions(): Promise<MasterDataOptionsResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const [allAcademicYears, teacherRows, subjectRows] = await Promise.all([
    db
      .select({
        id: academicYears.id,
        name: academicYears.name,
        semester: academicYears.semester,
        isActive: academicYears.isActive,
      })
      .from(academicYears)
      .orderBy(desc(academicYears.isActive), desc(academicYears.name), asc(academicYears.semester)),
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        nip: users.nip,
      })
      .from(users)
      .where(eq(users.role, USER_ROLES.TEACHER))
      .orderBy(asc(users.name)),
    db
      .select({
        id: subjects.id,
        code: subjects.code,
        name: subjects.name,
      })
      .from(subjects)
      .orderBy(asc(subjects.code), asc(subjects.name)),
  ])

  const activeYearRow = allAcademicYears.find((item) => item.isActive) ?? null
  const activeAcademicYear: ActiveAcademicYearSummary | null = activeYearRow
    ? {
        id: activeYearRow.id,
        name: activeYearRow.name,
        semester: activeYearRow.semester,
        label: formatAcademicYearLabel(activeYearRow.name, activeYearRow.semester),
      }
    : null

  const activeClassRows = activeAcademicYear
    ? await db
        .select({
          id: classes.id,
          name: classes.name,
          gradeLevel: classes.gradeLevel,
          academicYearId: classes.academicYearId,
        })
        .from(classes)
        .where(eq(classes.academicYearId, activeAcademicYear.id))
        .orderBy(asc(classes.gradeLevel), asc(classes.name))
    : []

  return {
    activeAcademicYear,
    academicYears: allAcademicYears.map((item) => ({
      id: item.id,
      name: item.name,
      semester: item.semester,
      isActive: item.isActive,
      label: formatAcademicYearLabel(item.name, item.semester),
    })),
    teachers: teacherRows.map((item) => ({
      id: item.id,
      name: item.name,
      email: item.email,
      nip: item.nip ?? null,
    })),
    activeClasses: activeClassRows,
    subjects: subjectRows,
  }
}

// ============================================================================
// 1. KELAS (/data-dasar/kelas)
// ============================================================================

export async function listClasses(params: ClassSearchParams): Promise<ClassListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  const conditions = []

  if (params.academicYearId === 'active') {
    if (activeAcademicYear) {
      conditions.push(eq(classes.academicYearId, activeAcademicYear.id))
    }
  } else if (params.academicYearId !== 'all' && isUuid(params.academicYearId)) {
    conditions.push(eq(classes.academicYearId, params.academicYearId))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    conditions.push(
      or(
        ilike(classes.name, pattern),
        ilike(classes.gradeLevel, pattern),
        ilike(users.name, pattern),
        ilike(academicYears.name, pattern),
      ),
    )
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'gradeLevel':
        return [sortOrder(classes.gradeLevel), asc(classes.name)]
      case 'academicYearName':
        return [sortOrder(academicYears.name), asc(classes.name)]
      case 'homeroomTeacherName':
        return [sortOrder(users.name), asc(classes.name)]
      case 'name':
      default:
        return [sortOrder(classes.name), asc(classes.gradeLevel)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(classes)
      .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
      .leftJoin(users, eq(classes.homeroomTeacherId, users.id))
      .where(whereClause),
    db
      .select({
        id: classes.id,
        name: classes.name,
        gradeLevel: classes.gradeLevel,
        academicYearId: classes.academicYearId,
        academicYearName: academicYears.name,
        academicYearSemester: academicYears.semester,
        academicYearIsActive: academicYears.isActive,
        homeroomTeacherId: classes.homeroomTeacherId,
        homeroomTeacherName: users.name,
        studentCount: sql<number>`(SELECT count(*)::int FROM anggota_kelas WHERE anggota_kelas.kelas_id = ${classes.id})`,
        createdAt: classes.createdAt,
      })
      .from(classes)
      .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
      .leftJoin(users, eq(classes.homeroomTeacherId, users.id))
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const items: ClassDto[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
    gradeLevel: row.gradeLevel,
    academicYearId: row.academicYearId,
    academicYearName: row.academicYearName,
    academicYearSemester: row.academicYearSemester,
    academicYearIsActive: row.academicYearIsActive,
    homeroomTeacherId: row.homeroomTeacherId ?? null,
    homeroomTeacherName: row.homeroomTeacherName ?? null,
    studentCount: Number(row.studentCount ?? 0),
    createdAt: row.createdAt.toISOString(),
  }))

  return {
    items,
    total: countRows[0]?.total ?? 0,
    activeAcademicYear,
  }
}

async function getClassDtoById(id: string): Promise<ClassDto | null> {
  const db = getDb()
  const rows = await db
    .select({
      id: classes.id,
      name: classes.name,
      gradeLevel: classes.gradeLevel,
      academicYearId: classes.academicYearId,
      academicYearName: academicYears.name,
      academicYearSemester: academicYears.semester,
      academicYearIsActive: academicYears.isActive,
      homeroomTeacherId: classes.homeroomTeacherId,
      homeroomTeacherName: users.name,
      studentCount: sql<number>`(SELECT count(*)::int FROM anggota_kelas WHERE anggota_kelas.kelas_id = ${classes.id})`,
      createdAt: classes.createdAt,
    })
    .from(classes)
    .innerJoin(academicYears, eq(classes.academicYearId, academicYears.id))
    .leftJoin(users, eq(classes.homeroomTeacherId, users.id))
    .where(eq(classes.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  return {
    id: row.id,
    name: row.name,
    gradeLevel: row.gradeLevel,
    academicYearId: row.academicYearId,
    academicYearName: row.academicYearName,
    academicYearSemester: row.academicYearSemester,
    academicYearIsActive: row.academicYearIsActive,
    homeroomTeacherId: row.homeroomTeacherId ?? null,
    homeroomTeacherName: row.homeroomTeacherName ?? null,
    studentCount: Number(row.studentCount ?? 0),
    createdAt: row.createdAt.toISOString(),
  }
}

export async function createClass(
  input: ClassFormValues,
): Promise<MasterDataMutationResult<{ item: ClassDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const yearExists = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.id, input.academicYearId))
    .limit(1)

  if (!yearExists[0]) {
    return {
      ok: false,
      status: 400,
      code: 'ACADEMIC_YEAR_NOT_FOUND',
      message: 'Tahun ajaran yang dipilih tidak ditemukan.',
    }
  }

  if (input.homeroomTeacherId) {
    const teacherMatch = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, input.homeroomTeacherId), eq(users.role, USER_ROLES.TEACHER)))
      .limit(1)

    if (!teacherMatch[0]) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_HOMEROOM_TEACHER',
        message: 'Wali kelas harus berasal dari akun berstatus Guru.',
      }
    }
  }

  const duplicate = await db
    .select({ id: classes.id })
    .from(classes)
    .where(
      and(
        ilike(classes.name, input.name),
        eq(classes.academicYearId, input.academicYearId),
      ),
    )
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'CLASS_ALREADY_EXISTS',
      message: `Kelas "${input.name}" sudah terdaftar pada tahun ajaran tersebut.`,
    }
  }

  const inserted = await db
    .insert(classes)
    .values({
      name: input.name,
      gradeLevel: input.gradeLevel,
      academicYearId: input.academicYearId,
      homeroomTeacherId: input.homeroomTeacherId,
    })
    .returning({ id: classes.id })

  const item = await getClassDtoById(inserted[0].id)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Gagal memuat data kelas setelah disimpan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: `Kelas ${item.name} berhasil ditambahkan.`,
    },
  }
}

export async function updateClass(
  id: string,
  input: ClassFormValues,
): Promise<MasterDataMutationResult<{ item: ClassDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: classes.id })
    .from(classes)
    .where(eq(classes.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data kelas tidak ditemukan.',
    }
  }

  const yearExists = await db
    .select({ id: academicYears.id })
    .from(academicYears)
    .where(eq(academicYears.id, input.academicYearId))
    .limit(1)

  if (!yearExists[0]) {
    return {
      ok: false,
      status: 400,
      code: 'ACADEMIC_YEAR_NOT_FOUND',
      message: 'Tahun ajaran yang dipilih tidak ditemukan.',
    }
  }

  if (input.homeroomTeacherId) {
    const teacherMatch = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, input.homeroomTeacherId), eq(users.role, USER_ROLES.TEACHER)))
      .limit(1)

    if (!teacherMatch[0]) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_HOMEROOM_TEACHER',
        message: 'Wali kelas harus berasal dari akun berstatus Guru.',
      }
    }
  }

  const duplicate = await db
    .select({ id: classes.id })
    .from(classes)
    .where(
      and(
        ilike(classes.name, input.name),
        eq(classes.academicYearId, input.academicYearId),
        ne(classes.id, id),
      ),
    )
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'CLASS_ALREADY_EXISTS',
      message: `Kelas "${input.name}" sudah terdaftar pada tahun ajaran tersebut.`,
    }
  }

  await db
    .update(classes)
    .set({
      name: input.name,
      gradeLevel: input.gradeLevel,
      academicYearId: input.academicYearId,
      homeroomTeacherId: input.homeroomTeacherId,
      updatedAt: new Date(),
    })
    .where(eq(classes.id, id))

  const item = await getClassDtoById(id)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data kelas tidak ditemukan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: `Data kelas ${item.name} berhasil diperbarui.`,
    },
  }
}

export async function deleteClass(
  id: string,
): Promise<MasterDataMutationResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: classes.id, name: classes.name })
    .from(classes)
    .where(eq(classes.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data kelas tidak ditemukan.',
    }
  }

  const [memberRef, assignmentRef] = await Promise.all([
    db
      .select({ id: classMembers.id })
      .from(classMembers)
      .where(eq(classMembers.classId, id))
      .limit(1),
    db
      .select({ id: subjectAssignments.id })
      .from(subjectAssignments)
      .where(eq(subjectAssignments.classId, id))
      .limit(1),
  ])

  if (memberRef[0] || assignmentRef[0]) {
    return {
      ok: false,
      status: 409,
      code: 'CLASS_IN_USE',
      message:
        'Kelas tidak dapat dihapus karena masih memiliki anggota siswa atau penugasan mengajar. Pindahkan siswa dan hapus penugasan terlebih dahulu.',
    }
  }

  await db.delete(classes).where(eq(classes.id, id))

  return {
    ok: true,
    data: {
      id,
      message: `Kelas ${existing[0].name} berhasil dihapus.`,
    },
  }
}

// ============================================================================
// 2. SISWA & AKUN SISWA (/data-dasar/siswa)
// ============================================================================

export async function listStudents(params: StudentSearchParams): Promise<StudentListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  // Gabungkan siswa dengan anggota_kelas pada tahun ajaran aktif dan akun users bila sudah dibuat
  const activeMemberJoinCondition = activeAcademicYear
    ? and(
        eq(classMembers.studentId, students.id),
        eq(classMembers.academicYearId, activeAcademicYear.id),
      )
    : sql`false`

  const conditions = []

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    conditions.push(
      or(
        ilike(students.nisn, pattern),
        ilike(students.name, pattern),
        ilike(classes.name, pattern),
      ),
    )
  }

  if (params.classId === 'unassigned') {
    conditions.push(isNull(classMembers.classId))
  } else if (params.classId !== 'all' && isUuid(params.classId)) {
    conditions.push(eq(classMembers.classId, params.classId))
  }

  if (params.status === 'active') {
    conditions.push(eq(students.isActive, true))
  } else if (params.status === 'inactive') {
    conditions.push(eq(students.isActive, false))
  }

  if (params.accountStatus === 'has_account') {
    conditions.push(isNotNull(students.userId))
  } else if (params.accountStatus === 'no_account') {
    conditions.push(isNull(students.userId))
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'nisn':
        return [sortOrder(students.nisn), asc(students.name)]
      case 'gender':
        return [sortOrder(students.gender), asc(students.name)]
      case 'className':
        return [sortOrder(classes.name), asc(students.name)]
      case 'isActive':
        return [sortOrder(students.isActive), asc(students.name)]
      case 'name':
      default:
        return [sortOrder(students.name), asc(students.nisn)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(students)
      .leftJoin(classMembers, activeMemberJoinCondition)
      .leftJoin(classes, eq(classMembers.classId, classes.id))
      .leftJoin(users, eq(students.userId, users.id))
      .where(whereClause),
    db
      .select({
        id: students.id,
        nisn: students.nisn,
        name: students.name,
        gender: students.gender,
        isActive: students.isActive,
        classId: classMembers.classId,
        className: classes.name,
        userId: students.userId,
        mustChangePassword: users.mustChangePassword,
        createdAt: students.createdAt,
      })
      .from(students)
      .leftJoin(classMembers, activeMemberJoinCondition)
      .leftJoin(classes, eq(classMembers.classId, classes.id))
      .leftJoin(users, eq(students.userId, users.id))
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const items: StudentDto[] = rows.map((row) => ({
    id: row.id,
    nisn: row.nisn,
    name: row.name,
    gender: row.gender,
    isActive: row.isActive,
    classId: row.classId ?? null,
    className: row.className ?? null,
    userId: row.userId ?? null,
    hasAccount: Boolean(row.userId),
    mustChangePassword: row.userId ? Boolean(row.mustChangePassword) : null,
    createdAt: row.createdAt.toISOString(),
  }))

  return {
    items,
    total: countRows[0]?.total ?? 0,
    activeAcademicYear,
  }
}

async function getStudentDtoById(
  id: string,
  activeAcademicYearId: string | null,
): Promise<StudentDto | null> {
  const db = getDb()
  const activeMemberJoinCondition = activeAcademicYearId
    ? and(
        eq(classMembers.studentId, students.id),
        eq(classMembers.academicYearId, activeAcademicYearId),
      )
    : sql`false`

  const rows = await db
    .select({
      id: students.id,
      nisn: students.nisn,
      name: students.name,
      gender: students.gender,
      isActive: students.isActive,
      classId: classMembers.classId,
      className: classes.name,
      userId: students.userId,
      mustChangePassword: users.mustChangePassword,
      createdAt: students.createdAt,
    })
    .from(students)
    .leftJoin(classMembers, activeMemberJoinCondition)
    .leftJoin(classes, eq(classMembers.classId, classes.id))
    .leftJoin(users, eq(students.userId, users.id))
    .where(eq(students.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  return {
    id: row.id,
    nisn: row.nisn,
    name: row.name,
    gender: row.gender,
    isActive: row.isActive,
    classId: row.classId ?? null,
    className: row.className ?? null,
    userId: row.userId ?? null,
    hasAccount: Boolean(row.userId),
    mustChangePassword: row.userId ? Boolean(row.mustChangePassword) : null,
    createdAt: row.createdAt.toISOString(),
  }
}

export async function createStudent(
  input: StudentFormValues,
): Promise<MasterDataMutationResult<{ item: StudentDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  const duplicate = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.nisn, input.nisn))
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'NISN_ALREADY_EXISTS',
      message: `NISN ${input.nisn} sudah terdaftar pada siswa lain.`,
    }
  }

  let targetClassAcademicYearId: string | null = null
  if (input.classId) {
    if (!activeAcademicYear) {
      return {
        ok: false,
        status: 400,
        code: 'NO_ACTIVE_ACADEMIC_YEAR',
        message: 'Belum ada tahun ajaran aktif untuk menempatkan siswa ke kelas.',
      }
    }

    const classRow = await db
      .select({ id: classes.id, academicYearId: classes.academicYearId })
      .from(classes)
      .where(eq(classes.id, input.classId))
      .limit(1)

    if (!classRow[0] || classRow[0].academicYearId !== activeAcademicYear.id) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_CLASS',
        message: 'Kelas yang dipilih tidak ditemukan pada tahun ajaran aktif.',
      }
    }
    targetClassAcademicYearId = classRow[0].academicYearId
  }

  const createdId = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(students)
      .values({
        nisn: input.nisn,
        name: input.name,
        gender: input.gender,
        isActive: input.isActive,
      })
      .returning({ id: students.id })

    const studentId = inserted[0].id

    if (input.classId && targetClassAcademicYearId) {
      await tx.insert(classMembers).values({
        studentId,
        classId: input.classId,
        academicYearId: targetClassAcademicYearId,
      })
    }

    return studentId
  })

  const item = await getStudentDtoById(createdId, activeAcademicYear?.id ?? null)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Gagal memuat data siswa setelah disimpan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: `Data siswa ${item.name} berhasil ditambahkan.`,
    },
  }
}

export async function updateStudent(
  id: string,
  input: StudentFormValues,
): Promise<MasterDataMutationResult<{ item: StudentDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  const existingRows = await db
    .select({ id: students.id, userId: students.userId })
    .from(students)
    .where(eq(students.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data siswa tidak ditemukan.',
    }
  }

  const duplicate = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.nisn, input.nisn), ne(students.id, id)))
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'NISN_ALREADY_EXISTS',
      message: `NISN ${input.nisn} sudah digunakan oleh siswa lain.`,
    }
  }

  if (existing.userId) {
    const userNisnConflict = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.nisn, input.nisn), ne(users.id, existing.userId)))
      .limit(1)

    if (userNisnConflict[0]) {
      return {
        ok: false,
        status: 409,
        code: 'NISN_ACCOUNT_CONFLICT',
        message: `NISN ${input.nisn} sudah terdaftar pada akun pengguna lain.`,
      }
    }
  }

  if (input.classId) {
    if (!activeAcademicYear) {
      return {
        ok: false,
        status: 400,
        code: 'NO_ACTIVE_ACADEMIC_YEAR',
        message: 'Belum ada tahun ajaran aktif untuk menempatkan siswa ke kelas.',
      }
    }

    const classRow = await db
      .select({ id: classes.id, academicYearId: classes.academicYearId })
      .from(classes)
      .where(eq(classes.id, input.classId))
      .limit(1)

    if (!classRow[0] || classRow[0].academicYearId !== activeAcademicYear.id) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_CLASS',
        message: 'Kelas yang dipilih tidak ditemukan pada tahun ajaran aktif.',
      }
    }
  }

  await db.transaction(async (tx) => {
    const now = new Date()

    await tx
      .update(students)
      .set({
        nisn: input.nisn,
        name: input.name,
        gender: input.gender,
        isActive: input.isActive,
        updatedAt: now,
      })
      .where(eq(students.id, id))

    // Sinkronkan nama, NISN, dan email internal akun siswa bila siswa sudah memiliki akun login
    if (existing.userId) {
      await tx
        .update(users)
        .set({
          name: input.name,
          nisn: input.nisn,
          email: buildStudentInternalEmail(input.nisn),
          updatedAt: now,
        })
        .where(eq(users.id, existing.userId))
    }

    // Perbarui penempatan kelas di anggota_kelas khusus tahun ajaran aktif agar arsip tahun sebelumnya tetap utuh
    if (activeAcademicYear) {
      const existingMembership = await tx
        .select({ id: classMembers.id })
        .from(classMembers)
        .where(
          and(
            eq(classMembers.studentId, id),
            eq(classMembers.academicYearId, activeAcademicYear.id),
          ),
        )
        .limit(1)

      if (input.classId) {
        if (existingMembership[0]) {
          await tx
            .update(classMembers)
            .set({ classId: input.classId })
            .where(eq(classMembers.id, existingMembership[0].id))
        } else {
          await tx.insert(classMembers).values({
            studentId: id,
            classId: input.classId,
            academicYearId: activeAcademicYear.id,
          })
        }
      } else if (existingMembership[0]) {
        await tx.delete(classMembers).where(eq(classMembers.id, existingMembership[0].id))
      }
    }
  })

  const item = await getStudentDtoById(id, activeAcademicYear?.id ?? null)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data siswa tidak ditemukan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: `Data siswa ${item.name} berhasil diperbarui.`,
    },
  }
}

export async function deleteStudent(
  id: string,
): Promise<MasterDataMutationResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({ id: students.id, name: students.name, userId: students.userId })
    .from(students)
    .where(eq(students.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data siswa tidak ditemukan.',
    }
  }

  const [attendanceRef, scoreRef] = await Promise.all([
    db
      .select({ id: studentAttendances.id })
      .from(studentAttendances)
      .where(eq(studentAttendances.studentId, id))
      .limit(1),
    db
      .select({ id: studentScores.id })
      .from(studentScores)
      .where(eq(studentScores.studentId, id))
      .limit(1),
  ])

  if (attendanceRef[0] || scoreRef[0]) {
    return {
      ok: false,
      status: 409,
      code: 'STUDENT_HAS_RECORDS',
      message:
        'Siswa tidak dapat dihapus karena sudah memiliki riwayat presensi atau nilai. Ubah statusnya menjadi Nonaktif sebagai gantinya.',
    }
  }

  await db.transaction(async (tx) => {
    await tx.delete(students).where(eq(students.id, id))

    if (existing.userId) {
      await tx.delete(sessions).where(eq(sessions.userId, existing.userId))
      await tx.delete(users).where(eq(users.id, existing.userId))
    }
  })

  return {
    ok: true,
    data: {
      id,
      message: `Data siswa ${existing.name} berhasil dihapus.`,
    },
  }
}

// Membuat akun login siswa dari data siswa memakai NISN sebagai pengenal & kata sandi hasil generate server
export async function createStudentAccount(
  studentId: string,
): Promise<MasterDataMutationResult<GeneratedUserPasswordResult>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const studentRows = await db
    .select({
      id: students.id,
      nisn: students.nisn,
      name: students.name,
      isActive: students.isActive,
      userId: students.userId,
    })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1)

  const student = studentRows[0]
  if (!student) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data siswa tidak ditemukan.',
    }
  }

  if (student.userId) {
    return {
      ok: false,
      status: 409,
      code: 'ACCOUNT_ALREADY_EXISTS',
      message: `Siswa ${student.name} sudah memiliki akun login. Gunakan tombol Generate Ulang Sandi jika siswa lupa kata sandi.`,
    }
  }

  const internalEmail = buildStudentInternalEmail(student.nisn)

  const conflictingUser = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.nisn, student.nisn), eq(users.email, internalEmail)))
    .limit(1)

  if (conflictingUser[0]) {
    return {
      ok: false,
      status: 409,
      code: 'NISN_ACCOUNT_EXISTS',
      message: `Akun dengan NISN ${student.nisn} sudah ada di sistem.`,
    }
  }

  const generatedPassword = generateCompliantPassword(12)
  const hashedPassword = await hashPassword(generatedPassword)
  const userId = randomUUID()
  const accountId = randomUUID()
  const now = new Date()

  const createdUser = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(users)
      .values({
        id: userId,
        name: student.name,
        email: internalEmail,
        emailVerified: true,
        nisn: student.nisn,
        role: USER_ROLES.STUDENT,
        mustChangePassword: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        nip: users.nip,
        nisn: users.nisn,
        role: users.role,
        mustChangePassword: users.mustChangePassword,
        createdAt: users.createdAt,
      })

    await tx.insert(accounts).values({
      id: accountId,
      accountId: userId,
      providerId: 'credential',
      userId,
      password: hashedPassword,
      createdAt: now,
      updatedAt: now,
    })

    await tx
      .update(students)
      .set({ userId, updatedAt: now })
      .where(eq(students.id, student.id))

    return inserted[0]
  })

  return {
    ok: true,
    data: {
      user: {
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        nip: createdUser.nip ?? null,
        nisn: createdUser.nisn ?? student.nisn,
        role: createdUser.role,
        mustChangePassword: createdUser.mustChangePassword,
        isHomeroomTeacher: false,
        createdAt: createdUser.createdAt.toISOString(),
      },
      generatedPassword,
      message:
        'Akun siswa berhasil dibuat. Bagikan NISN dan kata sandi awal ini karena hanya tampil satu kali.',
    },
  }
}

// Generate ulang kata sandi akun siswa langsung dari halaman daftar siswa
export async function regenerateStudentAccountPassword(
  studentId: string,
  actorUserId: string,
): Promise<MasterDataMutationResult<GeneratedUserPasswordResult>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const studentRows = await db
    .select({
      id: students.id,
      name: students.name,
      userId: students.userId,
    })
    .from(students)
    .where(eq(students.id, studentId))
    .limit(1)

  const student = studentRows[0]
  if (!student) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data siswa tidak ditemukan.',
    }
  }

  if (!student.userId) {
    return {
      ok: false,
      status: 400,
      code: 'STUDENT_HAS_NO_ACCOUNT',
      message: `Siswa ${student.name} belum memiliki akun login. Buat akun terlebih dahulu.`,
    }
  }

  return regenerateUserPassword(student.userId, actorUserId)
}

// ============================================================================
// 3. MATA PELAJARAN (/data-dasar/mata-pelajaran)
// ============================================================================

export async function listSubjects(params: SubjectSearchParams): Promise<SubjectListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const trimmedSearch = params.search.trim()
  const whereClause = trimmedSearch
    ? or(ilike(subjects.code, `%${trimmedSearch}%`), ilike(subjects.name, `%${trimmedSearch}%`))
    : undefined

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'name':
        return [sortOrder(subjects.name), asc(subjects.code)]
      case 'code':
      default:
        return [sortOrder(subjects.code), asc(subjects.name)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(subjects)
      .where(whereClause),
    db
      .select({
        id: subjects.id,
        code: subjects.code,
        name: subjects.name,
        assignmentCount: sql<number>`(SELECT count(*)::int FROM pengampu_mapel WHERE pengampu_mapel.mata_pelajaran_id = ${subjects.id})`,
        createdAt: subjects.createdAt,
      })
      .from(subjects)
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const items: SubjectDto[] = rows.map((row) => ({
    id: row.id,
    code: row.code,
    name: row.name,
    assignmentCount: Number(row.assignmentCount ?? 0),
    createdAt: row.createdAt.toISOString(),
  }))

  return {
    items,
    total: countRows[0]?.total ?? 0,
  }
}

export async function createSubject(
  input: SubjectFormValues,
): Promise<MasterDataMutationResult<{ item: SubjectDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const duplicate = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(ilike(subjects.code, input.code))
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'SUBJECT_CODE_EXISTS',
      message: `Kode mata pelajaran "${input.code}" sudah terdaftar.`,
    }
  }

  const inserted = await db
    .insert(subjects)
    .values({
      code: input.code,
      name: input.name,
    })
    .returning()

  const row = inserted[0]
  return {
    ok: true,
    data: {
      item: {
        id: row.id,
        code: row.code,
        name: row.name,
        assignmentCount: 0,
        createdAt: row.createdAt.toISOString(),
      },
      message: `Mata pelajaran ${row.name} berhasil ditambahkan.`,
    },
  }
}

export async function updateSubject(
  id: string,
  input: SubjectFormValues,
): Promise<MasterDataMutationResult<{ item: SubjectDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(eq(subjects.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Mata pelajaran tidak ditemukan.',
    }
  }

  const duplicate = await db
    .select({ id: subjects.id })
    .from(subjects)
    .where(and(ilike(subjects.code, input.code), ne(subjects.id, id)))
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'SUBJECT_CODE_EXISTS',
      message: `Kode mata pelajaran "${input.code}" sudah dipakai mata pelajaran lain.`,
    }
  }

  const updated = await db
    .update(subjects)
    .set({
      code: input.code,
      name: input.name,
      updatedAt: new Date(),
    })
    .where(eq(subjects.id, id))
    .returning()

  const countRef = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.subjectId, id))

  const row = updated[0]
  return {
    ok: true,
    data: {
      item: {
        id: row.id,
        code: row.code,
        name: row.name,
        assignmentCount: countRef[0]?.total ?? 0,
        createdAt: row.createdAt.toISOString(),
      },
      message: `Mata pelajaran ${row.name} berhasil diperbarui.`,
    },
  }
}

export async function deleteSubject(
  id: string,
): Promise<MasterDataMutationResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: subjects.id, name: subjects.name })
    .from(subjects)
    .where(eq(subjects.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Mata pelajaran tidak ditemukan.',
    }
  }

  const assignmentRef = await db
    .select({ id: subjectAssignments.id })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.subjectId, id))
    .limit(1)

  if (assignmentRef[0]) {
    return {
      ok: false,
      status: 409,
      code: 'SUBJECT_IN_USE',
      message:
        'Mata pelajaran tidak dapat dihapus karena masih digunakan pada penugasan mengajar.',
    }
  }

  await db.delete(subjects).where(eq(subjects.id, id))

  return {
    ok: true,
    data: {
      id,
      message: `Mata pelajaran ${existing[0].name} berhasil dihapus.`,
    },
  }
}

// ============================================================================
// 4. PENUGASAN MENGAJAR (/data-dasar/penugasan-mengajar)
// ============================================================================

export async function listSubjectAssignments(
  params: SubjectAssignmentSearchParams,
): Promise<SubjectAssignmentListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      items: [],
      total: 0,
      activeAcademicYear: null,
    }
  }

  const conditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]

  if (params.classId !== 'all' && isUuid(params.classId)) {
    conditions.push(eq(subjectAssignments.classId, params.classId))
  }

  if (params.teacherId !== 'all' && params.teacherId.trim().length > 0) {
    conditions.push(eq(subjectAssignments.teacherId, params.teacherId))
  }

  if (params.subjectId !== 'all' && isUuid(params.subjectId)) {
    conditions.push(eq(subjectAssignments.subjectId, params.subjectId))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchCondition = or(
      ilike(users.name, pattern),
      ilike(classes.name, pattern),
      ilike(subjects.name, pattern),
      ilike(subjects.code, pattern),
    )
    if (searchCondition) {
      conditions.push(searchCondition)
    }
  }

  const whereClause = and(...conditions)

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'teacherName':
        return [sortOrder(users.name), asc(classes.name)]
      case 'subjectName':
        return [sortOrder(subjects.name), asc(classes.name)]
      case 'className':
      default:
        return [sortOrder(classes.name), asc(subjects.name)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(subjectAssignments)
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(whereClause),
    db
      .select({
        id: subjectAssignments.id,
        teacherId: subjectAssignments.teacherId,
        teacherName: users.name,
        teacherNip: users.nip,
        classId: subjectAssignments.classId,
        className: classes.name,
        classGradeLevel: classes.gradeLevel,
        subjectId: subjectAssignments.subjectId,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        academicYearId: subjectAssignments.academicYearId,
        scheduleCount: sql<number>`(SELECT count(*)::int FROM jadwal_mengajar WHERE jadwal_mengajar.pengampu_mapel_id = ${subjectAssignments.id})`,
        createdAt: subjectAssignments.createdAt,
      })
      .from(subjectAssignments)
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const items: SubjectAssignmentDto[] = rows.map((row) => ({
    id: row.id,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    teacherNip: row.teacherNip ?? null,
    classId: row.classId,
    className: row.className,
    classGradeLevel: row.classGradeLevel,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    academicYearId: row.academicYearId,
    scheduleCount: Number(row.scheduleCount ?? 0),
    createdAt: row.createdAt.toISOString(),
  }))

  return {
    items,
    total: countRows[0]?.total ?? 0,
    activeAcademicYear,
  }
}

async function getSubjectAssignmentDtoById(id: string): Promise<SubjectAssignmentDto | null> {
  const db = getDb()
  const rows = await db
    .select({
      id: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      teacherName: users.name,
      teacherNip: users.nip,
      classId: subjectAssignments.classId,
      className: classes.name,
      classGradeLevel: classes.gradeLevel,
      subjectId: subjectAssignments.subjectId,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      academicYearId: subjectAssignments.academicYearId,
      scheduleCount: sql<number>`(SELECT count(*)::int FROM jadwal_mengajar WHERE jadwal_mengajar.pengampu_mapel_id = ${subjectAssignments.id})`,
      createdAt: subjectAssignments.createdAt,
    })
    .from(subjectAssignments)
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .where(eq(subjectAssignments.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  return {
    id: row.id,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    teacherNip: row.teacherNip ?? null,
    classId: row.classId,
    className: row.className,
    classGradeLevel: row.classGradeLevel,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    academicYearId: row.academicYearId,
    scheduleCount: Number(row.scheduleCount ?? 0),
    createdAt: row.createdAt.toISOString(),
  }
}

export async function createSubjectAssignment(
  input: SubjectAssignmentFormValues,
): Promise<MasterDataMutationResult<{ item: SubjectAssignmentDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Aktifkan satu tahun ajaran terlebih dahulu.',
    }
  }

  const [teacherRow, classRow, subjectRow] = await Promise.all([
    db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, input.teacherId), eq(users.role, USER_ROLES.TEACHER)))
      .limit(1),
    db
      .select({ id: classes.id, academicYearId: classes.academicYearId })
      .from(classes)
      .where(eq(classes.id, input.classId))
      .limit(1),
    db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, input.subjectId))
      .limit(1),
  ])

  if (!teacherRow[0]) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_TEACHER',
      message: 'Guru pengampu yang dipilih tidak ditemukan atau bukan akun Guru.',
    }
  }

  if (!classRow[0] || classRow[0].academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_CLASS',
      message: 'Kelas yang dipilih tidak berada pada tahun ajaran aktif.',
    }
  }

  if (!subjectRow[0]) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_SUBJECT',
      message: 'Mata pelajaran yang dipilih tidak ditemukan.',
    }
  }

  const duplicate = await db
    .select({ id: subjectAssignments.id })
    .from(subjectAssignments)
    .where(
      and(
        eq(subjectAssignments.classId, input.classId),
        eq(subjectAssignments.subjectId, input.subjectId),
        eq(subjectAssignments.academicYearId, activeAcademicYear.id),
      ),
    )
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'ASSIGNMENT_ALREADY_EXISTS',
      message:
        'Mata pelajaran tersebut sudah memiliki guru pengampu di kelas ini pada tahun ajaran aktif.',
    }
  }

  const inserted = await db
    .insert(subjectAssignments)
    .values({
      teacherId: input.teacherId,
      classId: input.classId,
      subjectId: input.subjectId,
      academicYearId: activeAcademicYear.id,
    })
    .returning({ id: subjectAssignments.id })

  const item = await getSubjectAssignmentDtoById(inserted[0].id)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Gagal memuat data penugasan setelah disimpan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: `Penugasan ${item.teacherName} (${item.subjectName} - ${item.className}) berhasil disimpan.`,
    },
  }
}

export async function updateSubjectAssignment(
  id: string,
  input: SubjectAssignmentFormValues,
): Promise<MasterDataMutationResult<{ item: SubjectAssignmentDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif.',
    }
  }

  const existing = await db
    .select({ id: subjectAssignments.id, academicYearId: subjectAssignments.academicYearId })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data penugasan mengajar tidak ditemukan.',
    }
  }

  const [teacherRow, classRow, subjectRow] = await Promise.all([
    db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, input.teacherId), eq(users.role, USER_ROLES.TEACHER)))
      .limit(1),
    db
      .select({ id: classes.id, academicYearId: classes.academicYearId })
      .from(classes)
      .where(eq(classes.id, input.classId))
      .limit(1),
    db
      .select({ id: subjects.id })
      .from(subjects)
      .where(eq(subjects.id, input.subjectId))
      .limit(1),
  ])

  if (!teacherRow[0]) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_TEACHER',
      message: 'Guru pengampu yang dipilih tidak valid.',
    }
  }

  if (!classRow[0] || classRow[0].academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_CLASS',
      message: 'Kelas yang dipilih tidak berada pada tahun ajaran aktif.',
    }
  }

  if (!subjectRow[0]) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_SUBJECT',
      message: 'Mata pelajaran yang dipilih tidak ditemukan.',
    }
  }

  const duplicate = await db
    .select({ id: subjectAssignments.id })
    .from(subjectAssignments)
    .where(
      and(
        eq(subjectAssignments.classId, input.classId),
        eq(subjectAssignments.subjectId, input.subjectId),
        eq(subjectAssignments.academicYearId, activeAcademicYear.id),
        ne(subjectAssignments.id, id),
      ),
    )
    .limit(1)

  if (duplicate[0]) {
    return {
      ok: false,
      status: 409,
      code: 'ASSIGNMENT_ALREADY_EXISTS',
      message:
        'Kombinasi kelas dan mata pelajaran tersebut sudah ditugaskan pada tahun ajaran aktif.',
    }
  }

  await db
    .update(subjectAssignments)
    .set({
      teacherId: input.teacherId,
      classId: input.classId,
      subjectId: input.subjectId,
      updatedAt: new Date(),
    })
    .where(eq(subjectAssignments.id, id))

  const item = await getSubjectAssignmentDtoById(id)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data penugasan mengajar tidak ditemukan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: 'Penugasan mengajar berhasil diperbarui.',
    },
  }
}

export async function deleteSubjectAssignment(
  id: string,
): Promise<MasterDataMutationResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: subjectAssignments.id })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data penugasan mengajar tidak ditemukan.',
    }
  }

  const [scheduleRef, journalRef, categoryRef] = await Promise.all([
    db
      .select({ id: teachingSchedules.id })
      .from(teachingSchedules)
      .where(eq(teachingSchedules.subjectAssignmentId, id))
      .limit(1),
    db
      .select({ id: teachingJournals.id })
      .from(teachingJournals)
      .where(eq(teachingJournals.subjectAssignmentId, id))
      .limit(1),
    db
      .select({ id: assessmentCategories.id })
      .from(assessmentCategories)
      .where(eq(assessmentCategories.subjectAssignmentId, id))
      .limit(1),
  ])

  if (scheduleRef[0] || journalRef[0] || categoryRef[0]) {
    return {
      ok: false,
      status: 409,
      code: 'ASSIGNMENT_IN_USE',
      message:
        'Penugasan tidak dapat dihapus karena masih memiliki jadwal mengajar, jurnal, atau kategori penilaian terkait.',
    }
  }

  await db.delete(subjectAssignments).where(eq(subjectAssignments.id, id))

  return {
    ok: true,
    data: {
      id,
      message: 'Penugasan mengajar berhasil dihapus.',
    },
  }
}
