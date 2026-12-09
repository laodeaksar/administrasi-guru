import { and, asc, desc, eq, gt, ilike, ne, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  classes,
  subjectAssignments,
  subjects,
  teachingSchedules,
  users,
} from '@/server/db/schema'
import {
  getCurrentWeekHolidayMarkers,
  getTodayCalendarInfo,
} from '@/server/modules/calendar/service'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { getSchoolDaysPerWeek } from '@/server/modules/settings/service'
import { DAY_OF_WEEK_LABELS } from '@/shared/constants/academic'
import { getSchoolDaysRangeLabel } from '@/shared/constants/calendar'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  TeachingScheduleFormValues,
  TeachingScheduleSearchParams,
} from '@/shared/schemas/schedule'
import type { AuthUser } from '@/shared/types/auth'
import type {
  ScheduleOptionsResponse,
  TeachingScheduleDto,
  TeachingScheduleListResponse,
} from '@/shared/types/schedule'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

function normalizeTimeHHMM(rawTime: string): string {
  return rawTime.trim().slice(0, 5)
}

export type ScheduleMutationResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 404 | 409; code: string; message: string }

// Mengambil opsi penugasan, kelas, dan guru untuk halaman Jadwal Mengajar (mengikuti hak akses peran)
export async function getScheduleOptions(user: AuthUser): Promise<ScheduleOptionsResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const [activeAcademicYear, schoolDaysPerWeek] = await Promise.all([
    getActiveAcademicYear(),
    getSchoolDaysPerWeek(),
  ])

  if (!activeAcademicYear) {
    return {
      schoolDaysPerWeek,
      activeAcademicYear: null,
      assignments: [],
      classes: [],
      teachers: [],
    }
  }

  const isTeacher = user.role === USER_ROLES.TEACHER

  const assignmentConditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]
  if (isTeacher) {
    assignmentConditions.push(eq(subjectAssignments.teacherId, user.id))
  }

  const assignmentRows = await db
    .select({
      id: subjectAssignments.id,
      classId: classes.id,
      className: classes.name,
      classGradeLevel: classes.gradeLevel,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      teacherEmail: users.email,
      teacherNip: users.nip,
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(and(...assignmentConditions))
    .orderBy(asc(classes.name), asc(subjects.name), asc(users.name))

  const classMap = new Map<
    string,
    { id: string; name: string; gradeLevel: string; academicYearId: string }
  >()
  const teacherMap = new Map<
    string,
    { id: string; name: string; email: string; nip: string | null }
  >()

  for (const row of assignmentRows) {
    if (!classMap.has(row.classId)) {
      classMap.set(row.classId, {
        id: row.classId,
        name: row.className,
        gradeLevel: row.classGradeLevel,
        academicYearId: activeAcademicYear.id,
      })
    }
    if (!teacherMap.has(row.teacherId)) {
      teacherMap.set(row.teacherId, {
        id: row.teacherId,
        name: row.teacherName,
        email: row.teacherEmail,
        nip: row.teacherNip ?? null,
      })
    }
  }

  return {
    schoolDaysPerWeek,
    activeAcademicYear,
    assignments: assignmentRows.map((row) => ({
      id: row.id,
      classId: row.classId,
      className: row.className,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      label: `${row.className} · ${row.subjectName} (${row.teacherName})`,
    })),
    classes: Array.from(classMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    teachers: isTeacher
      ? []
      : Array.from(teacherMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
  }
}

// Mengambil daftar jadwal mengajar pada tahun ajaran aktif (Guru selalu dibatasi hanya jadwal miliknya sendiri di server)
export async function listTeachingSchedules(
  params: TeachingScheduleSearchParams,
  user: AuthUser,
): Promise<TeachingScheduleListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const [activeAcademicYear, schoolDaysPerWeek] = await Promise.all([
    getActiveAcademicYear(),
    getSchoolDaysPerWeek(),
  ])

  const { todayDate, todayWeekday } = getTodayCalendarInfo()

  if (!activeAcademicYear) {
    return {
      items: [],
      total: 0,
      schoolDaysPerWeek,
      outOfRangeDayScheduleCount: 0,
      outOfRangeDays: [],
      activeAcademicYear: null,
      todayDate,
      todayWeekday,
      todayHolidays: [],
      weekHolidays: [],
    }
  }

  const conditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]

  // Pembatasan akses di server: Guru hanya melihat jadwal mengajarnya sendiri
  if (user.role === USER_ROLES.TEACHER) {
    conditions.push(eq(subjectAssignments.teacherId, user.id))
  } else if (params.teacherId !== 'all' && params.teacherId.trim().length > 0) {
    conditions.push(eq(subjectAssignments.teacherId, params.teacherId))
  }

  if (params.day >= 1 && params.day <= 7) {
    conditions.push(eq(teachingSchedules.dayOfWeek, params.day))
  }

  if (params.classId !== 'all' && isUuid(params.classId)) {
    conditions.push(eq(subjectAssignments.classId, params.classId))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchCondition = or(
      ilike(classes.name, pattern),
      ilike(subjects.name, pattern),
      ilike(subjects.code, pattern),
      ilike(users.name, pattern),
    )
    if (searchCondition) {
      conditions.push(searchCondition)
    }
  }

  const whereClause = and(...conditions)

  const sortOrder = params.sortDir === 'desc' ? desc : asc
  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'startTime':
        return [sortOrder(teachingSchedules.startTime), asc(teachingSchedules.dayOfWeek)]
      case 'className':
        return [sortOrder(classes.name), asc(teachingSchedules.dayOfWeek), asc(teachingSchedules.startTime)]
      case 'subjectName':
        return [sortOrder(subjects.name), asc(teachingSchedules.dayOfWeek), asc(teachingSchedules.startTime)]
      case 'teacherName':
        return [sortOrder(users.name), asc(teachingSchedules.dayOfWeek), asc(teachingSchedules.startTime)]
      case 'dayOfWeek':
      default:
        return [sortOrder(teachingSchedules.dayOfWeek), asc(teachingSchedules.startTime), asc(classes.name)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(teachingSchedules)
      .innerJoin(subjectAssignments, eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .where(whereClause),
    db
      .select({
        id: teachingSchedules.id,
        subjectAssignmentId: teachingSchedules.subjectAssignmentId,
        dayOfWeek: teachingSchedules.dayOfWeek,
        startTime: teachingSchedules.startTime,
        endTime: teachingSchedules.endTime,
        classId: classes.id,
        className: classes.name,
        classGradeLevel: classes.gradeLevel,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        teacherId: users.id,
        teacherName: users.name,
        createdAt: teachingSchedules.createdAt,
      })
      .from(teachingSchedules)
      .innerJoin(subjectAssignments, eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const items: TeachingScheduleDto[] = rows.map((row) => ({
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    dayOfWeek: row.dayOfWeek,
    startTime: normalizeTimeHHMM(row.startTime),
    endTime: normalizeTimeHHMM(row.endTime),
    classId: row.classId,
    className: row.className,
    classGradeLevel: row.classGradeLevel,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    createdAt: row.createdAt.toISOString(),
  }))

  const outOfRangeConditions = [
    eq(subjectAssignments.academicYearId, activeAcademicYear.id),
    gt(teachingSchedules.dayOfWeek, schoolDaysPerWeek),
  ]
  if (user.role === USER_ROLES.TEACHER) {
    outOfRangeConditions.push(eq(subjectAssignments.teacherId, user.id))
  }

  const [weekHolidayInfo, outOfRangeRows] = await Promise.all([
    getCurrentWeekHolidayMarkers(activeAcademicYear.id, todayDate, schoolDaysPerWeek),
    db
      .select({ dayOfWeek: teachingSchedules.dayOfWeek })
      .from(teachingSchedules)
      .innerJoin(subjectAssignments, eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id))
      .where(and(...outOfRangeConditions)),
  ])

  const outOfRangeDays = Array.from(new Set(outOfRangeRows.map((r) => r.dayOfWeek))).sort(
    (a, b) => a - b,
  )

  return {
    items,
    total: countRows[0]?.total ?? 0,
    schoolDaysPerWeek,
    outOfRangeDayScheduleCount: outOfRangeRows.length,
    outOfRangeDays,
    activeAcademicYear,
    todayDate,
    todayWeekday,
    todayHolidays: weekHolidayInfo.todayHolidays,
    weekHolidays: weekHolidayInfo.weekHolidays,
  }
}

async function getScheduleDtoById(id: string): Promise<TeachingScheduleDto | null> {
  const db = getDb()
  const rows = await db
    .select({
      id: teachingSchedules.id,
      subjectAssignmentId: teachingSchedules.subjectAssignmentId,
      dayOfWeek: teachingSchedules.dayOfWeek,
      startTime: teachingSchedules.startTime,
      endTime: teachingSchedules.endTime,
      classId: classes.id,
      className: classes.name,
      classGradeLevel: classes.gradeLevel,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      createdAt: teachingSchedules.createdAt,
    })
    .from(teachingSchedules)
    .innerJoin(subjectAssignments, eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(eq(teachingSchedules.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) return null

  return {
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    dayOfWeek: row.dayOfWeek,
    startTime: normalizeTimeHHMM(row.startTime),
    endTime: normalizeTimeHHMM(row.endTime),
    classId: row.classId,
    className: row.className,
    classGradeLevel: row.classGradeLevel,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    createdAt: row.createdAt.toISOString(),
  }
}

// Memeriksa bentrok jadwal pada hari dan rentang jam yang sama untuk kelas atau guru yang sama
async function checkScheduleConflict(params: {
  academicYearId: string
  dayOfWeek: number
  startTime: string
  endTime: string
  classId: string
  teacherId: string
  excludeScheduleId?: string
}): Promise<string | null> {
  const db = getDb()

  const conditions = [
    eq(subjectAssignments.academicYearId, params.academicYearId),
    eq(teachingSchedules.dayOfWeek, params.dayOfWeek),
    or(
      eq(subjectAssignments.classId, params.classId),
      eq(subjectAssignments.teacherId, params.teacherId),
    ),
  ]

  if (params.excludeScheduleId) {
    conditions.push(ne(teachingSchedules.id, params.excludeScheduleId))
  }

  const sameDayRows = await db
    .select({
      startTime: teachingSchedules.startTime,
      endTime: teachingSchedules.endTime,
      classId: subjectAssignments.classId,
      className: classes.name,
      teacherId: subjectAssignments.teacherId,
      teacherName: users.name,
      subjectName: subjects.name,
    })
    .from(teachingSchedules)
    .innerJoin(subjectAssignments, eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(and(...conditions))

  const dayLabel = DAY_OF_WEEK_LABELS[params.dayOfWeek] ?? `Hari ${params.dayOfWeek}`

  for (const row of sameDayRows) {
    const existingStart = normalizeTimeHHMM(row.startTime)
    const existingEnd = normalizeTimeHHMM(row.endTime)

    // Bentrok jika rentang waktu saling tumpang tindih (startA < endB && startB < endA)
    if (params.startTime < existingEnd && existingStart < params.endTime) {
      if (row.classId === params.classId) {
        return `Jadwal bentrok di kelas ${row.className} pada hari ${dayLabel} (${existingStart}–${existingEnd} untuk ${row.subjectName}).`
      }
      return `Guru ${row.teacherName} sudah memiliki jadwal pada hari ${dayLabel} (${existingStart}–${existingEnd} di kelas ${row.className}).`
    }
  }

  return null
}

// Menambah jadwal mengajar baru (khusus Admin sesuai keputusan Project Owner)
export async function createTeachingSchedule(
  input: TeachingScheduleFormValues,
): Promise<ScheduleMutationResult<{ item: TeachingScheduleDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const [activeAcademicYear, schoolDaysPerWeek] = await Promise.all([
    getActiveAcademicYear(),
    getSchoolDaysPerWeek(),
  ])

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Aktifkan satu tahun ajaran terlebih dahulu.',
    }
  }

  // Validasi server: tolak hari di luar pola hari masuk sekolah aktif (5 = Senin–Jumat, 6 = Senin–Sabtu)
  if (input.dayOfWeek > schoolDaysPerWeek) {
    const dayLabel = DAY_OF_WEEK_LABELS[input.dayOfWeek] ?? `Hari ${input.dayOfWeek}`
    return {
      ok: false,
      status: 400,
      code: 'DAY_OUTSIDE_SCHOOL_DAYS',
      message: `Hari ${dayLabel} berada di luar pola hari masuk sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}). Ubah pola hari masuk di Pengaturan Identitas Sekolah jika ingin mengaktifkannya.`,
    }
  }

  const assignmentRows = await db
    .select({
      id: subjectAssignments.id,
      classId: subjectAssignments.classId,
      teacherId: subjectAssignments.teacherId,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.id, input.subjectAssignmentId))
    .limit(1)

  const assignment = assignmentRows[0]
  if (!assignment || assignment.academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ASSIGNMENT',
      message: 'Penugasan mengajar tidak ditemukan pada tahun ajaran aktif.',
    }
  }

  const conflictMessage = await checkScheduleConflict({
    academicYearId: activeAcademicYear.id,
    dayOfWeek: input.dayOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
    classId: assignment.classId,
    teacherId: assignment.teacherId,
  })

  if (conflictMessage) {
    return {
      ok: false,
      status: 409,
      code: 'SCHEDULE_CONFLICT',
      message: conflictMessage,
    }
  }

  const inserted = await db
    .insert(teachingSchedules)
    .values({
      subjectAssignmentId: input.subjectAssignmentId,
      dayOfWeek: input.dayOfWeek,
      startTime: `${input.startTime}:00`,
      endTime: `${input.endTime}:00`,
    })
    .returning({ id: teachingSchedules.id })

  const item = await getScheduleDtoById(inserted[0].id)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Gagal memuat data jadwal setelah disimpan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: 'Jadwal mengajar berhasil ditambahkan.',
    },
  }
}

// Mengubah jadwal mengajar (khusus Admin)
export async function updateTeachingSchedule(
  id: string,
  input: TeachingScheduleFormValues,
): Promise<ScheduleMutationResult<{ item: TeachingScheduleDto; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const [activeAcademicYear, schoolDaysPerWeek] = await Promise.all([
    getActiveAcademicYear(),
    getSchoolDaysPerWeek(),
  ])

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif.',
    }
  }

  // Validasi server: tolak hari di luar pola hari masuk sekolah aktif (5 = Senin–Jumat, 6 = Senin–Sabtu)
  if (input.dayOfWeek > schoolDaysPerWeek) {
    const dayLabel = DAY_OF_WEEK_LABELS[input.dayOfWeek] ?? `Hari ${input.dayOfWeek}`
    return {
      ok: false,
      status: 400,
      code: 'DAY_OUTSIDE_SCHOOL_DAYS',
      message: `Hari ${dayLabel} berada di luar pola hari masuk sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}). Pindahkan ke ${getSchoolDaysRangeLabel(schoolDaysPerWeek)} atau ubah pola di Pengaturan Identitas Sekolah.`,
    }
  }

  const existing = await db
    .select({ id: teachingSchedules.id })
    .from(teachingSchedules)
    .where(eq(teachingSchedules.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data jadwal mengajar tidak ditemukan.',
    }
  }

  const assignmentRows = await db
    .select({
      id: subjectAssignments.id,
      classId: subjectAssignments.classId,
      teacherId: subjectAssignments.teacherId,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.id, input.subjectAssignmentId))
    .limit(1)

  const assignment = assignmentRows[0]
  if (!assignment || assignment.academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ASSIGNMENT',
      message: 'Penugasan mengajar tidak ditemukan pada tahun ajaran aktif.',
    }
  }

  const conflictMessage = await checkScheduleConflict({
    academicYearId: activeAcademicYear.id,
    dayOfWeek: input.dayOfWeek,
    startTime: input.startTime,
    endTime: input.endTime,
    classId: assignment.classId,
    teacherId: assignment.teacherId,
    excludeScheduleId: id,
  })

  if (conflictMessage) {
    return {
      ok: false,
      status: 409,
      code: 'SCHEDULE_CONFLICT',
      message: conflictMessage,
    }
  }

  await db
    .update(teachingSchedules)
    .set({
      subjectAssignmentId: input.subjectAssignmentId,
      dayOfWeek: input.dayOfWeek,
      startTime: `${input.startTime}:00`,
      endTime: `${input.endTime}:00`,
      updatedAt: new Date(),
    })
    .where(eq(teachingSchedules.id, id))

  const item = await getScheduleDtoById(id)
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data jadwal mengajar tidak ditemukan.',
    }
  }

  return {
    ok: true,
    data: {
      item,
      message: 'Jadwal mengajar berhasil diperbarui.',
    },
  }
}

// Menghapus jadwal mengajar (khusus Admin)
export async function deleteTeachingSchedule(
  id: string,
): Promise<ScheduleMutationResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existing = await db
    .select({ id: teachingSchedules.id })
    .from(teachingSchedules)
    .where(eq(teachingSchedules.id, id))
    .limit(1)

  if (!existing[0]) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Data jadwal mengajar tidak ditemukan.',
    }
  }

  await db.delete(teachingSchedules).where(eq(teachingSchedules.id, id))

  return {
    ok: true,
    data: {
      id,
      message: 'Jadwal mengajar berhasil dihapus.',
    },
  }
}
