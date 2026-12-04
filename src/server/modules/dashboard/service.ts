import { and, asc, eq, gte, inArray, lte, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  assessmentCategories,
  assessments,
  classes,
  classMembers,
  schoolSettings,
  studentAttendances,
  studentScores,
  students,
  subjectAssignments,
  subjects,
  teachingJournals,
  teachingSchedules,
  users,
} from '@/server/db/schema'
import { getGradesOverview } from '@/server/modules/assessment/service'
import { calculateAttendanceMetrics } from '@/server/modules/attendance/service'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { USER_ROLES } from '@/shared/constants/roles'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import type { DashboardSearchParams } from '@/shared/schemas/dashboard'
import type { GradingRuleSummaryDto } from '@/shared/types/assessment'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { AuthUser } from '@/shared/types/auth'
import type {
  AdminDashboardDataDto,
  DashboardAttendanceChartPointDto,
  DashboardResponse,
  DashboardTodayScheduleItemDto,
  HeadmasterDashboardDataDto,
  StudentDashboardDataDto,
  TeacherCompletenessRowDto,
  TeacherDashboardDataDto,
} from '@/shared/types/dashboard'

function toNumberOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function normalizeTimeHHMM(rawTime: string): string {
  return rawTime.trim().slice(0, 5)
}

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

// Menghitung tanggal hari ini & hari ISO (1 = Senin .. 7 = Minggu)
function getTodayInfo(): { todayDate: string; todayWeekday: number } {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const jsDay = now.getDay() // 0 = Minggu, 1 = Senin, ..., 6 = Sabtu
  const isoWeekday = jsDay === 0 ? 7 : jsDay
  return {
    todayDate: `${year}-${month}-${day}`,
    todayWeekday: isoWeekday,
  }
}

// Menentukan status kelengkapan administrasi seorang guru pada periode pantauan Kepala Sekolah
export function evaluateTeacherCompleteness(input: {
  teacherId: string
  teacherName: string
  teacherEmail: string
  teacherNip: string | null
  assignmentCount: number
  journalCount: number
  attendanceEntryCount: number
  assessmentCount: number
  scoreEntryCount: number
}): TeacherCompletenessRowDto {
  const hasJournal = input.journalCount > 0
  const hasAttendance = input.attendanceEntryCount > 0
  const hasGrades = input.assessmentCount > 0 && input.scoreEntryCount > 0
  const isComplete = input.assignmentCount > 0 && hasJournal && hasAttendance && hasGrades

  return {
    ...input,
    hasJournal,
    hasAttendance,
    hasGrades,
    isComplete,
  }
}

// Menghitung titik grafik kehadiran per kelompok (kelas / kelas-mapel) sesuai aturan Sakit/Izin di server
export function buildAttendanceChartPoints(params: {
  groups: ReadonlyArray<{
    id: string
    label: string
    subLabel: string
    presentCount: number
    sickCount: number
    excusedCount: number
    absentCount: number
  }>
  sickCountsAsPresent: boolean
  excusedCountsAsPresent: boolean
}): {
  points: DashboardAttendanceChartPointDto[]
  averagePercentage: number | null
} {
  let totalPresent = 0
  let totalSick = 0
  let totalExcused = 0
  let totalAbsent = 0

  const points: DashboardAttendanceChartPointDto[] = params.groups.map((group) => {
    totalPresent += group.presentCount
    totalSick += group.sickCount
    totalExcused += group.excusedCount
    totalAbsent += group.absentCount

    const metrics = calculateAttendanceMetrics({
      presentCount: group.presentCount,
      sickCount: group.sickCount,
      excusedCount: group.excusedCount,
      absentCount: group.absentCount,
      sickCountsAsPresent: params.sickCountsAsPresent,
      excusedCountsAsPresent: params.excusedCountsAsPresent,
    })

    return {
      id: group.id,
      label: group.label,
      subLabel: group.subLabel,
      attendancePercentage: metrics.attendancePercentage,
      presentCount: metrics.presentCount,
      sickCount: metrics.sickCount,
      excusedCount: metrics.excusedCount,
      absentCount: metrics.absentCount,
      totalMeetings: metrics.totalMeetings,
    }
  })

  const overall = calculateAttendanceMetrics({
    presentCount: totalPresent,
    sickCount: totalSick,
    excusedCount: totalExcused,
    absentCount: totalAbsent,
    sickCountsAsPresent: params.sickCountsAsPresent,
    excusedCountsAsPresent: params.excusedCountsAsPresent,
  })

  return {
    points,
    averagePercentage: overall.totalMeetings > 0 ? overall.attendancePercentage : null,
  }
}

async function getSchoolDashboardContext(): Promise<{
  schoolName: string | null
  educationLevel: string | null
  attendanceRule: AttendanceRuleSummaryDto
  gradingRule: GradingRuleSummaryDto
}> {
  const db = getDb()
  const rows = await db
    .select({
      schoolName: schoolSettings.schoolName,
      educationLevel: schoolSettings.educationLevel,
      sickCountsAsPresent: schoolSettings.sickCountsAsPresent,
      excusedCountsAsPresent: schoolSettings.excusedCountsAsPresent,
      minScore: schoolSettings.minScore,
      maxScore: schoolSettings.maxScore,
      passingGrade: schoolSettings.passingGrade,
      remedialRule: schoolSettings.remedialRule,
      remedialMaxScore: schoolSettings.remedialMaxScore,
    })
    .from(schoolSettings)
    .where(eq(schoolSettings.id, 1))
    .limit(1)

  const row = rows[0]

  const attendanceConfigured = Boolean(
    row &&
      row.sickCountsAsPresent !== null &&
      row.sickCountsAsPresent !== undefined &&
      row.excusedCountsAsPresent !== null &&
      row.excusedCountsAsPresent !== undefined,
  )

  const minScore = toNumberOrNull(row?.minScore)
  const maxScore = toNumberOrNull(row?.maxScore)
  const passingGrade = toNumberOrNull(row?.passingGrade)
  const remedialRule = row?.remedialRule ?? null
  const remedialMaxScore = toNumberOrNull(row?.remedialMaxScore)

  const gradingConfigured = Boolean(
    minScore !== null &&
      maxScore !== null &&
      passingGrade !== null &&
      remedialRule !== null &&
      (remedialRule !== 'batas_maksimal' || remedialMaxScore !== null),
  )

  return {
    schoolName: row?.schoolName ?? null,
    educationLevel: row?.educationLevel ?? null,
    attendanceRule: {
      configured: attendanceConfigured,
      sickCountsAsPresent: row?.sickCountsAsPresent ?? null,
      excusedCountsAsPresent: row?.excusedCountsAsPresent ?? null,
    },
    gradingRule: {
      configured: gradingConfigured,
      minScore,
      maxScore,
      passingGrade,
      remedialRule,
      remedialMaxScore,
    },
  }
}

// ============================================================================
// 1. DASBOR GURU & WALI KELAS
// ============================================================================
async function buildTeacherDashboard(params: {
  user: AuthUser
  academicYearId: string
  todayDate: string
  todayWeekday: number
  attendanceRule: AttendanceRuleSummaryDto
}): Promise<TeacherDashboardDataDto> {
  const db = getDb()

  const [myAssignments, homeroomRows] = await Promise.all([
    db
      .select({
        id: subjectAssignments.id,
        classId: classes.id,
        className: classes.name,
        subjectCode: subjects.code,
        subjectName: subjects.name,
      })
      .from(subjectAssignments)
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(
        and(
          eq(subjectAssignments.academicYearId, params.academicYearId),
          eq(subjectAssignments.teacherId, params.user.id),
        ),
      )
      .orderBy(asc(classes.name), asc(subjects.name)),
    db
      .select({
        id: classes.id,
        name: classes.name,
      })
      .from(classes)
      .where(
        and(
          eq(classes.academicYearId, params.academicYearId),
          eq(classes.homeroomTeacherId, params.user.id),
        ),
      )
      .orderBy(asc(classes.name)),
  ])

  if (myAssignments.length === 0) {
    return {
      totalAssignments: 0,
      todaySchedules: [],
      homeroomClasses: homeroomRows,
      attendanceChart: [],
      averageAttendancePercentage: null,
    }
  }

  const assignmentIds = myAssignments.map((a) => a.id)

  const [todayScheduleRows, todayJournalRows, attendanceRawRows] = await Promise.all([
    db
      .select({
        scheduleId: teachingSchedules.id,
        subjectAssignmentId: teachingSchedules.subjectAssignmentId,
        dayOfWeek: teachingSchedules.dayOfWeek,
        startTime: teachingSchedules.startTime,
        endTime: teachingSchedules.endTime,
        classId: classes.id,
        className: classes.name,
        subjectCode: subjects.code,
        subjectName: subjects.name,
      })
      .from(teachingSchedules)
      .innerJoin(subjectAssignments, eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(
        and(
          inArray(teachingSchedules.subjectAssignmentId, assignmentIds),
          eq(teachingSchedules.dayOfWeek, params.todayWeekday),
        ),
      )
      .orderBy(asc(teachingSchedules.startTime)),
    db
      .select({
        id: teachingJournals.id,
        subjectAssignmentId: teachingJournals.subjectAssignmentId,
      })
      .from(teachingJournals)
      .where(
        and(
          inArray(teachingJournals.subjectAssignmentId, assignmentIds),
          eq(teachingJournals.date, params.todayDate),
        ),
      ),
    params.attendanceRule.configured
      ? db
          .select({
            subjectAssignmentId: teachingJournals.subjectAssignmentId,
            status: studentAttendances.status,
            count: sql<number>`count(*)::int`,
          })
          .from(studentAttendances)
          .innerJoin(
            teachingJournals,
            eq(studentAttendances.teachingJournalId, teachingJournals.id),
          )
          .where(inArray(teachingJournals.subjectAssignmentId, assignmentIds))
          .groupBy(teachingJournals.subjectAssignmentId, studentAttendances.status)
      : Promise.resolve([]),
  ])

  const todayJournalByAssignment = new Map<string, string>()
  for (const j of todayJournalRows) {
    todayJournalByAssignment.set(j.subjectAssignmentId, j.id)
  }

  const todaySchedules: DashboardTodayScheduleItemDto[] = todayScheduleRows.map((row) => {
    const journalId = todayJournalByAssignment.get(row.subjectAssignmentId) ?? null
    return {
      scheduleId: row.scheduleId,
      subjectAssignmentId: row.subjectAssignmentId,
      dayOfWeek: row.dayOfWeek,
      startTime: normalizeTimeHHMM(row.startTime),
      endTime: normalizeTimeHHMM(row.endTime),
      classId: row.classId,
      className: row.className,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      journalFilledToday: Boolean(journalId),
      todayJournalId: journalId,
    }
  })

  // Agregasi presensi per kelas-mapel yang diampu untuk grafik kehadiran
  let attendanceChart: DashboardAttendanceChartPointDto[] = []
  let averageAttendancePercentage: number | null = null

  if (params.attendanceRule.configured && attendanceRawRows.length > 0) {
    const bucketMap = new Map<
      string,
      {
        id: string
        label: string
        subLabel: string
        presentCount: number
        sickCount: number
        excusedCount: number
        absentCount: number
      }
    >()

    const assignmentMeta = new Map(myAssignments.map((a) => [a.id, a]))
    for (const row of attendanceRawRows) {
      const meta = assignmentMeta.get(row.subjectAssignmentId)
      if (!meta) continue

      const bucket = bucketMap.get(row.subjectAssignmentId) ?? {
        id: row.subjectAssignmentId,
        label: `${meta.className} · ${meta.subjectCode}`,
        subLabel: `${meta.className} — ${meta.subjectName}`,
        presentCount: 0,
        sickCount: 0,
        excusedCount: 0,
        absentCount: 0,
      }

      const count = Number(row.count ?? 0)
      if (row.status === 'hadir') bucket.presentCount += count
      else if (row.status === 'sakit') bucket.sickCount += count
      else if (row.status === 'izin') bucket.excusedCount += count
      else if (row.status === 'alpa') bucket.absentCount += count

      bucketMap.set(row.subjectAssignmentId, bucket)
    }

    const built = buildAttendanceChartPoints({
      groups: Array.from(bucketMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
      sickCountsAsPresent: Boolean(params.attendanceRule.sickCountsAsPresent),
      excusedCountsAsPresent: Boolean(params.attendanceRule.excusedCountsAsPresent),
    })

    attendanceChart = built.points
    averageAttendancePercentage = built.averagePercentage
  }

  return {
    totalAssignments: myAssignments.length,
    todaySchedules,
    homeroomClasses: homeroomRows,
    attendanceChart,
    averageAttendancePercentage,
  }
}

// ============================================================================
// 2. DASBOR KEPALA SEKOLAH (Kelengkapan per Guru + Grafik Kehadiran Sekolah)
// ============================================================================
async function buildHeadmasterDashboard(params: {
  academicYearId: string
  searchState: DashboardSearchParams
  activeMonth: string
  attendanceRule: AttendanceRuleSummaryDto
}): Promise<HeadmasterDashboardDataDto> {
  const db = getDb()

  const monthRange =
    params.searchState.period === 'month' ? getMonthDateRange(params.activeMonth) : null

  const [teacherUsers, assignmentRows] = await Promise.all([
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
        id: subjectAssignments.id,
        teacherId: subjectAssignments.teacherId,
        classId: classes.id,
        className: classes.name,
        gradeLevel: classes.gradeLevel,
      })
      .from(subjectAssignments)
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .where(eq(subjectAssignments.academicYearId, params.academicYearId)),
  ])

  const assignmentIds = assignmentRows.map((a) => a.id)

  const journalConditions = [
    assignmentIds.length > 0
      ? inArray(teachingJournals.subjectAssignmentId, assignmentIds)
      : sql`false`,
  ]
  const assessmentConditions = [
    assignmentIds.length > 0
      ? inArray(assessmentCategories.subjectAssignmentId, assignmentIds)
      : sql`false`,
  ]

  if (monthRange) {
    journalConditions.push(gte(teachingJournals.date, monthRange.startDate))
    journalConditions.push(lte(teachingJournals.date, monthRange.endDate))
    assessmentConditions.push(gte(assessments.date, monthRange.startDate))
    assessmentConditions.push(lte(assessments.date, monthRange.endDate))
  }

  const [journalCounts, attendanceCountsByTeacher, assessmentCounts, scoreCounts, classAttendanceRows] =
    assignmentIds.length > 0
      ? await Promise.all([
          db
            .select({
              teacherId: subjectAssignments.teacherId,
              count: sql<number>`count(${teachingJournals.id})::int`,
            })
            .from(teachingJournals)
            .innerJoin(
              subjectAssignments,
              eq(teachingJournals.subjectAssignmentId, subjectAssignments.id),
            )
            .where(and(...journalConditions))
            .groupBy(subjectAssignments.teacherId),
          db
            .select({
              teacherId: subjectAssignments.teacherId,
              count: sql<number>`count(${studentAttendances.id})::int`,
            })
            .from(studentAttendances)
            .innerJoin(
              teachingJournals,
              eq(studentAttendances.teachingJournalId, teachingJournals.id),
            )
            .innerJoin(
              subjectAssignments,
              eq(teachingJournals.subjectAssignmentId, subjectAssignments.id),
            )
            .where(and(...journalConditions))
            .groupBy(subjectAssignments.teacherId),
          db
            .select({
              teacherId: subjectAssignments.teacherId,
              count: sql<number>`count(${assessments.id})::int`,
            })
            .from(assessments)
            .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
            .innerJoin(
              subjectAssignments,
              eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id),
            )
            .where(and(...assessmentConditions))
            .groupBy(subjectAssignments.teacherId),
          db
            .select({
              teacherId: subjectAssignments.teacherId,
              count: sql<number>`count(${studentScores.id})::int`,
            })
            .from(studentScores)
            .innerJoin(assessments, eq(studentScores.assessmentId, assessments.id))
            .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
            .innerJoin(
              subjectAssignments,
              eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id),
            )
            .where(and(...assessmentConditions))
            .groupBy(subjectAssignments.teacherId),
          params.attendanceRule.configured
            ? db
                .select({
                  classId: classes.id,
                  className: classes.name,
                  gradeLevel: classes.gradeLevel,
                  status: studentAttendances.status,
                  count: sql<number>`count(*)::int`,
                })
                .from(studentAttendances)
                .innerJoin(
                  teachingJournals,
                  eq(studentAttendances.teachingJournalId, teachingJournals.id),
                )
                .innerJoin(
                  subjectAssignments,
                  eq(teachingJournals.subjectAssignmentId, subjectAssignments.id),
                )
                .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
                .where(and(...journalConditions))
                .groupBy(classes.id, classes.name, classes.gradeLevel, studentAttendances.status)
            : Promise.resolve([]),
        ])
      : [[], [], [], [], []]

  const assignmentCountMap = new Map<string, number>()
  for (const row of assignmentRows) {
    assignmentCountMap.set(row.teacherId, (assignmentCountMap.get(row.teacherId) ?? 0) + 1)
  }

  const journalCountMap = new Map(journalCounts.map((r) => [r.teacherId, Number(r.count ?? 0)]))
  const attendanceCountMap = new Map(
    attendanceCountsByTeacher.map((r) => [r.teacherId, Number(r.count ?? 0)]),
  )
  const assessmentCountMap = new Map(
    assessmentCounts.map((r) => [r.teacherId, Number(r.count ?? 0)]),
  )
  const scoreCountMap = new Map(scoreCounts.map((r) => [r.teacherId, Number(r.count ?? 0)]))

  const allTeacherRows: TeacherCompletenessRowDto[] = teacherUsers.map((teacher) =>
    evaluateTeacherCompleteness({
      teacherId: teacher.id,
      teacherName: teacher.name,
      teacherEmail: teacher.email,
      teacherNip: teacher.nip ?? null,
      assignmentCount: assignmentCountMap.get(teacher.id) ?? 0,
      journalCount: journalCountMap.get(teacher.id) ?? 0,
      attendanceEntryCount: attendanceCountMap.get(teacher.id) ?? 0,
      assessmentCount: assessmentCountMap.get(teacher.id) ?? 0,
      scoreEntryCount: scoreCountMap.get(teacher.id) ?? 0,
    }),
  )

  const completeTeacherCount = allTeacherRows.filter((row) => row.isComplete).length
  const incompleteTeacherCount = allTeacherRows.length - completeTeacherCount

  // Terapkan filter pencarian & status kelengkapan dari URL
  let filteredRows = allTeacherRows
  if (params.searchState.status === 'complete') {
    filteredRows = filteredRows.filter((row) => row.isComplete)
  } else if (params.searchState.status === 'incomplete') {
    filteredRows = filteredRows.filter((row) => !row.isComplete)
  }

  const trimmedSearch = params.searchState.search.trim().toLowerCase()
  if (trimmedSearch) {
    filteredRows = filteredRows.filter(
      (row) =>
        row.teacherName.toLowerCase().includes(trimmedSearch) ||
        row.teacherEmail.toLowerCase().includes(trimmedSearch) ||
        (row.teacherNip ?? '').toLowerCase().includes(trimmedSearch),
    )
  }

  const factor = params.searchState.sortDir === 'desc' ? -1 : 1
  filteredRows = [...filteredRows].sort((a, b) => {
    switch (params.searchState.sortBy) {
      case 'journalCount':
        return (a.journalCount - b.journalCount || a.teacherName.localeCompare(b.teacherName)) * factor
      case 'assessmentCount':
        return (
          (a.assessmentCount - b.assessmentCount || a.teacherName.localeCompare(b.teacherName)) *
          factor
        )
      case 'isComplete':
        return (
          (Number(a.isComplete) - Number(b.isComplete) ||
            a.teacherName.localeCompare(b.teacherName)) * factor
        )
      case 'teacherName':
      default:
        return a.teacherName.localeCompare(b.teacherName) * factor
    }
  })

  const offset = (params.searchState.page - 1) * params.searchState.pageSize
  const pagedItems = filteredRows.slice(offset, offset + params.searchState.pageSize)

  // Grafik kehadiran seluruh sekolah per kelas
  let attendanceChart: DashboardAttendanceChartPointDto[] = []
  let averageAttendancePercentage: number | null = null

  if (params.attendanceRule.configured && classAttendanceRows.length > 0) {
    const classBuckets = new Map<
      string,
      {
        id: string
        label: string
        subLabel: string
        presentCount: number
        sickCount: number
        excusedCount: number
        absentCount: number
      }
    >()

    for (const row of classAttendanceRows) {
      const bucket = classBuckets.get(row.classId) ?? {
        id: row.classId,
        label: row.className,
        subLabel: `Kelas ${row.className} (Tingkat ${row.gradeLevel})`,
        presentCount: 0,
        sickCount: 0,
        excusedCount: 0,
        absentCount: 0,
      }

      const count = Number(row.count ?? 0)
      if (row.status === 'hadir') bucket.presentCount += count
      else if (row.status === 'sakit') bucket.sickCount += count
      else if (row.status === 'izin') bucket.excusedCount += count
      else if (row.status === 'alpa') bucket.absentCount += count

      classBuckets.set(row.classId, bucket)
    }

    const built = buildAttendanceChartPoints({
      groups: Array.from(classBuckets.values()).sort((a, b) => a.label.localeCompare(b.label)),
      sickCountsAsPresent: Boolean(params.attendanceRule.sickCountsAsPresent),
      excusedCountsAsPresent: Boolean(params.attendanceRule.excusedCountsAsPresent),
    })

    attendanceChart = built.points
    averageAttendancePercentage = built.averagePercentage
  }

  return {
    totalTeachers: allTeacherRows.length,
    completeTeacherCount,
    incompleteTeacherCount,
    teacherCompleteness: {
      items: pagedItems,
      total: filteredRows.length,
    },
    attendanceChart,
    averageAttendancePercentage,
  }
}

// ============================================================================
// 3. DASBOR ADMIN (Ringkasan Data Dasar & Pintasan Cepat)
// ============================================================================
async function buildAdminDashboard(params: {
  academicYearId: string | null
  schoolName: string | null
  educationLevel: string | null
  attendanceRuleConfigured: boolean
  gradingRuleConfigured: boolean
}): Promise<AdminDashboardDataDto> {
  const db = getDb()

  const [classCountRows, studentCountRows, teacherCountRows, assignmentCountRows] =
    await Promise.all([
      params.academicYearId
        ? db
            .select({ count: sql<number>`count(*)::int` })
            .from(classes)
            .where(eq(classes.academicYearId, params.academicYearId))
        : Promise.resolve([{ count: 0 }]),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(students)
        .where(eq(students.isActive, true)),
      db
        .select({ count: sql<number>`count(*)::int` })
        .from(users)
        .where(eq(users.role, USER_ROLES.TEACHER)),
      params.academicYearId
        ? db
            .select({ count: sql<number>`count(*)::int` })
            .from(subjectAssignments)
            .where(eq(subjectAssignments.academicYearId, params.academicYearId))
        : Promise.resolve([{ count: 0 }]),
    ])

  return {
    totalClasses: Number(classCountRows[0]?.count ?? 0),
    activeStudents: Number(studentCountRows[0]?.count ?? 0),
    activeTeachers: Number(teacherCountRows[0]?.count ?? 0),
    totalAssignments: Number(assignmentCountRows[0]?.count ?? 0),
    schoolProfileConfigured: Boolean(params.schoolName && params.educationLevel),
    attendanceRuleConfigured: params.attendanceRuleConfigured,
    gradingRuleConfigured: params.gradingRuleConfigured,
  }
}

// ============================================================================
// 4. DASBOR SISWA (Profil & Ringkasan Pribadi — Terkunci pada Siswa Login)
// ============================================================================
async function buildStudentDashboard(params: {
  user: AuthUser
  academicYearId: string | null
  attendanceRule: AttendanceRuleSummaryDto
  gradingRule: GradingRuleSummaryDto
}): Promise<StudentDashboardDataDto | undefined> {
  const db = getDb()
  const lookupConditions = [eq(students.userId, params.user.id)]
  if (params.user.nisn) {
    lookupConditions.push(eq(students.nisn, params.user.nisn))
  }

  const studentRows = await db
    .select({
      id: students.id,
      nisn: students.nisn,
      name: students.name,
    })
    .from(students)
    .where(or(...lookupConditions))
    .limit(1)

  const student = studentRows[0]
  if (!student) {
    return undefined
  }

  if (!params.academicYearId) {
    return {
      studentId: student.id,
      nisn: student.nisn,
      studentName: student.name,
      className: null,
      attendancePercentage: null,
      totalAttendanceMeetings: 0,
      presentCount: 0,
      sickCount: 0,
      excusedCount: 0,
      absentCount: 0,
      gradedSubjectCount: 0,
      totalSubjectCount: 0,
      averageFinalScore: null,
    }
  }

  const [membershipRows, attendanceRows, gradeOverview] = await Promise.all([
    db
      .select({
        classId: classes.id,
        className: classes.name,
      })
      .from(classMembers)
      .innerJoin(classes, eq(classMembers.classId, classes.id))
      .where(
        and(
          eq(classMembers.studentId, student.id),
          eq(classMembers.academicYearId, params.academicYearId),
        ),
      )
      .limit(1),
    db
      .select({
        status: studentAttendances.status,
        count: sql<number>`count(*)::int`,
      })
      .from(studentAttendances)
      .innerJoin(teachingJournals, eq(studentAttendances.teachingJournalId, teachingJournals.id))
      .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
      .where(
        and(
          eq(studentAttendances.studentId, student.id),
          eq(subjectAssignments.academicYearId, params.academicYearId),
        ),
      )
      .groupBy(studentAttendances.status),
    params.gradingRule.configured
      ? getGradesOverview(
          {
            tab: 'recap',
            classId: 'all',
            subjectAssignmentId: 'all',
            categoryId: 'all',
            search: '',
            sortBy: 'subjectName',
            sortDir: 'asc',
            page: 1,
            pageSize: 100,
          },
          params.user,
        )
      : Promise.resolve(null),
  ])

  const membership = membershipRows[0] ?? null

  let presentCount = 0
  let sickCount = 0
  let excusedCount = 0
  let absentCount = 0
  for (const row of attendanceRows) {
    const count = Number(row.count ?? 0)
    if (row.status === 'hadir') presentCount += count
    else if (row.status === 'sakit') sickCount += count
    else if (row.status === 'izin') excusedCount += count
    else if (row.status === 'alpa') absentCount += count
  }

  const totalAttendanceMeetings = presentCount + sickCount + excusedCount + absentCount
  const attendancePercentage =
    params.attendanceRule.configured && totalAttendanceMeetings > 0
      ? calculateAttendanceMetrics({
          presentCount,
          sickCount,
          excusedCount,
          absentCount,
          sickCountsAsPresent: Boolean(params.attendanceRule.sickCountsAsPresent),
          excusedCountsAsPresent: Boolean(params.attendanceRule.excusedCountsAsPresent),
        }).attendancePercentage
      : null

  const recapRows = gradeOverview?.recap.items ?? []
  const finalScores = recapRows
    .map((item) => item.finalScore)
    .filter((value): value is number => value !== null && Number.isFinite(value))

  const averageFinalScore =
    finalScores.length > 0
      ? Number((finalScores.reduce((sum, v) => sum + v, 0) / finalScores.length).toFixed(2))
      : null

  return {
    studentId: student.id,
    nisn: student.nisn,
    studentName: student.name,
    className: membership?.className ?? null,
    attendancePercentage,
    totalAttendanceMeetings,
    presentCount,
    sickCount,
    excusedCount,
    absentCount,
    gradedSubjectCount: finalScores.length,
    totalSubjectCount: recapRows.length,
    averageFinalScore,
  }
}

// ============================================================================
// ENTRYPOINT UTAMA DASBOR (/api/dasbor) — Mengirim data hanya sesuai peran user
// ============================================================================
export async function getDashboardData(
  searchState: DashboardSearchParams,
  user: AuthUser,
): Promise<DashboardResponse> {
  await ensureDatabaseBootstrapped()

  const activeMonth = searchState.month || getCurrentYearMonth()
  const { todayDate, todayWeekday } = getTodayInfo()

  const [activeAcademicYear, schoolContext] = await Promise.all([
    getActiveAcademicYear(),
    getSchoolDashboardContext(),
  ])

  const base: DashboardResponse = {
    role: user.role,
    isHomeroomTeacher: user.isHomeroomTeacher,
    activeAcademicYear,
    schoolName: schoolContext.schoolName,
    educationLevel: schoolContext.educationLevel,
    period: searchState.period,
    month: activeMonth,
    todayDate,
    todayWeekday,
    attendanceRule: schoolContext.attendanceRule,
    gradingRule: schoolContext.gradingRule,
  }

  if (user.role === USER_ROLES.ADMIN) {
    base.admin = await buildAdminDashboard({
      academicYearId: activeAcademicYear?.id ?? null,
      schoolName: schoolContext.schoolName,
      educationLevel: schoolContext.educationLevel,
      attendanceRuleConfigured: schoolContext.attendanceRule.configured,
      gradingRuleConfigured: schoolContext.gradingRule.configured,
    })
    return base
  }

  if (user.role === USER_ROLES.STUDENT) {
    base.student = await buildStudentDashboard({
      user,
      academicYearId: activeAcademicYear?.id ?? null,
      attendanceRule: schoolContext.attendanceRule,
      gradingRule: schoolContext.gradingRule,
    })
    return base
  }

  if (!activeAcademicYear) {
    return base
  }

  if (user.role === USER_ROLES.TEACHER) {
    base.teacher = await buildTeacherDashboard({
      user,
      academicYearId: activeAcademicYear.id,
      todayDate,
      todayWeekday,
      attendanceRule: schoolContext.attendanceRule,
    })
    return base
  }

  if (user.role === USER_ROLES.HEADMASTER) {
    base.headmaster = await buildHeadmasterDashboard({
      academicYearId: activeAcademicYear.id,
      searchState,
      activeMonth,
      attendanceRule: schoolContext.attendanceRule,
    })
    return base
  }

  return base
}
