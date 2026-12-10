import { and, asc, desc, eq, gte, inArray, lte, or, sql } from 'drizzle-orm'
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
  teachingDocuments,
  teachingJournals,
  teachingSchedules,
  users,
} from '@/server/db/schema'
import { getGradesOverview } from '@/server/modules/assessment/service'
import { calculateAttendanceMetrics } from '@/server/modules/attendance/service'
import { getHolidayMarkersForDate } from '@/server/modules/calendar/service'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { extractProsemPlannedMeetings } from '@/server/modules/teaching-document/calendar-helper'
import {
  normalizeSchoolDaysPerWeek,
  type SchoolDaysPerWeek,
} from '@/shared/constants/calendar'
import { USER_ROLES } from '@/shared/constants/roles'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import {
  LAGGING_MATERIAL_PROGRESS_THRESHOLD,
  type DashboardSearchParams,
  type UpdateMaterialTargetsPayload,
} from '@/shared/schemas/dashboard'
import type { GradingRuleSummaryDto } from '@/shared/types/assessment'
import type { AttendanceRuleSummaryDto } from '@/shared/types/attendance'
import type { AuthUser } from '@/shared/types/auth'
import type {
  AdminDashboardDataDto,
  DashboardAttendanceChartPointDto,
  DashboardResponse,
  DashboardTodayScheduleItemDto,
  HeadmasterDashboardDataDto,
  HeadmasterMaterialProgressSummaryDto,
  HeadmasterPendingReviewDocumentDto,
  HeadmasterPendingReviewSummaryDto,
  HeadmasterTeacherMaterialProgressRowDto,
  MaterialProgressItemDto,
  MaterialProgressStatus,
  MaterialProgressTargetSource,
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

// Menghitung persentase ketercapaian materi per penugasan mengajar (maksimal 100%, aman dari pembagian nol)
export function calculateMaterialProgressMetrics(
  journalCount: number,
  targetMeetings: number | null | undefined,
): {
  progressPercentage: number | null
  status: MaterialProgressStatus
  isLagging: boolean
} {
  if (targetMeetings === null || targetMeetings === undefined || targetMeetings <= 0) {
    return {
      progressPercentage: null,
      status: 'unconfigured',
      isLagging: false,
    }
  }

  const safeJournals = Math.max(0, journalCount)
  const rawPercent = (safeJournals / targetMeetings) * 100
  const cappedPercent = Math.min(100, Number(rawPercent.toFixed(1)))
  const isLagging = cappedPercent < LAGGING_MATERIAL_PROGRESS_THRESHOLD

  const status: MaterialProgressStatus =
    cappedPercent >= 100 ? 'completed' : isLagging ? 'lagging' : 'on_track'

  return {
    progressPercentage: cappedPercent,
    status,
    isLagging,
  }
}

export interface ApprovedProsemTargetInfo {
  documentId: string
  title: string
  plannedMeetings: number
}

// Menentukan target pertemuan aktif: prioritaskan Prosem disetujui, cadangan ke target manual guru
export function resolveMaterialProgressTarget(input: {
  approvedProsem: ApprovedProsemTargetInfo | null | undefined
  manualTargetMeetings: number | null | undefined
}): {
  targetMeetings: number | null
  targetSource: MaterialProgressTargetSource
  manualTargetMeetings: number | null
  approvedProsemId: string | null
  approvedProsemTitle: string | null
} {
  const manualTarget =
    typeof input.manualTargetMeetings === 'number' &&
    Number.isFinite(input.manualTargetMeetings) &&
    input.manualTargetMeetings > 0
      ? Math.trunc(input.manualTargetMeetings)
      : null

  if (
    input.approvedProsem &&
    Number.isFinite(input.approvedProsem.plannedMeetings) &&
    input.approvedProsem.plannedMeetings > 0
  ) {
    return {
      targetMeetings: Math.trunc(input.approvedProsem.plannedMeetings),
      targetSource: 'prosem',
      manualTargetMeetings: manualTarget,
      approvedProsemId: input.approvedProsem.documentId,
      approvedProsemTitle: input.approvedProsem.title,
    }
  }

  if (manualTarget !== null) {
    return {
      targetMeetings: manualTarget,
      targetSource: 'manual',
      manualTargetMeetings: manualTarget,
      approvedProsemId: null,
      approvedProsemTitle: null,
    }
  }

  return {
    targetMeetings: null,
    targetSource: 'none',
    manualTargetMeetings: null,
    approvedProsemId: null,
    approvedProsemTitle: null,
  }
}

// Mengambil Prosem terbaru yang sudah disetujui Kepala Sekolah per penugasan mengajar
async function getApprovedProsemTargetsByAssignment(
  assignmentIds: string[],
): Promise<Map<string, ApprovedProsemTargetInfo>> {
  const result = new Map<string, ApprovedProsemTargetInfo>()
  if (assignmentIds.length === 0) return result

  const db = getDb()
  const rows = await db
    .select({
      id: teachingDocuments.id,
      subjectAssignmentId: teachingDocuments.subjectAssignmentId,
      title: teachingDocuments.title,
      content: teachingDocuments.content,
    })
    .from(teachingDocuments)
    .where(
      and(
        inArray(teachingDocuments.subjectAssignmentId, assignmentIds),
        eq(teachingDocuments.type, 'prosem'),
        eq(teachingDocuments.status, 'disetujui'),
      ),
    )
    .orderBy(desc(teachingDocuments.reviewedAt), desc(teachingDocuments.updatedAt))

  for (const row of rows) {
    if (result.has(row.subjectAssignmentId)) continue
    const plannedMeetings = extractProsemPlannedMeetings(row.content)
    if (plannedMeetings !== null && plannedMeetings > 0) {
      result.set(row.subjectAssignmentId, {
        documentId: row.id,
        title: row.title,
        plannedMeetings,
      })
    }
  }

  return result
}

// Merangkum daftar progres ketercapaian materi milik satu guru atau kumpulan penugasan
export function summarizeMaterialProgressItems(items: ReadonlyArray<MaterialProgressItemDto>): {
  configuredTargetCount: number
  laggingAssignmentCount: number
  averageProgressPercentage: number | null
} {
  const configured = items.filter(
    (item): item is MaterialProgressItemDto & { progressPercentage: number } =>
      item.progressPercentage !== null,
  )

  const averageProgressPercentage =
    configured.length > 0
      ? Math.min(
          100,
          Number(
            (
              configured.reduce((sum, item) => sum + item.progressPercentage, 0) / configured.length
            ).toFixed(1),
          ),
        )
      : null

  return {
    configuredTargetCount: configured.length,
    laggingAssignmentCount: configured.filter((item) => item.isLagging).length,
    averageProgressPercentage,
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
  schoolDaysPerWeek: SchoolDaysPerWeek
  attendanceRule: AttendanceRuleSummaryDto
  gradingRule: GradingRuleSummaryDto
}> {
  const db = getDb()
  const rows = await db
    .select({
      schoolName: schoolSettings.schoolName,
      educationLevel: schoolSettings.educationLevel,
      schoolDaysPerWeek: schoolSettings.schoolDaysPerWeek,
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
    schoolDaysPerWeek: normalizeSchoolDaysPerWeek(row?.schoolDaysPerWeek),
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
  schoolDaysPerWeek: SchoolDaysPerWeek
  attendanceRule: AttendanceRuleSummaryDto
}): Promise<TeacherDashboardDataDto> {
  const db = getDb()

  const [myAssignments, homeroomRows] = await Promise.all([
    db
      .select({
        id: subjectAssignments.id,
        classId: classes.id,
        className: classes.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        targetMeetings: subjectAssignments.targetMeetings,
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
      materialProgress: [],
      configuredTargetCount: 0,
      laggingAssignmentCount: 0,
      averageMaterialProgressPercentage: null,
    }
  }

  const assignmentIds = myAssignments.map((a) => a.id)

  const [
    todayScheduleRows,
    todayJournalRows,
    attendanceRawRows,
    semesterJournalCountRows,
    approvedProsemByAssignment,
  ] = await Promise.all([
    params.todayWeekday <= params.schoolDaysPerWeek
      ? db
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
          .innerJoin(
            subjectAssignments,
            eq(teachingSchedules.subjectAssignmentId, subjectAssignments.id),
          )
          .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
          .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
          .where(
            and(
              inArray(teachingSchedules.subjectAssignmentId, assignmentIds),
              eq(teachingSchedules.dayOfWeek, params.todayWeekday),
            ),
          )
          .orderBy(asc(teachingSchedules.startTime))
      : Promise.resolve([]),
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
    db
      .select({
        subjectAssignmentId: teachingJournals.subjectAssignmentId,
        count: sql<number>`count(*)::int`,
      })
      .from(teachingJournals)
      .where(inArray(teachingJournals.subjectAssignmentId, assignmentIds))
      .groupBy(teachingJournals.subjectAssignmentId),
    getApprovedProsemTargetsByAssignment(assignmentIds),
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

  // Menghitung progres ketercapaian materi semester berjalan per kelas-mapel
  const journalCountByAssignment = new Map<string, number>(
    semesterJournalCountRows.map((row) => [row.subjectAssignmentId, Number(row.count ?? 0)]),
  )

  const materialProgress: MaterialProgressItemDto[] = myAssignments.map((assignment) => {
    const journalCount = journalCountByAssignment.get(assignment.id) ?? 0
    const resolvedTarget = resolveMaterialProgressTarget({
      approvedProsem: approvedProsemByAssignment.get(assignment.id),
      manualTargetMeetings: assignment.targetMeetings,
    })
    const metrics = calculateMaterialProgressMetrics(journalCount, resolvedTarget.targetMeetings)
    return {
      subjectAssignmentId: assignment.id,
      classId: assignment.classId,
      className: assignment.className,
      subjectId: assignment.subjectId,
      subjectCode: assignment.subjectCode,
      subjectName: assignment.subjectName,
      label: `${assignment.className} · ${assignment.subjectCode}`,
      subLabel: `Kelas ${assignment.className} — ${assignment.subjectName}`,
      journalCount,
      targetMeetings: resolvedTarget.targetMeetings,
      targetSource: resolvedTarget.targetSource,
      manualTargetMeetings: resolvedTarget.manualTargetMeetings,
      approvedProsemId: resolvedTarget.approvedProsemId,
      approvedProsemTitle: resolvedTarget.approvedProsemTitle,
      progressPercentage: metrics.progressPercentage,
      status: metrics.status,
      isLagging: metrics.isLagging,
    }
  })

  const progressSummary = summarizeMaterialProgressItems(materialProgress)

  return {
    totalAssignments: myAssignments.length,
    todaySchedules,
    homeroomClasses: homeroomRows,
    attendanceChart,
    averageAttendancePercentage,
    materialProgress,
    configuredTargetCount: progressSummary.configuredTargetCount,
    laggingAssignmentCount: progressSummary.laggingAssignmentCount,
    averageMaterialProgressPercentage: progressSummary.averageProgressPercentage,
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
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        targetMeetings: subjectAssignments.targetMeetings,
      })
      .from(subjectAssignments)
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(eq(subjectAssignments.academicYearId, params.academicYearId))
      .orderBy(asc(classes.name), asc(subjects.name)),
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

  const [
    journalCounts,
    attendanceCountsByTeacher,
    assessmentCounts,
    scoreCounts,
    classAttendanceRows,
    semesterJournalByAssignmentRows,
    approvedProsemByAssignment,
    teachingDocumentRows,
  ] =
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
          // Jumlah jurnal per penugasan mengajar sepanjang semester aktif (untuk progres ketercapaian materi)
          db
            .select({
              subjectAssignmentId: teachingJournals.subjectAssignmentId,
              count: sql<number>`count(${teachingJournals.id})::int`,
            })
            .from(teachingJournals)
            .where(inArray(teachingJournals.subjectAssignmentId, assignmentIds))
            .groupBy(teachingJournals.subjectAssignmentId),
          getApprovedProsemTargetsByAssignment(assignmentIds),
          // Ringkasan perangkat ajar & antrean review Kepala Sekolah (Tahap E)
          db
            .select({
              id: teachingDocuments.id,
              title: teachingDocuments.title,
              type: teachingDocuments.type,
              status: teachingDocuments.status,
              submittedAt: teachingDocuments.submittedAt,
              updatedAt: teachingDocuments.updatedAt,
              teacherName: users.name,
              className: classes.name,
              subjectCode: subjects.code,
              subjectName: subjects.name,
            })
            .from(teachingDocuments)
            .innerJoin(
              subjectAssignments,
              eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id),
            )
            .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
            .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
            .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
            .where(inArray(teachingDocuments.subjectAssignmentId, assignmentIds))
            .orderBy(desc(teachingDocuments.submittedAt), desc(teachingDocuments.updatedAt)),
        ])
      : [[], [], [], [], [], [], new Map<string, ApprovedProsemTargetInfo>(), []]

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

  // Menghitung progres ketercapaian materi semua guru untuk Kepala Sekolah (hanya membaca)
  const semesterJournalByAssignment = new Map<string, number>(
    semesterJournalByAssignmentRows.map((row) => [
      row.subjectAssignmentId,
      Number(row.count ?? 0),
    ]),
  )

  const assignmentsByTeacher = new Map<string, MaterialProgressItemDto[]>()
  const allProgressItems: MaterialProgressItemDto[] = []

  for (const row of assignmentRows) {
    const journalCount = semesterJournalByAssignment.get(row.id) ?? 0
    const resolvedTarget = resolveMaterialProgressTarget({
      approvedProsem: approvedProsemByAssignment.get(row.id),
      manualTargetMeetings: row.targetMeetings,
    })
    const metrics = calculateMaterialProgressMetrics(journalCount, resolvedTarget.targetMeetings)
    const item: MaterialProgressItemDto = {
      subjectAssignmentId: row.id,
      classId: row.classId,
      className: row.className,
      subjectId: row.subjectId,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      label: `${row.className} · ${row.subjectCode}`,
      subLabel: `Kelas ${row.className} — ${row.subjectName}`,
      journalCount,
      targetMeetings: resolvedTarget.targetMeetings,
      targetSource: resolvedTarget.targetSource,
      manualTargetMeetings: resolvedTarget.manualTargetMeetings,
      approvedProsemId: resolvedTarget.approvedProsemId,
      approvedProsemTitle: resolvedTarget.approvedProsemTitle,
      progressPercentage: metrics.progressPercentage,
      status: metrics.status,
      isLagging: metrics.isLagging,
    }
    allProgressItems.push(item)
    const list = assignmentsByTeacher.get(row.teacherId) ?? []
    list.push(item)
    assignmentsByTeacher.set(row.teacherId, list)
  }

  const allTeacherProgressRows: HeadmasterTeacherMaterialProgressRowDto[] = teacherUsers.map(
    (teacher) => {
      const items = assignmentsByTeacher.get(teacher.id) ?? []
      const summary = summarizeMaterialProgressItems(items)
      const totalJournals = items.reduce((sum, i) => sum + i.journalCount, 0)
      const totalTargets = items.reduce((sum, i) => sum + (i.targetMeetings ?? 0), 0)

      const isLagging =
        (summary.averageProgressPercentage !== null &&
          summary.averageProgressPercentage < LAGGING_MATERIAL_PROGRESS_THRESHOLD) ||
        summary.laggingAssignmentCount > 0

      let status: HeadmasterTeacherMaterialProgressRowDto['status'] = 'on_track'
      if (items.length === 0) {
        status = 'no_assignment'
      } else if (summary.configuredTargetCount === 0) {
        status = 'unconfigured'
      } else if (isLagging) {
        status = 'lagging'
      } else if (
        summary.averageProgressPercentage === 100 &&
        summary.configuredTargetCount === items.length
      ) {
        status = 'completed'
      }

      return {
        teacherId: teacher.id,
        teacherName: teacher.name,
        teacherEmail: teacher.email,
        teacherNip: teacher.nip ?? null,
        assignmentCount: items.length,
        configuredTargetCount: summary.configuredTargetCount,
        totalJournals,
        totalTargets,
        averageProgressPercentage: summary.averageProgressPercentage,
        laggingAssignmentCount: summary.laggingAssignmentCount,
        status,
        isLagging,
        assignments: items,
      }
    },
  )

  const overallMaterialSummary = summarizeMaterialProgressItems(allProgressItems)
  const materialProgressSummary: HeadmasterMaterialProgressSummaryDto = {
    totalAssignments: allProgressItems.length,
    configuredAssignments: overallMaterialSummary.configuredTargetCount,
    laggingTeachersCount: allTeacherProgressRows.filter((row) => row.isLagging).length,
    laggingAssignmentsCount: overallMaterialSummary.laggingAssignmentCount,
    averageProgressPercentage: overallMaterialSummary.averageProgressPercentage,
    thresholdPercentage: LAGGING_MATERIAL_PROGRESS_THRESHOLD,
  }

  let filteredTeacherProgress = allTeacherProgressRows
  if (params.searchState.progressFilter === 'lagging') {
    filteredTeacherProgress = filteredTeacherProgress.filter((row) => row.isLagging)
  } else if (params.searchState.progressFilter === 'on_track') {
    filteredTeacherProgress = filteredTeacherProgress.filter(
      (row) => row.status === 'on_track' || row.status === 'completed',
    )
  } else if (params.searchState.progressFilter === 'unconfigured') {
    filteredTeacherProgress = filteredTeacherProgress.filter(
      (row) => row.status === 'unconfigured' || row.configuredTargetCount < row.assignmentCount,
    )
  }

  // Ringkasan dokumen perangkat ajar menunggu review untuk Dasbor Kepala Sekolah
  let waitingReviewCount = 0
  let draftCount = 0
  let approvedCount = 0
  const recentPendingDocuments: HeadmasterPendingReviewDocumentDto[] = []

  for (const doc of teachingDocumentRows) {
    if (doc.status === 'menunggu_review') {
      waitingReviewCount += 1
      if (recentPendingDocuments.length < 5) {
        recentPendingDocuments.push({
          id: doc.id,
          title: doc.title,
          type: doc.type,
          teacherName: doc.teacherName,
          className: doc.className,
          subjectCode: doc.subjectCode,
          subjectName: doc.subjectName,
          submittedAt: doc.submittedAt ? doc.submittedAt.toISOString() : null,
        })
      }
    } else if (doc.status === 'draft') {
      draftCount += 1
    } else if (doc.status === 'disetujui') {
      approvedCount += 1
    }
  }

  const pendingReviewSummary: HeadmasterPendingReviewSummaryDto = {
    waitingReviewCount,
    draftCount,
    approvedCount,
    recentPendingDocuments,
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
    materialProgressSummary,
    teacherMaterialProgress: filteredTeacherProgress,
    pendingReviewSummary,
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

  const todayHolidays = activeAcademicYear
    ? await getHolidayMarkersForDate(activeAcademicYear.id, todayDate)
    : []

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
    todayHolidays,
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
      schoolDaysPerWeek: schoolContext.schoolDaysPerWeek,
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

export type UpdateMaterialTargetsResult =
  | { ok: true; data: { updatedCount: number; message: string } }
  | { ok: false; status: 400 | 403 | 404; code: string; message: string }

// Menyimpan target jumlah pertemuan per semester milik Guru (verifikasi kepemilikan penugasan di server)
export async function updateTeacherMaterialTargets(
  payload: UpdateMaterialTargetsPayload,
  user: AuthUser,
): Promise<UpdateMaterialTargetsResult> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const activeAcademicYear = await getActiveAcademicYear()
  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Tahun ajaran aktif belum diatur oleh Admin sekolah.',
    }
  }

  // Deduplikasi entri jika ada ID penugasan yang sama
  const targetByAssignmentId = new Map<string, number | null>()
  for (const item of payload.targets) {
    targetByAssignmentId.set(item.subjectAssignmentId, item.targetMeetings)
  }

  const requestedIds = Array.from(targetByAssignmentId.keys())
  const existingAssignments = await db
    .select({
      id: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(subjectAssignments)
    .where(inArray(subjectAssignments.id, requestedIds))

  if (existingAssignments.length !== requestedIds.length) {
    return {
      ok: false,
      status: 404,
      code: 'ASSIGNMENT_NOT_FOUND',
      message: 'Sebagian penugasan mengajar tidak ditemukan.',
    }
  }

  for (const assignment of existingAssignments) {
    if (assignment.teacherId !== user.id) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN',
        message: 'Anda tidak berhak mengatur target pertemuan milik guru lain.',
      }
    }
    if (assignment.academicYearId !== activeAcademicYear.id) {
      return {
        ok: false,
        status: 400,
        code: 'INACTIVE_ACADEMIC_YEAR_ASSIGNMENT',
        message: 'Target hanya dapat diubah untuk penugasan pada tahun ajaran aktif.',
      }
    }
  }

  const now = new Date()
  await db.transaction(async (tx) => {
    for (const [assignmentId, targetMeetings] of targetByAssignmentId.entries()) {
      await tx
        .update(subjectAssignments)
        .set({
          targetMeetings,
          updatedAt: now,
        })
        .where(
          and(
            eq(subjectAssignments.id, assignmentId),
            eq(subjectAssignments.teacherId, user.id),
          ),
        )
    }
  })

  return {
    ok: true,
    data: {
      updatedCount: targetByAssignmentId.size,
      message: 'Target jumlah pertemuan per semester berhasil disimpan.',
    },
  }
}
