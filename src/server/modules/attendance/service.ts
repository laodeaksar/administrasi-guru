import { and, asc, eq, gte, inArray, lte, or } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  classes,
  classMembers,
  schoolSettings,
  studentAttendances,
  students,
  subjectAssignments,
  subjects,
  teachingJournals,
  users,
} from '@/server/db/schema'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  type AttendanceRecapSearchParams,
  getCurrentYearMonth,
} from '@/shared/schemas/attendance'
import type {
  AttendanceAssignmentOptionDto,
  AttendanceRecapResponse,
  AttendanceRecapRowDto,
  AttendanceRecapTotalsDto,
  AttendanceRuleSummaryDto,
} from '@/shared/types/attendance'
import type { AuthUser } from '@/shared/types/auth'
import type { ClassOptionDto } from '@/shared/types/master-data'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

// Menghitung rentang tanggal awal dan akhir untuk sebuah bulan (YYYY-MM)
function getMonthDateRange(yearMonth: string): { startDate: string; endDate: string } {
  const [yearStr, monthStr] = yearMonth.split('-')
  const year = Number(yearStr)
  const month = Number(monthStr)
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return {
    startDate: `${yearStr}-${monthStr}-01`,
    endDate: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
  }
}

// Rumus persentase kehadiran sesuai PRD bagian 5 dan pengaturan /pengaturan/presensi (ditulis di server, bukan di layar)
export function calculateAttendanceMetrics(params: {
  presentCount: number
  sickCount: number
  excusedCount: number
  absentCount: number
  sickCountsAsPresent: boolean
  excusedCountsAsPresent: boolean
}): AttendanceRecapTotalsDto {
  const totalMeetings =
    params.presentCount + params.sickCount + params.excusedCount + params.absentCount
  const effectivePresentCount =
    params.presentCount +
    (params.sickCountsAsPresent ? params.sickCount : 0) +
    (params.excusedCountsAsPresent ? params.excusedCount : 0)

  const attendancePercentage =
    totalMeetings > 0 ? Number(((effectivePresentCount / totalMeetings) * 100).toFixed(1)) : 0

  return {
    presentCount: params.presentCount,
    sickCount: params.sickCount,
    excusedCount: params.excusedCount,
    absentCount: params.absentCount,
    effectivePresentCount,
    totalMeetings,
    attendancePercentage,
  }
}

function emptyTotals(): AttendanceRecapTotalsDto {
  return {
    presentCount: 0,
    sickCount: 0,
    excusedCount: 0,
    absentCount: 0,
    effectivePresentCount: 0,
    totalMeetings: 0,
    attendancePercentage: 0,
  }
}

// Membaca pengaturan perhitungan Sakit dan Izin dari tabel pengaturan_sekolah (tanpa nilai bawaan)
async function getAttendanceRuleSettings(): Promise<AttendanceRuleSummaryDto> {
  const db = getDb()
  const rows = await db
    .select({
      sickCountsAsPresent: schoolSettings.sickCountsAsPresent,
      excusedCountsAsPresent: schoolSettings.excusedCountsAsPresent,
    })
    .from(schoolSettings)
    .where(eq(schoolSettings.id, 1))
    .limit(1)

  const row = rows[0]
  if (
    !row ||
    row.sickCountsAsPresent === null ||
    row.sickCountsAsPresent === undefined ||
    row.excusedCountsAsPresent === null ||
    row.excusedCountsAsPresent === undefined
  ) {
    return {
      configured: false,
      sickCountsAsPresent: row?.sickCountsAsPresent ?? null,
      excusedCountsAsPresent: row?.excusedCountsAsPresent ?? null,
    }
  }

  return {
    configured: true,
    sickCountsAsPresent: row.sickCountsAsPresent,
    excusedCountsAsPresent: row.excusedCountsAsPresent,
  }
}

// Mengambil rekap presensi per bulan atau per semester dengan pembatasan hak akses ketat di server:
// - Siswa: hanya data miliknya sendiri (tidak pernah bisa membaca data siswa lain)
// - Guru: data penugasan yang diampu; jika Wali Kelas juga lintas mapel untuk kelas perwaliannya
// - Admin & Kepala Sekolah: semua data (hanya membaca)
export async function getAttendanceRecap(
  params: AttendanceRecapSearchParams,
  user: AuthUser,
): Promise<AttendanceRecapResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const activeMonth = params.month || getCurrentYearMonth()
  const isStudentView = user.role === USER_ROLES.STUDENT

  const [activeAcademicYear, attendanceRule] = await Promise.all([
    getActiveAcademicYear(),
    getAttendanceRuleSettings(),
  ])

  // Jika tahun ajaran aktif belum ada atau aturan Sakit/Izin belum diisi Admin, langsung hentikan dan tampilkan EmptyState
  if (!activeAcademicYear || !attendanceRule.configured) {
    return {
      activeAcademicYear,
      attendanceRule,
      period: params.period,
      month: activeMonth,
      isStudentView,
      isHomeroomTeacher: user.isHomeroomTeacher,
      studentProfile: null,
      totals: emptyTotals(),
      items: [],
      total: 0,
      classes: [],
      assignments: [],
    }
  }

  const sickCountsAsPresent = Boolean(attendanceRule.sickCountsAsPresent)
  const excusedCountsAsPresent = Boolean(attendanceRule.excusedCountsAsPresent)

  // ============================================================================
  // ALUR SISWA: terkunci hanya pada data siswa yang terhubung dengan akun login
  // ============================================================================
  if (isStudentView) {
    const studentLookupConditions = [eq(students.userId, user.id)]
    if (user.nisn) {
      studentLookupConditions.push(eq(students.nisn, user.nisn))
    }

    const studentRows = await db
      .select({
        id: students.id,
        nisn: students.nisn,
        name: students.name,
      })
      .from(students)
      .where(or(...studentLookupConditions))
      .limit(1)

    const student = studentRows[0]
    if (!student) {
      return {
        activeAcademicYear,
        attendanceRule,
        period: params.period,
        month: activeMonth,
        isStudentView: true,
        isHomeroomTeacher: false,
        studentProfile: null,
        totals: emptyTotals(),
        items: [],
        total: 0,
        classes: [],
        assignments: [],
      }
    }

    // Cek kelas siswa di tahun ajaran aktif
    const membershipRows = await db
      .select({
        classId: classes.id,
        className: classes.name,
      })
      .from(classMembers)
      .innerJoin(classes, eq(classMembers.classId, classes.id))
      .where(
        and(
          eq(classMembers.studentId, student.id),
          eq(classMembers.academicYearId, activeAcademicYear.id),
        ),
      )
      .limit(1)

    const membership = membershipRows[0] ?? null

    // Ambil seluruh catatan presensi MILIK SISWA INI SAJA pada tahun ajaran aktif & periode yang dipilih
    const attendanceConditions = [
      eq(studentAttendances.studentId, student.id),
      eq(subjectAssignments.academicYearId, activeAcademicYear.id),
    ]

    if (params.period === 'month') {
      const { startDate, endDate } = getMonthDateRange(activeMonth)
      attendanceConditions.push(gte(teachingJournals.date, startDate))
      attendanceConditions.push(lte(teachingJournals.date, endDate))
    }

    const rawRows = await db
      .select({
        status: studentAttendances.status,
        subjectAssignmentId: subjectAssignments.id,
        classId: classes.id,
        className: classes.name,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        teacherName: users.name,
      })
      .from(studentAttendances)
      .innerJoin(teachingJournals, eq(studentAttendances.teachingJournalId, teachingJournals.id))
      .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .where(and(...attendanceConditions))

    const byAssignment = new Map<
      string,
      {
        subjectAssignmentId: string
        classId: string
        className: string
        subjectCode: string
        subjectName: string
        teacherName: string
        presentCount: number
        sickCount: number
        excusedCount: number
        absentCount: number
      }
    >()

    let totalPresent = 0
    let totalSick = 0
    let totalExcused = 0
    let totalAbsent = 0

    for (const row of rawRows) {
      const existing = byAssignment.get(row.subjectAssignmentId) ?? {
        subjectAssignmentId: row.subjectAssignmentId,
        classId: row.classId,
        className: row.className,
        subjectCode: row.subjectCode,
        subjectName: row.subjectName,
        teacherName: row.teacherName,
        presentCount: 0,
        sickCount: 0,
        excusedCount: 0,
        absentCount: 0,
      }

      if (row.status === 'hadir') {
        existing.presentCount += 1
        totalPresent += 1
      } else if (row.status === 'sakit') {
        existing.sickCount += 1
        totalSick += 1
      } else if (row.status === 'izin') {
        existing.excusedCount += 1
        totalExcused += 1
      } else if (row.status === 'alpa') {
        existing.absentCount += 1
        totalAbsent += 1
      }

      byAssignment.set(row.subjectAssignmentId, existing)
    }

    const trimmedSearch = params.search.trim().toLowerCase()
    let allItems: AttendanceRecapRowDto[] = Array.from(byAssignment.values()).map((entry) => {
      const metrics = calculateAttendanceMetrics({
        presentCount: entry.presentCount,
        sickCount: entry.sickCount,
        excusedCount: entry.excusedCount,
        absentCount: entry.absentCount,
        sickCountsAsPresent,
        excusedCountsAsPresent,
      })

      return {
        rowKey: `${student.id}:${entry.subjectAssignmentId}`,
        studentId: student.id,
        nisn: student.nisn,
        studentName: student.name,
        classId: entry.classId,
        className: entry.className,
        subjectAssignmentId: entry.subjectAssignmentId,
        subjectCode: entry.subjectCode,
        subjectName: entry.subjectName,
        teacherName: entry.teacherName,
        ...metrics,
      }
    })

    if (trimmedSearch) {
      allItems = allItems.filter(
        (item) =>
          item.subjectName.toLowerCase().includes(trimmedSearch) ||
          (item.subjectCode ?? '').toLowerCase().includes(trimmedSearch) ||
          (item.teacherName ?? '').toLowerCase().includes(trimmedSearch),
      )
    }

    allItems = sortRecapRows(allItems, params.sortBy || 'subjectName', params.sortDir)
    const offset = (params.page - 1) * params.pageSize
    const pagedItems = allItems.slice(offset, offset + params.pageSize)

    return {
      activeAcademicYear,
      attendanceRule,
      period: params.period,
      month: activeMonth,
      isStudentView: true,
      isHomeroomTeacher: false,
      studentProfile: {
        id: student.id,
        nisn: student.nisn,
        name: student.name,
        className: membership?.className ?? null,
      },
      totals: calculateAttendanceMetrics({
        presentCount: totalPresent,
        sickCount: totalSick,
        excusedCount: totalExcused,
        absentCount: totalAbsent,
        sickCountsAsPresent,
        excusedCountsAsPresent,
      }),
      items: pagedItems,
      total: allItems.length,
      classes: [],
      assignments: [],
    }
  }

  // ============================================================================
  // ALUR GURU / WALI KELAS / ADMIN / KEPALA SEKOLAH
  // ============================================================================
  let allowedAssignmentConditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]

  if (user.role === USER_ROLES.TEACHER) {
    // Cek kelas perwalian (Wali Kelas boleh melihat rekap lintas mapel kelas perwaliannya)
    const homeroomClasses = await db
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.homeroomTeacherId, user.id),
          eq(classes.academicYearId, activeAcademicYear.id),
        ),
      )

    const homeroomClassIds = homeroomClasses.map((row) => row.id)

    if (homeroomClassIds.length > 0) {
      const teacherOrHomeroom = or(
        eq(subjectAssignments.teacherId, user.id),
        inArray(subjectAssignments.classId, homeroomClassIds),
      )
      if (teacherOrHomeroom) {
        allowedAssignmentConditions = [
          eq(subjectAssignments.academicYearId, activeAcademicYear.id),
          teacherOrHomeroom,
        ]
      }
    } else {
      allowedAssignmentConditions = [
        eq(subjectAssignments.academicYearId, activeAcademicYear.id),
        eq(subjectAssignments.teacherId, user.id),
      ]
    }
  }

  const allowedAssignments = await db
    .select({
      id: subjectAssignments.id,
      classId: classes.id,
      className: classes.name,
      classGradeLevel: classes.gradeLevel,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherName: users.name,
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(and(...allowedAssignmentConditions))
    .orderBy(asc(classes.name), asc(subjects.name))

  const classOptionMap = new Map<string, ClassOptionDto>()
  const assignmentOptions: AttendanceAssignmentOptionDto[] = []

  for (const row of allowedAssignments) {
    if (!classOptionMap.has(row.classId)) {
      classOptionMap.set(row.classId, {
        id: row.classId,
        name: row.className,
        gradeLevel: row.classGradeLevel,
        academicYearId: activeAcademicYear.id,
      })
    }
    assignmentOptions.push({
      id: row.id,
      classId: row.classId,
      className: row.className,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      teacherName: row.teacherName,
      label: `${row.className} · ${row.subjectName} (${row.teacherName})`,
    })
  }

  const classOptions = Array.from(classOptionMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  )

  if (allowedAssignments.length === 0) {
    return {
      activeAcademicYear,
      attendanceRule,
      period: params.period,
      month: activeMonth,
      isStudentView: false,
      isHomeroomTeacher: user.isHomeroomTeacher,
      studentProfile: null,
      totals: emptyTotals(),
      items: [],
      total: 0,
      classes: classOptions,
      assignments: assignmentOptions,
    }
  }

  // Terapkan filter classId & subjectAssignmentId terhadap penugasan yang memang boleh diakses pengguna
  let filteredAssignments = allowedAssignments
  if (params.classId !== 'all' && isUuid(params.classId)) {
    filteredAssignments = filteredAssignments.filter((item) => item.classId === params.classId)
  }
  if (params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)) {
    filteredAssignments = filteredAssignments.filter(
      (item) => item.id === params.subjectAssignmentId,
    )
  }

  if (filteredAssignments.length === 0) {
    return {
      activeAcademicYear,
      attendanceRule,
      period: params.period,
      month: activeMonth,
      isStudentView: false,
      isHomeroomTeacher: user.isHomeroomTeacher,
      studentProfile: null,
      totals: emptyTotals(),
      items: [],
      total: 0,
      classes: classOptions,
      assignments: assignmentOptions,
    }
  }

  const targetAssignmentIds = filteredAssignments.map((item) => item.id)

  const attendanceConditions = [inArray(teachingJournals.subjectAssignmentId, targetAssignmentIds)]
  if (params.period === 'month') {
    const { startDate, endDate } = getMonthDateRange(activeMonth)
    attendanceConditions.push(gte(teachingJournals.date, startDate))
    attendanceConditions.push(lte(teachingJournals.date, endDate))
  }

  const rawRows = await db
    .select({
      studentId: students.id,
      nisn: students.nisn,
      studentName: students.name,
      classId: classes.id,
      className: classes.name,
      subjectAssignmentId: subjectAssignments.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherName: users.name,
      status: studentAttendances.status,
    })
    .from(studentAttendances)
    .innerJoin(teachingJournals, eq(studentAttendances.teachingJournalId, teachingJournals.id))
    .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .innerJoin(students, eq(studentAttendances.studentId, students.id))
    .where(and(...attendanceConditions))

  // Kelompokkan per kombinasi (siswa + penugasan mengajar) agar rekap per mapel jelas sekaligus akurat
  const grouped = new Map<
    string,
    {
      studentId: string
      nisn: string
      studentName: string
      classId: string
      className: string
      subjectAssignmentId: string
      subjectCode: string
      subjectName: string
      teacherName: string
      presentCount: number
      sickCount: number
      excusedCount: number
      absentCount: number
    }
  >()

  let totalPresent = 0
  let totalSick = 0
  let totalExcused = 0
  let totalAbsent = 0

  for (const row of rawRows) {
    const key = `${row.studentId}:${row.subjectAssignmentId}`
    const current = grouped.get(key) ?? {
      studentId: row.studentId,
      nisn: row.nisn,
      studentName: row.studentName,
      classId: row.classId,
      className: row.className,
      subjectAssignmentId: row.subjectAssignmentId,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      teacherName: row.teacherName,
      presentCount: 0,
      sickCount: 0,
      excusedCount: 0,
      absentCount: 0,
    }

    if (row.status === 'hadir') {
      current.presentCount += 1
      totalPresent += 1
    } else if (row.status === 'sakit') {
      current.sickCount += 1
      totalSick += 1
    } else if (row.status === 'izin') {
      current.excusedCount += 1
      totalExcused += 1
    } else if (row.status === 'alpa') {
      current.absentCount += 1
      totalAbsent += 1
    }

    grouped.set(key, current)
  }

  const trimmedSearch = params.search.trim().toLowerCase()
  let allItems: AttendanceRecapRowDto[] = Array.from(grouped.entries()).map(([rowKey, entry]) => {
    const metrics = calculateAttendanceMetrics({
      presentCount: entry.presentCount,
      sickCount: entry.sickCount,
      excusedCount: entry.excusedCount,
      absentCount: entry.absentCount,
      sickCountsAsPresent,
      excusedCountsAsPresent,
    })

    return {
      rowKey,
      studentId: entry.studentId,
      nisn: entry.nisn,
      studentName: entry.studentName,
      classId: entry.classId,
      className: entry.className,
      subjectAssignmentId: entry.subjectAssignmentId,
      subjectCode: entry.subjectCode,
      subjectName: entry.subjectName,
      teacherName: entry.teacherName,
      ...metrics,
    }
  })

  if (trimmedSearch) {
    allItems = allItems.filter(
      (item) =>
        item.studentName.toLowerCase().includes(trimmedSearch) ||
        item.nisn.toLowerCase().includes(trimmedSearch) ||
        item.className.toLowerCase().includes(trimmedSearch) ||
        item.subjectName.toLowerCase().includes(trimmedSearch) ||
        (item.subjectCode ?? '').toLowerCase().includes(trimmedSearch) ||
        (item.teacherName ?? '').toLowerCase().includes(trimmedSearch),
    )
  }

  allItems = sortRecapRows(allItems, params.sortBy, params.sortDir)
  const offset = (params.page - 1) * params.pageSize
  const pagedItems = allItems.slice(offset, offset + params.pageSize)

  return {
    activeAcademicYear,
    attendanceRule,
    period: params.period,
    month: activeMonth,
    isStudentView: false,
    isHomeroomTeacher: user.isHomeroomTeacher,
    studentProfile: null,
    totals: calculateAttendanceMetrics({
      presentCount: totalPresent,
      sickCount: totalSick,
      excusedCount: totalExcused,
      absentCount: totalAbsent,
      sickCountsAsPresent,
      excusedCountsAsPresent,
    }),
    items: pagedItems,
    total: allItems.length,
    classes: classOptions,
    assignments: assignmentOptions,
  }
}

function sortRecapRows(
  rows: AttendanceRecapRowDto[],
  sortBy: string,
  sortDir: 'asc' | 'desc',
): AttendanceRecapRowDto[] {
  const factor = sortDir === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => {
    switch (sortBy) {
      case 'nisn':
        return a.nisn.localeCompare(b.nisn) * factor
      case 'className':
        return (a.className.localeCompare(b.className) || a.studentName.localeCompare(b.studentName)) * factor
      case 'subjectName':
        return (a.subjectName.localeCompare(b.subjectName) || a.studentName.localeCompare(b.studentName)) * factor
      case 'totalMeetings':
        return (a.totalMeetings - b.totalMeetings || a.studentName.localeCompare(b.studentName)) * factor
      case 'attendancePercentage':
        return (
          (a.attendancePercentage - b.attendancePercentage ||
            a.studentName.localeCompare(b.studentName)) * factor
        )
      case 'studentName':
      default:
        return (a.studentName.localeCompare(b.studentName) || a.subjectName.localeCompare(b.subjectName)) * factor
    }
  })
}
