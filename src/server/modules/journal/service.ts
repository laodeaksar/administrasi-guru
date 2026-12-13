import { and, asc, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  classes,
  classMembers,
  studentAttendances,
  students,
  subjectAssignments,
  subjects,
  teachingDocuments,
  teachingJournals,
  teachingSchedules,
  users,
} from '@/server/db/schema'
import { getHolidayMarkersForDate } from '@/server/modules/calendar/service'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { getSchoolDaysPerWeek } from '@/server/modules/settings/service'
import { listModulAjarOptionsForAssignment } from '@/server/modules/teaching-document/service'
import { DAY_OF_WEEK_LABELS, type AttendanceStatus } from '@/shared/constants/academic'
import { CALENDAR_EVENT_LABELS, getSchoolDaysRangeLabel } from '@/shared/constants/calendar'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  JournalSearchParams,
  SaveJournalWithAttendancePayload,
} from '@/shared/schemas/journal'
import type { AuthUser } from '@/shared/types/auth'
import type {
  JournalAssignmentOptionDto,
  JournalAttendanceSummaryDto,
  JournalOptionsResponse,
  JournalPreparationResponse,
  JournalScheduleSlotOptionDto,
  StudentAttendanceRowDto,
  TeachingJournalDetailDto,
  TeachingJournalListItemDto,
  TeachingJournalListResponse,
} from '@/shared/types/journal'
import {
  getIsoWeekdayFromDateString,
  getTodayIsoDate,
  getTodayIsoDateInTimeZone,
  normalizeTimeHHMM,
} from '@/shared/utils/date-time'
import { isUuid } from '@/shared/utils/uuid'

export type JournalServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404 | 409; code: string; message: string }

function emptyAttendanceSummary(): JournalAttendanceSummaryDto {
  return { present: 0, sick: 0, excused: 0, absent: 0, total: 0 }
}

// Mengambil daftar opsi penugasan, jadwal guru, kelas, dan guru untuk halaman Jurnal Mengajar
export async function getJournalOptions(user: AuthUser): Promise<JournalOptionsResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      activeAcademicYear: null,
      assignments: [],
      teacherSchedules: [],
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
      subjectId: subjects.id,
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

  const assignments: JournalAssignmentOptionDto[] = assignmentRows.map((row) => ({
    id: row.id,
    classId: row.classId,
    className: row.className,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    label: isTeacher
      ? `${row.className} · ${row.subjectName} (${row.subjectCode})`
      : `${row.className} · ${row.subjectName} — ${row.teacherName}`,
  }))

  let teacherSchedules: JournalScheduleSlotOptionDto[] = []
  if (isTeacher && assignments.length > 0) {
    const assignmentIds = assignments.map((item) => item.id)
    const schoolDaysPerWeek = await getSchoolDaysPerWeek()
    const scheduleRows = await db
      .select({
        scheduleId: teachingSchedules.id,
        subjectAssignmentId: teachingSchedules.subjectAssignmentId,
        dayOfWeek: teachingSchedules.dayOfWeek,
        startTime: teachingSchedules.startTime,
        endTime: teachingSchedules.endTime,
        className: classes.name,
        subjectName: subjects.name,
      })
      .from(teachingSchedules)
      .innerJoin(subjectAssignments, eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(
        and(
          inArray(teachingSchedules.subjectAssignmentId, assignmentIds),
          lte(teachingSchedules.dayOfWeek, schoolDaysPerWeek),
        ),
      )
      .orderBy(asc(teachingSchedules.dayOfWeek), asc(teachingSchedules.startTime))

    teacherSchedules = scheduleRows.map((row) => {
      const dayLabel = DAY_OF_WEEK_LABELS[row.dayOfWeek] ?? `Hari ${row.dayOfWeek}`
      const start = normalizeTimeHHMM(row.startTime)
      const end = normalizeTimeHHMM(row.endTime)
      return {
        scheduleId: row.scheduleId,
        subjectAssignmentId: row.subjectAssignmentId,
        dayOfWeek: row.dayOfWeek,
        startTime: start,
        endTime: end,
        className: row.className,
        subjectName: row.subjectName,
        label: `${dayLabel}, ${start}–${end} · ${row.className} — ${row.subjectName}`,
      }
    })
  }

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
    activeAcademicYear,
    assignments,
    teacherSchedules,
    classes: Array.from(classMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    teachers: isTeacher
      ? []
      : Array.from(teacherMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
  }
}

// Mengambil ringkasan jumlah Hadir/Sakit/Izin/Alpa untuk sekumpulan ID jurnal
async function getAttendanceSummariesByJournalIds(
  journalIds: string[],
): Promise<Map<string, JournalAttendanceSummaryDto>> {
  const summaryMap = new Map<string, JournalAttendanceSummaryDto>()
  if (journalIds.length === 0) {
    return summaryMap
  }

  const db = getDb()
  const rows = await db
    .select({
      journalId: studentAttendances.teachingJournalId,
      status: studentAttendances.status,
      count: sql<number>`count(*)::int`,
    })
    .from(studentAttendances)
    .where(inArray(studentAttendances.teachingJournalId, journalIds))
    .groupBy(studentAttendances.teachingJournalId, studentAttendances.status)

  for (const row of rows) {
    const current = summaryMap.get(row.journalId) ?? emptyAttendanceSummary()
    const count = Number(row.count ?? 0)
    if (row.status === 'hadir') current.present += count
    else if (row.status === 'sakit') current.sick += count
    else if (row.status === 'izin') current.excused += count
    else if (row.status === 'alpa') current.absent += count
    current.total += count
    summaryMap.set(row.journalId, current)
  }

  return summaryMap
}

// Mengambil daftar jurnal mengajar pada tahun ajaran aktif dengan pencarian, rentang tanggal, filter, dan pagination
export async function listTeachingJournals(
  params: JournalSearchParams,
  user: AuthUser,
): Promise<TeachingJournalListResponse> {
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

  // Pembatasan akses di server: Guru hanya melihat jurnal dari penugasan mengajarnya sendiri
  if (user.role === USER_ROLES.TEACHER) {
    conditions.push(eq(subjectAssignments.teacherId, user.id))
  } else if (params.teacherId !== 'all' && params.teacherId.trim().length > 0) {
    conditions.push(eq(subjectAssignments.teacherId, params.teacherId))
  }

  if (params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)) {
    conditions.push(eq(teachingJournals.subjectAssignmentId, params.subjectAssignmentId))
  }

  if (params.classId !== 'all' && isUuid(params.classId)) {
    conditions.push(eq(subjectAssignments.classId, params.classId))
  }

  if (params.dateFrom) {
    conditions.push(gte(teachingJournals.date, params.dateFrom))
  }

  if (params.dateTo) {
    conditions.push(lte(teachingJournals.date, params.dateTo))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchCondition = or(
      ilike(teachingJournals.topic, pattern),
      ilike(teachingJournals.incidentNotes, pattern),
      ilike(teachingJournals.reflection, pattern),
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
      case 'meetingNumber':
        return [sortOrder(teachingJournals.meetingNumber), desc(teachingJournals.date)]
      case 'className':
        return [sortOrder(classes.name), desc(teachingJournals.date)]
      case 'subjectName':
        return [sortOrder(subjects.name), desc(teachingJournals.date)]
      case 'teacherName':
        return [sortOrder(users.name), desc(teachingJournals.date)]
      case 'date':
      default:
        return [sortOrder(teachingJournals.date), desc(teachingJournals.meetingNumber)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(teachingJournals)
      .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .where(whereClause),
    db
      .select({
        id: teachingJournals.id,
        subjectAssignmentId: teachingJournals.subjectAssignmentId,
        date: teachingJournals.date,
        meetingNumber: teachingJournals.meetingNumber,
        topic: teachingJournals.topic,
        incidentNotes: teachingJournals.incidentNotes,
        reflection: teachingJournals.reflection,
        teachingDocumentId: teachingJournals.teachingMaterialId,
        teachingDocumentTitle: teachingDocuments.title,
        classId: classes.id,
        className: classes.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        teacherId: users.id,
        teacherName: users.name,
        createdAt: teachingJournals.createdAt,
        updatedAt: teachingJournals.updatedAt,
      })
      .from(teachingJournals)
      .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .leftJoin(teachingDocuments, eq(teachingJournals.teachingMaterialId, teachingDocuments.id))
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const summaryMap = await getAttendanceSummariesByJournalIds(rows.map((row) => row.id))

  const items: TeachingJournalListItemDto[] = rows.map((row) => ({
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    date: row.date,
    meetingNumber: row.meetingNumber,
    topic: row.topic,
    incidentNotes: row.incidentNotes ?? null,
    reflection: row.reflection ?? null,
    teachingDocumentId: row.teachingDocumentId ?? null,
    teachingDocumentTitle: row.teachingDocumentTitle ?? null,
    classId: row.classId,
    className: row.className,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    attendanceSummary: summaryMap.get(row.id) ?? emptyAttendanceSummary(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }))

  return {
    items,
    total: countRows[0]?.total ?? 0,
    activeAcademicYear,
  }
}

// Mempersiapkan form catat/ubah jurnal + daftar siswa presensi untuk penugasan dan tanggal tertentu (khusus Guru pemilik)
export async function prepareJournalForm(params: {
  subjectAssignmentId: string
  date: string
  user: AuthUser
}): Promise<JournalServiceResult<JournalPreparationResponse>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Hubungi Admin sekolah.',
    }
  }

  const assignmentRows = await db
    .select({
      id: subjectAssignments.id,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(eq(subjectAssignments.id, params.subjectAssignmentId))
    .limit(1)

  const assignment = assignmentRows[0]
  if (!assignment || assignment.academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 404,
      code: 'ASSIGNMENT_NOT_FOUND',
      message: 'Penugasan mengajar tidak ditemukan pada tahun ajaran aktif.',
    }
  }

  // Pemeriksaan kepemilikan di server: Guru hanya boleh mengisi penugasan miliknya
  if (assignment.teacherId !== params.user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mencatat jurnal untuk kelas dan mata pelajaran yang Anda ampu.',
    }
  }

  // Ambil daftar siswa anggota kelas pada tahun ajaran aktif (siswa aktif)
  const rosterRows = await db
    .select({
      studentId: students.id,
      nisn: students.nisn,
      studentName: students.name,
      gender: students.gender,
    })
    .from(classMembers)
    .innerJoin(students, eq(classMembers.studentId, students.id))
    .where(
      and(
        eq(classMembers.classId, assignment.classId),
        eq(classMembers.academicYearId, activeAcademicYear.id),
        eq(students.isActive, true),
      ),
    )
    .orderBy(asc(students.name), asc(students.nisn))

  // Cek apakah jurnal untuk penugasan dan tanggal yang sama sudah ada (agar langsung dibuka untuk diedit, tidak ganda)
  const existingJournalRows = await db
    .select()
    .from(teachingJournals)
    .where(
      and(
        eq(teachingJournals.subjectAssignmentId, assignment.id),
        eq(teachingJournals.date, params.date),
      ),
    )
    .limit(1)

  const existingJournal = existingJournalRows[0]
  const [holidaysOnDate, availableModules, schoolDaysPerWeek] = await Promise.all([
    getHolidayMarkersForDate(
      activeAcademicYear.id,
      existingJournal ? existingJournal.date : params.date,
    ),
    listModulAjarOptionsForAssignment(assignment.id),
    getSchoolDaysPerWeek(),
  ])

  const assignmentDto: JournalAssignmentOptionDto = {
    id: assignment.id,
    classId: assignment.classId,
    className: assignment.className,
    subjectId: assignment.subjectId,
    subjectCode: assignment.subjectCode,
    subjectName: assignment.subjectName,
    teacherId: assignment.teacherId,
    teacherName: assignment.teacherName,
    label: `${assignment.className} · ${assignment.subjectName} (${assignment.subjectCode})`,
  }

  if (existingJournal) {
    const existingAttendances = await db
      .select({
        studentId: studentAttendances.studentId,
        status: studentAttendances.status,
        notes: studentAttendances.notes,
        nisn: students.nisn,
        studentName: students.name,
        gender: students.gender,
      })
      .from(studentAttendances)
      .innerJoin(students, eq(studentAttendances.studentId, students.id))
      .where(eq(studentAttendances.teachingJournalId, existingJournal.id))

    const existingMap = new Map(existingAttendances.map((row) => [row.studentId, row]))
    const mergedAttendances: StudentAttendanceRowDto[] = rosterRows.map((student) => {
      const saved = existingMap.get(student.studentId)
      return {
        studentId: student.studentId,
        nisn: student.nisn,
        studentName: student.studentName,
        gender: student.gender,
        status: (saved?.status ?? 'hadir') as AttendanceStatus,
        notes: saved?.notes ?? '',
      }
    })

    // Sertakan siswa yang sebelumnya tercatat di presensi jurnal ini meski status aktifnya berubah kemudian
    const rosterIds = new Set(rosterRows.map((s) => s.studentId))
    for (const saved of existingAttendances) {
      if (!rosterIds.has(saved.studentId)) {
        mergedAttendances.push({
          studentId: saved.studentId,
          nisn: saved.nisn,
          studentName: saved.studentName,
          gender: saved.gender,
          status: saved.status,
          notes: saved.notes ?? '',
        })
      }
    }

    return {
      ok: true,
      data: {
        mode: 'edit',
        activeAcademicYear,
        assignment: assignmentDto,
        date: existingJournal.date,
        journalId: existingJournal.id,
        meetingNumber: existingJournal.meetingNumber,
        topic: existingJournal.topic,
        incidentNotes: existingJournal.incidentNotes ?? '',
        reflection: existingJournal.reflection ?? '',
        teachingDocumentId: existingJournal.teachingMaterialId ?? null,
        availableModules,
        holidaysOnDate,
        schoolDaysPerWeek,
        attendances: mergedAttendances,
      },
    }
  }

  // Hitung saran nomor pertemuan berikutnya untuk penugasan ini
  const maxMeetingRows = await db
    .select({
      maxMeeting: sql<number>`coalesce(max(${teachingJournals.meetingNumber}), 0)::int`,
    })
    .from(teachingJournals)
    .where(eq(teachingJournals.subjectAssignmentId, assignment.id))

  const nextMeetingNumber = Number(maxMeetingRows[0]?.maxMeeting ?? 0) + 1

  return {
    ok: true,
    data: {
      mode: 'create',
      activeAcademicYear,
      assignment: assignmentDto,
      date: params.date,
      journalId: null,
      meetingNumber: nextMeetingNumber,
      topic: '',
      incidentNotes: '',
      reflection: '',
      teachingDocumentId: null,
      availableModules,
      holidaysOnDate,
      schoolDaysPerWeek,
      attendances: rosterRows.map((student) => ({
        studentId: student.studentId,
        nisn: student.nisn,
        studentName: student.studentName,
        gender: student.gender,
        status: 'hadir',
        notes: '',
      })),
    },
  }
}

// Membaca detail satu jurnal beserta daftar presensi siswanya (Guru hanya milik sendiri; Admin & Kepsek semua)
export async function getTeachingJournalDetail(
  journalId: string,
  user: AuthUser,
): Promise<JournalServiceResult<TeachingJournalDetailDto>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: teachingJournals.id,
      subjectAssignmentId: teachingJournals.subjectAssignmentId,
      date: teachingJournals.date,
      meetingNumber: teachingJournals.meetingNumber,
      topic: teachingJournals.topic,
      incidentNotes: teachingJournals.incidentNotes,
      reflection: teachingJournals.reflection,
      teachingDocumentId: teachingJournals.teachingMaterialId,
      teachingDocumentTitle: teachingDocuments.title,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      createdAt: teachingJournals.createdAt,
      updatedAt: teachingJournals.updatedAt,
    })
    .from(teachingJournals)
    .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(teachingDocuments, eq(teachingJournals.teachingMaterialId, teachingDocuments.id))
    .where(eq(teachingJournals.id, journalId))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Jurnal mengajar tidak ditemukan.',
    }
  }

  if (user.role === USER_ROLES.TEACHER && row.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki akses untuk melihat jurnal mengajar guru lain.',
    }
  }

  const attendanceRows = await db
    .select({
      studentId: students.id,
      nisn: students.nisn,
      studentName: students.name,
      gender: students.gender,
      status: studentAttendances.status,
      notes: studentAttendances.notes,
    })
    .from(studentAttendances)
    .innerJoin(students, eq(studentAttendances.studentId, students.id))
    .where(eq(studentAttendances.teachingJournalId, row.id))
    .orderBy(asc(students.name), asc(students.nisn))

  const summary = emptyAttendanceSummary()
  for (const att of attendanceRows) {
    if (att.status === 'hadir') summary.present += 1
    else if (att.status === 'sakit') summary.sick += 1
    else if (att.status === 'izin') summary.excused += 1
    else if (att.status === 'alpa') summary.absent += 1
    summary.total += 1
  }

  return {
    ok: true,
    data: {
      id: row.id,
      subjectAssignmentId: row.subjectAssignmentId,
      date: row.date,
      meetingNumber: row.meetingNumber,
      topic: row.topic,
      incidentNotes: row.incidentNotes ?? null,
      reflection: row.reflection ?? null,
      teachingDocumentId: row.teachingDocumentId ?? null,
      teachingDocumentTitle: row.teachingDocumentTitle ?? null,
      classId: row.classId,
      className: row.className,
      subjectId: row.subjectId,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      attendanceSummary: summary,
      attendances: attendanceRows.map((att) => ({
        studentId: att.studentId,
        nisn: att.nisn,
        studentName: att.studentName,
        gender: att.gender,
        status: att.status,
        notes: att.notes ?? '',
      })),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  }
}

// Menyimpan jurnal mengajar dan presensi seluruh siswa secara ATOMIK dalam satu transaksi database.
// Jika jurnal untuk penugasan dan tanggal yang sama sudah ada, data diperbarui (tidak digandakan).
export async function saveJournalWithAttendance(
  input: SaveJournalWithAttendancePayload,
  user: AuthUser,
): Promise<JournalServiceResult<{ journalId: string; mode: 'created' | 'updated'; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Hubungi Admin sekolah.',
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
      status: 404,
      code: 'ASSIGNMENT_NOT_FOUND',
      message: 'Penugasan mengajar tidak ditemukan pada tahun ajaran aktif.',
    }
  }

  // Pemeriksaan hak akses di server: Guru hanya boleh menyimpan penugasan miliknya
  if (assignment.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengisi jurnal dan presensi untuk penugasan mengajar Anda sendiri.',
    }
  }

  // Validasi opsional Modul Ajar terkait: jika diisi, wajib berupa Modul Ajar milik penugasan yang sama
  const linkedTeachingDocumentId = input.teachingDocumentId ?? null
  if (linkedTeachingDocumentId) {
    const docRows = await db
      .select({
        id: teachingDocuments.id,
        type: teachingDocuments.type,
        subjectAssignmentId: teachingDocuments.subjectAssignmentId,
      })
      .from(teachingDocuments)
      .where(eq(teachingDocuments.id, linkedTeachingDocumentId))
      .limit(1)

    const doc = docRows[0]
    if (!doc) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_TEACHING_DOCUMENT',
        message: 'Modul Ajar yang dipilih tidak ditemukan.',
      }
    }
    if (doc.subjectAssignmentId !== assignment.id) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN',
        message: 'Modul Ajar yang ditautkan harus berasal dari kelas dan mata pelajaran yang sama.',
      }
    }
    if (doc.type !== 'modul_ajar') {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_TEACHING_DOCUMENT_TYPE',
        message: 'Dokumen perangkat ajar yang ditautkan ke jurnal harus berjenis Modul Ajar.',
      }
    }
  }

  // Validasi keutuhan daftar siswa di kelas tersebut agar tidak ada ID siswa asing atau duplikat
  const memberRows = await db
    .select({
      studentId: classMembers.studentId,
      isActive: students.isActive,
    })
    .from(classMembers)
    .innerJoin(students, eq(classMembers.studentId, students.id))
    .where(
      and(
        eq(classMembers.classId, assignment.classId),
        eq(classMembers.academicYearId, activeAcademicYear.id),
      ),
    )

  const validClassStudentIds = new Set(memberRows.map((m) => m.studentId))
  const activeClassStudentIds = new Set(
    memberRows.filter((m) => m.isActive).map((m) => m.studentId),
  )

  // Perbandingan tanggal hari ini memperhitungkan zona waktu Indonesia (Asia/Jakarta) dan zona waktu server
  // agar tidak terjadi penolakan palsu saat pergantian tengah malam
  const todayJakarta = getTodayIsoDateInTimeZone('Asia/Jakarta')
  const todayServerLocal = getTodayIsoDate()
  const minTodayIso = todayJakarta < todayServerLocal ? todayJakarta : todayServerLocal
  const maxTodayIso = todayJakarta > todayServerLocal ? todayJakarta : todayServerLocal
  const isFutureDateAllowedWithoutAttendance = input.date > minTodayIso
  const isStrictlyFutureDate = input.date > maxTodayIso

  // Tolak kiriman data presensi siswa bila tanggal pertemuan jelas melewati hari ini
  if (isStrictlyFutureDate && input.attendances.length > 0) {
    return {
      ok: false,
      status: 400,
      code: 'FUTURE_ATTENDANCE_NOT_ALLOWED',
      message:
        'Presensi siswa belum dapat dicatat untuk tanggal pertemuan yang melewati hari ini. Simpan catatan jurnal saja, lalu lengkapi presensi saat harinya tiba.',
    }
  }

  const seenStudentIds = new Set<string>()
  for (const entry of input.attendances) {
    if (seenStudentIds.has(entry.studentId)) {
      return {
        ok: false,
        status: 400,
        code: 'DUPLICATE_STUDENT_ATTENDANCE',
        message: 'Terdapat data presensi siswa yang ganda dalam kiriman formulir.',
      }
    }
    if (!validClassStudentIds.has(entry.studentId)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_CLASS_STUDENT',
        message: 'Ada siswa yang tidak terdaftar di kelas pada tahun ajaran aktif.',
      }
    }
    seenStudentIds.add(entry.studentId)
  }

  // Untuk tanggal hari ini atau sudah lewat, presensi seluruh siswa aktif wajib diisi;
  // khusus tanggal mendatang, presensi boleh dikosongkan (jurnal disimpan tanpa mengubah/menghapus presensi lama)
  const isSavingJournalOnlyForFuture =
    isFutureDateAllowedWithoutAttendance && input.attendances.length === 0

  if (!isSavingJournalOnlyForFuture) {
    for (const activeStudentId of activeClassStudentIds) {
      if (!seenStudentIds.has(activeStudentId)) {
        return {
          ok: false,
          status: 400,
          code: 'INCOMPLETE_ATTENDANCE',
          message: 'Status presensi seluruh siswa aktif di kelas ini wajib diisi sebelum menyimpan.',
        }
      }
    }
  }

  // Ambil penanda hari libur kalender akademik & pola hari masuk sekolah untuk memblokir pencatatan baru pada hari libur/akhir pekan
  const [holidaysOnDate, schoolDaysPerWeek] = await Promise.all([
    getHolidayMarkersForDate(activeAcademicYear.id, input.date),
    getSchoolDaysPerWeek(),
  ])
  const selectedWeekday = getIsoWeekdayFromDateString(input.date)
  const isOutsideSchoolDays = selectedWeekday > schoolDaysPerWeek

  const buildHolidayBlockError = () => {
    if (holidaysOnDate.length > 0) {
      const holidaySummary = holidaysOnDate
        .map((holiday) => `${CALENDAR_EVENT_LABELS[holiday.type]} (${holiday.description})`)
        .join(', ')
      return {
        ok: false as const,
        status: 400 as const,
        code: 'HOLIDAY_BLOCKED',
        message: `Pencatatan jurnal mengajar dan presensi baru tidak diperbolehkan pada hari libur: ${holidaySummary}.`,
      }
    }
    if (isOutsideSchoolDays) {
      const dayLabel = DAY_OF_WEEK_LABELS[selectedWeekday] ?? 'Akhir Pekan'
      return {
        ok: false as const,
        status: 400 as const,
        code: 'OUTSIDE_SCHOOL_DAYS_BLOCKED',
        message: `Pencatatan jurnal mengajar dan presensi baru tidak diperbolehkan pada hari ${dayLabel} karena di luar pola ${schoolDaysPerWeek} hari masuk sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}).`,
      }
    }
    return null
  }

  // Transaksi atomik: seluruh penyimpanan jurnal + presensi sukses bersamaan atau batal bersamaan
  const txResult = await db.transaction(async (tx) => {
    const now = new Date()

    // Cari jurnal yang sudah ada untuk kombinasi (pengampu_mapel_id, tanggal)
    const sameDateRows = await tx
      .select({ id: teachingJournals.id })
      .from(teachingJournals)
      .where(
        and(
          eq(teachingJournals.subjectAssignmentId, assignment.id),
          eq(teachingJournals.date, input.date),
        ),
      )
      .limit(1)

    const sameDateJournal = sameDateRows[0] ?? null
    let targetJournalId: string
    let mode: 'created' | 'updated'

    if (input.journalId) {
      // Pastikan jurnal yang sedang diedit benar milik penugasan guru ini
      const editingRows = await tx
        .select({
          id: teachingJournals.id,
          date: teachingJournals.date,
          subjectAssignmentId: teachingJournals.subjectAssignmentId,
          teacherId: subjectAssignments.teacherId,
        })
        .from(teachingJournals)
        .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
        .where(eq(teachingJournals.id, input.journalId))
        .limit(1)

      const editingRow = editingRows[0]
      if (!editingRow) {
        return {
          ok: false as const,
          status: 404 as const,
          code: 'NOT_FOUND',
          message: 'Jurnal mengajar yang ingin diubah tidak ditemukan.',
        }
      }

      if (editingRow.teacherId !== user.id) {
        return {
          ok: false as const,
          status: 403 as const,
          code: 'FORBIDDEN',
          message: 'Anda tidak berhak mengubah jurnal mengajar guru lain.',
        }
      }

      if (sameDateJournal && sameDateJournal.id !== editingRow.id) {
        return {
          ok: false as const,
          status: 409 as const,
          code: 'JOURNAL_DATE_CONFLICT',
          message:
            'Jurnal untuk penugasan mengajar dan tanggal tersebut sudah ada. Buka jurnal pada tanggal itu untuk mengeditnya.',
        }
      }

      // Larang pemindahan tanggal jurnal lama ke hari libur / akhir pekan, namun tetap izinkan ubah jurnal lama pada tanggal yang sama
      if (editingRow.date !== input.date) {
        const holidayError = buildHolidayBlockError()
        if (holidayError) {
          return holidayError
        }
      }

      await tx
        .update(teachingJournals)
        .set({
          subjectAssignmentId: assignment.id,
          date: input.date,
          meetingNumber: input.meetingNumber,
          topic: input.topic,
          incidentNotes: input.incidentNotes,
          reflection: input.reflection,
          teachingMaterialId: linkedTeachingDocumentId,
          updatedAt: now,
        })
        .where(eq(teachingJournals.id, editingRow.id))

      targetJournalId = editingRow.id
      mode = 'updated'
    } else if (sameDateJournal) {
      // Tanggal dan penugasan sama sudah tercatat: perbarui yang ada, jangan membuat data ganda
      await tx
        .update(teachingJournals)
        .set({
          meetingNumber: input.meetingNumber,
          topic: input.topic,
          incidentNotes: input.incidentNotes,
          reflection: input.reflection,
          teachingMaterialId: linkedTeachingDocumentId,
          updatedAt: now,
        })
        .where(eq(teachingJournals.id, sameDateJournal.id))

      targetJournalId = sameDateJournal.id
      mode = 'updated'
    } else {
      // Blokir pencatatan jurnal baru apabila tanggal jatuh pada hari libur kalender akademik atau akhir pekan
      const holidayError = buildHolidayBlockError()
      if (holidayError) {
        return holidayError
      }

      const inserted = await tx
        .insert(teachingJournals)
        .values({
          subjectAssignmentId: assignment.id,
          date: input.date,
          meetingNumber: input.meetingNumber,
          topic: input.topic,
          incidentNotes: input.incidentNotes,
          reflection: input.reflection,
          teachingMaterialId: linkedTeachingDocumentId,
        })
        .returning({ id: teachingJournals.id })

      targetJournalId = inserted[0].id
      mode = 'created'
    }

    // Simpan atau perbarui presensi seluruh siswa secara serentak di transaksi yang sama
    if (input.attendances.length > 0) {
      await tx
        .insert(studentAttendances)
        .values(
          input.attendances.map((entry) => ({
            teachingJournalId: targetJournalId,
            studentId: entry.studentId,
            status: entry.status,
            notes: entry.notes,
            createdAt: now,
            updatedAt: now,
          })),
        )
        .onConflictDoUpdate({
          target: [studentAttendances.teachingJournalId, studentAttendances.studentId],
          set: {
            status: sql`excluded.status`,
            notes: sql`excluded.keterangan`,
            updatedAt: now,
          },
        })
    }

    return {
      ok: true as const,
      data: {
        journalId: targetJournalId,
        mode,
        message: isSavingJournalOnlyForFuture
          ? mode === 'updated'
            ? 'Jurnal mengajar berhasil diperbarui.'
            : 'Jurnal mengajar berhasil disimpan.'
          : mode === 'updated'
            ? 'Jurnal mengajar dan presensi siswa berhasil diperbarui.'
            : 'Jurnal mengajar dan presensi siswa berhasil disimpan.',
      },
    }
  })

  return txResult
}

// Menghapus jurnal mengajar beserta presensi yang menempel padanya (khusus Guru pemilik)
export async function deleteTeachingJournal(
  journalId: string,
  user: AuthUser,
): Promise<JournalServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: teachingJournals.id,
      teacherId: subjectAssignments.teacherId,
    })
    .from(teachingJournals)
    .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
    .where(eq(teachingJournals.id, journalId))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Jurnal mengajar tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menghapus jurnal mengajar milik Anda sendiri.',
    }
  }

  await db.delete(teachingJournals).where(eq(teachingJournals.id, journalId))

  return {
    ok: true,
    data: {
      id: journalId,
      message: 'Jurnal mengajar dan presensi terkait berhasil dihapus.',
    },
  }
}
