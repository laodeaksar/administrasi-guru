import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  assessmentAnalysisItems,
  assessmentCategories,
  assessments,
  classMembers,
  classes,
  onlineAssignmentQuestions,
  onlineAssignments,
  questionBlueprintItems,
  questionBlueprints,
  questionItems,
  schoolSettings,
  studentAssignmentAnswers,
  studentAssignmentAttempts,
  studentItemScores,
  studentScores,
  students,
  subjectAssignments,
  subjects,
  users,
} from '@/server/db/schema'
import { computeItemAnalysis } from '@/server/modules/item-analysis/calculator'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { ONLINE_ASSIGNMENT_STATUS, STUDENT_ATTEMPT_STATUS } from '@/shared/constants/assignment'
import { QUESTION_TYPES } from '@/shared/constants/question-bank'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  ConfigureAnalysisItemsPayload,
  ImportBlueprintAnalysisPayload,
  SaveItemScoresPayload,
} from '@/shared/schemas/item-analysis'
import type { AuthUser } from '@/shared/types/auth'
import type {
  AnalysisAssessmentOptionDto,
  AnalysisAssignmentOptionDto,
  AnalysisBlueprintOptionDto,
  AnalysisItemDefinitionDto,
  AnalysisMatrixStudentDto,
  AnalysisOnlineAssignmentOptionDto,
  AssessmentItemAnalysisResponse,
  EnrichmentStudentRowDto,
  ItemAnalysisOptionsResponse,
  OnlineAssignmentItemAnalysisResponse,
  RemedialStudentRowDto,
} from '@/shared/types/item-analysis'

// Layanan bisnis Analisis Butir Soal, Daftar Remedial, dan Daftar Pengayaan (Tahap 3 — Tahap D).
// Hak akses wajib dicek di server: Guru (kelola asesmen miliknya), Kepala Sekolah & Admin (baca-saja), Siswa ditolak 403.

export type ItemAnalysisServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404 | 409; code: string; message: string }

function parseNumericOrNull(value: string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

function roundToTwo(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function ensureViewerRole(user: AuthUser): { ok: true } | {
  ok: false
  status: 403
  code: string
  message: string
} {
  if (
    user.role === USER_ROLES.TEACHER ||
    user.role === USER_ROLES.HEADMASTER ||
    user.role === USER_ROLES.ADMIN
  ) {
    return { ok: true }
  }
  return {
    ok: false,
    status: 403,
    code: 'FORBIDDEN',
    message: 'Menu Analisis Butir Soal hanya dapat diakses oleh Guru, Kepala Sekolah, dan Admin.',
  }
}

function ensureTeacherRole(user: AuthUser): { ok: true } | {
  ok: false
  status: 403
  code: string
  message: string
} {
  if (user.role === USER_ROLES.TEACHER) {
    return { ok: true }
  }
  return {
    ok: false,
    status: 403,
    code: 'FORBIDDEN',
    message: 'Hanya Guru pengampu mata pelajaran yang dapat mengelola butir dan skor analisis soal.',
  }
}

async function getGradingSettingsSnapshot() {
  const db = getDb()
  const rows = await db.select().from(schoolSettings).where(eq(schoolSettings.id, 1)).limit(1)
  const row = rows[0]
  const minScore = parseNumericOrNull(row?.minScore)
  const maxScore = parseNumericOrNull(row?.maxScore)
  const passingGrade = parseNumericOrNull(row?.passingGrade)
  const enrichmentThreshold = parseNumericOrNull(row?.enrichmentThreshold)
  const gradingConfigured =
    minScore !== null &&
    maxScore !== null &&
    passingGrade !== null &&
    Boolean(row?.remedialRule)

  return {
    gradingConfigured,
    minScore,
    maxScore,
    passingGrade,
    enrichmentThreshold,
  }
}

interface ResolvedAssessmentContext {
  id: string
  title: string
  date: string
  passingThreshold: number | null
  categoryName: string
  categoryType: string
  subjectAssignmentId: string
  academicYearId: string
  classId: string
  className: string
  subjectId: string
  subjectCode: string
  subjectName: string
  teacherId: string
  teacherName: string
}

async function resolveAccessibleAssessment(
  assessmentId: string,
  user: AuthUser,
  requireOwnerTeacher: boolean,
): Promise<ItemAnalysisServiceResult<ResolvedAssessmentContext>> {
  const roleCheck = requireOwnerTeacher ? ensureTeacherRole(user) : ensureViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      date: assessments.date,
      passingThreshold: assessments.passingThreshold,
      categoryName: assessmentCategories.name,
      categoryType: assessmentCategories.type,
      subjectAssignmentId: subjectAssignments.id,
      academicYearId: subjectAssignments.academicYearId,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
    })
    .from(assessments)
    .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
    .innerJoin(
      subjectAssignments,
      eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id),
    )
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(eq(assessments.id, assessmentId))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Asesmen tidak ditemukan.',
    }
  }

  // Isolasi kepemilikan: Guru hanya boleh mengakses atau mengelola asesmen yang ia ampu
  if (user.role === USER_ROLES.TEACHER && row.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menganalisis asesmen dari kelas dan mata pelajaran yang Anda ampu.',
    }
  }

  return {
    ok: true,
    data: {
      ...row,
      passingThreshold: parseNumericOrNull(row.passingThreshold),
    },
  }
}

// ============================================================================
// 1. OPSI HALAMAN /analisis-soal (Daftar Penugasan, Asesmen & Status Pengaturan)
// ============================================================================
export async function getItemAnalysisOptions(
  user: AuthUser,
): Promise<ItemAnalysisServiceResult<ItemAnalysisOptionsResponse>> {
  const roleCheck = ensureViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  await ensureDatabaseBootstrapped()
  const [activeAcademicYear, settingsStatus] = await Promise.all([
    getActiveAcademicYear(),
    getGradingSettingsSnapshot(),
  ])

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        activeAcademicYear: null,
        canManage: user.role === USER_ROLES.TEACHER,
        assignments: [],
        assessments: [],
        onlineAssignments: [],
        settingsStatus,
      },
    }
  }

  const db = getDb()
  const assignmentConditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]
  if (user.role === USER_ROLES.TEACHER) {
    assignmentConditions.push(eq(subjectAssignments.teacherId, user.id))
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
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(and(...assignmentConditions))
    .orderBy(asc(classes.name), asc(subjects.name), asc(users.name))

  const assignments: AnalysisAssignmentOptionDto[] = assignmentRows.map((row) => ({
    ...row,
    label:
      user.role === USER_ROLES.TEACHER
        ? `Kelas ${row.className} · ${row.subjectName}`
        : `Kelas ${row.className} · ${row.subjectName} (${row.teacherName})`,
  }))

  const assignmentIds = assignmentRows.map((r) => r.id)
  if (assignmentIds.length === 0) {
    return {
      ok: true,
      data: {
        activeAcademicYear,
        canManage: user.role === USER_ROLES.TEACHER,
        assignments,
        assessments: [],
        onlineAssignments: [],
        settingsStatus,
      },
    }
  }

  const assessmentRows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      date: assessments.date,
      passingThreshold: assessments.passingThreshold,
      categoryName: assessmentCategories.name,
      categoryType: assessmentCategories.type,
      subjectAssignmentId: subjectAssignments.id,
      classId: classes.id,
      className: classes.name,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherId: users.id,
      teacherName: users.name,
    })
    .from(assessments)
    .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
    .innerJoin(
      subjectAssignments,
      eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id),
    )
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(inArray(subjectAssignments.id, assignmentIds))
    .orderBy(desc(assessments.date), asc(classes.name), asc(assessments.title))

  const assessmentIds = assessmentRows.map((a) => a.id)

  const [itemCounts, scoreCounts] =
    assessmentIds.length > 0
      ? await Promise.all([
          db
            .select({
              assessmentId: assessmentAnalysisItems.assessmentId,
              count: sql<number>`count(*)::int`,
            })
            .from(assessmentAnalysisItems)
            .where(inArray(assessmentAnalysisItems.assessmentId, assessmentIds))
            .groupBy(assessmentAnalysisItems.assessmentId),
          db
            .select({
              assessmentId: assessmentAnalysisItems.assessmentId,
              studentCount: sql<number>`count(distinct ${studentItemScores.studentId})::int`,
            })
            .from(studentItemScores)
            .innerJoin(
              assessmentAnalysisItems,
              eq(studentItemScores.analysisItemId, assessmentAnalysisItems.id),
            )
            .where(inArray(assessmentAnalysisItems.assessmentId, assessmentIds))
            .groupBy(assessmentAnalysisItems.assessmentId),
        ])
      : [[], []]

  const itemCountMap = new Map(itemCounts.map((r) => [r.assessmentId, r.count]))
  const scoreCountMap = new Map(scoreCounts.map((r) => [r.assessmentId, r.studentCount]))

  const assessmentOptions: AnalysisAssessmentOptionDto[] = assessmentRows.map((row) => ({
    id: row.id,
    title: row.title,
    date: row.date,
    categoryName: row.categoryName,
    categoryType: row.categoryType,
    subjectAssignmentId: row.subjectAssignmentId,
    classId: row.classId,
    className: row.className,
    subjectName: row.subjectName,
    subjectCode: row.subjectCode,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    passingThreshold: parseNumericOrNull(row.passingThreshold),
    analysisItemCount: itemCountMap.get(row.id) ?? 0,
    scoredStudentCount: scoreCountMap.get(row.id) ?? 0,
  }))

  // Daftar Tugas Online yang sudah diterbitkan pada tahun ajaran aktif (sesuai cakupan peran)
  const onlineAssignmentRows = await db
    .select({
      id: onlineAssignments.id,
      title: onlineAssignments.title,
      publishedAt: onlineAssignments.publishedAt,
      dueAt: onlineAssignments.dueAt,
      subjectAssignmentId: subjectAssignments.id,
      classId: classes.id,
      className: classes.name,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherId: users.id,
      teacherName: users.name,
      linkedAssessmentId: onlineAssignments.assessmentId,
      linkedAssessmentTitle: assessments.title,
    })
    .from(onlineAssignments)
    .innerJoin(subjectAssignments, eq(onlineAssignments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(assessments, eq(onlineAssignments.assessmentId, assessments.id))
    .where(
      and(
        inArray(subjectAssignments.id, assignmentIds),
        eq(onlineAssignments.status, ONLINE_ASSIGNMENT_STATUS.PUBLISHED),
      ),
    )
    .orderBy(desc(onlineAssignments.publishedAt), asc(classes.name), asc(onlineAssignments.title))

  const onlineAssignmentIds = onlineAssignmentRows.map((a) => a.id)

  const [onlineQuestionCounts, onlineAttemptStats] =
    onlineAssignmentIds.length > 0
      ? await Promise.all([
          db
            .select({
              assignmentId: onlineAssignmentQuestions.assignmentId,
              count: sql<number>`count(*)::int`,
            })
            .from(onlineAssignmentQuestions)
            .where(inArray(onlineAssignmentQuestions.assignmentId, onlineAssignmentIds))
            .groupBy(onlineAssignmentQuestions.assignmentId),
          db
            .select({
              assignmentId: studentAssignmentAttempts.assignmentId,
              submittedCount: sql<number>`count(*) filter (where ${studentAssignmentAttempts.status} in ('dikumpulkan', 'sudah_dinilai'))::int`,
              gradedCount: sql<number>`count(*) filter (where ${studentAssignmentAttempts.status} = 'sudah_dinilai')::int`,
            })
            .from(studentAssignmentAttempts)
            .where(inArray(studentAssignmentAttempts.assignmentId, onlineAssignmentIds))
            .groupBy(studentAssignmentAttempts.assignmentId),
        ])
      : [[], []]

  const onlineQuestionCountMap = new Map(
    onlineQuestionCounts.map((r) => [r.assignmentId, Number(r.count ?? 0)]),
  )
  const onlineAttemptStatsMap = new Map(
    onlineAttemptStats.map((r) => [
      r.assignmentId,
      {
        submittedCount: Number(r.submittedCount ?? 0),
        gradedCount: Number(r.gradedCount ?? 0),
      },
    ]),
  )

  const onlineAssignmentOptions: AnalysisOnlineAssignmentOptionDto[] = onlineAssignmentRows.map(
    (row) => {
      const attemptStat = onlineAttemptStatsMap.get(row.id)
      return {
        id: row.id,
        title: row.title,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        dueAt: row.dueAt ? row.dueAt.toISOString() : null,
        subjectAssignmentId: row.subjectAssignmentId,
        classId: row.classId,
        className: row.className,
        subjectName: row.subjectName,
        subjectCode: row.subjectCode,
        teacherId: row.teacherId,
        teacherName: row.teacherName,
        linkedAssessmentId: row.linkedAssessmentId ?? null,
        linkedAssessmentTitle: row.linkedAssessmentTitle ?? null,
        questionCount: onlineQuestionCountMap.get(row.id) ?? 0,
        submittedStudentCount: attemptStat?.submittedCount ?? 0,
        gradedStudentCount: attemptStat?.gradedCount ?? 0,
      }
    },
  )

  return {
    ok: true,
    data: {
      activeAcademicYear,
      canManage: user.role === USER_ROLES.TEACHER,
      assignments,
      assessments: assessmentOptions,
      onlineAssignments: onlineAssignmentOptions,
      settingsStatus,
    },
  }
}

// ============================================================================
// 2. DETAIL ANALISIS BUTIR SOAL, MATRIKS SKOR, REMEDIAL & PENGAYAAN
// ============================================================================
export async function getAssessmentItemAnalysis(
  assessmentId: string,
  user: AuthUser,
): Promise<ItemAnalysisServiceResult<AssessmentItemAnalysisResponse>> {
  const ctxRes = await resolveAccessibleAssessment(assessmentId, user, false)
  if (!ctxRes.ok) return ctxRes
  const ctx = ctxRes.data

  const db = getDb()
  const [settingsStatus, rawItems, enrolledStudents, scoreRows, blueprintRows] = await Promise.all([
    getGradingSettingsSnapshot(),
    db
      .select({
        id: assessmentAnalysisItems.id,
        questionItemId: assessmentAnalysisItems.questionItemId,
        questionNumber: assessmentAnalysisItems.questionNumber,
        label: assessmentAnalysisItems.label,
        maxScore: assessmentAnalysisItems.maxScore,
        learningObjective: questionItems.learningObjective,
        questionType: questionItems.questionType,
      })
      .from(assessmentAnalysisItems)
      .leftJoin(questionItems, eq(assessmentAnalysisItems.questionItemId, questionItems.id))
      .where(eq(assessmentAnalysisItems.assessmentId, assessmentId))
      .orderBy(asc(assessmentAnalysisItems.questionNumber)),
    db
      .select({
        studentId: students.id,
        nisn: students.nisn,
        studentName: students.name,
      })
      .from(classMembers)
      .innerJoin(students, eq(classMembers.studentId, students.id))
      .where(
        and(
          eq(classMembers.classId, ctx.classId),
          eq(classMembers.academicYearId, ctx.academicYearId),
          eq(students.isActive, true),
        ),
      )
      .orderBy(asc(students.name)),
    db
      .select({
        studentId: studentScores.studentId,
        nisn: students.nisn,
        studentName: students.name,
        initialScore: studentScores.initialScore,
        remedialScore: studentScores.remedialScore,
        finalScore: studentScores.finalScore,
      })
      .from(studentScores)
      .innerJoin(students, eq(studentScores.studentId, students.id))
      .where(eq(studentScores.assessmentId, assessmentId))
      .orderBy(asc(students.name)),
    user.role === USER_ROLES.TEACHER
      ? db
          .select({
            id: questionBlueprints.id,
            subjectAssignmentId: questionBlueprints.subjectAssignmentId,
            title: questionBlueprints.title,
            assessmentLabel: questionBlueprints.assessmentLabel,
            questionCount: sql<number>`count(${questionBlueprintItems.id})::int`,
          })
          .from(questionBlueprints)
          .leftJoin(
            questionBlueprintItems,
            eq(questionBlueprintItems.blueprintId, questionBlueprints.id),
          )
          .where(eq(questionBlueprints.subjectAssignmentId, ctx.subjectAssignmentId))
          .groupBy(questionBlueprints.id)
          .orderBy(desc(questionBlueprints.updatedAt))
      : Promise.resolve([]),
  ])

  const analysisItemIds = rawItems.map((item) => item.id)
  const rawItemScores =
    analysisItemIds.length > 0
      ? await db
          .select({
            analysisItemId: studentItemScores.analysisItemId,
            studentId: studentItemScores.studentId,
            score: studentItemScores.score,
          })
          .from(studentItemScores)
          .where(inArray(studentItemScores.analysisItemId, analysisItemIds))
      : []

  const items: AnalysisItemDefinitionDto[] = rawItems.map((row) => ({
    id: row.id,
    questionItemId: row.questionItemId,
    questionNumber: row.questionNumber,
    label: row.label?.trim() || `Soal No. ${row.questionNumber}`,
    maxScore: Number(row.maxScore),
    learningObjective: row.learningObjective ?? null,
    questionType: row.questionType ?? null,
  }))

  const numericScores = rawItemScores.map((r) => ({
    analysisItemId: r.analysisItemId,
    studentId: r.studentId,
    score: Number(r.score),
  }))

  // Hitung Tingkat Kesukaran (P) dan Daya Pembeda (D) di server tanpa pembagian nol
  const computed = computeItemAnalysis(items, numericScores)

  // Susun matriks skor per siswa untuk input guru maupun pratinjau baca-saja
  const scoreLookup = new Map<string, Map<string, number>>()
  for (const s of numericScores) {
    let map = scoreLookup.get(s.studentId)
    if (!map) {
      map = new Map<string, number>()
      scoreLookup.set(s.studentId, map)
    }
    map.set(s.analysisItemId, s.score)
  }

  const matrixStudents: AnalysisMatrixStudentDto[] = enrolledStudents.map((stu) => {
    const stuMap = scoreLookup.get(stu.studentId)
    const scoresByItemId: Record<string, number | null> = {}
    let totalItemScore = 0
    let filledCount = 0

    for (const item of items) {
      const val = stuMap?.get(item.id)
      if (val !== undefined) {
        scoresByItemId[item.id] = roundToTwo(val)
        totalItemScore += val
        filledCount += 1
      } else {
        scoresByItemId[item.id] = null
      }
    }

    return {
      studentId: stu.studentId,
      nisn: stu.nisn,
      studentName: stu.studentName,
      scoresByItemId,
      totalItemScore: roundToTwo(totalItemScore),
      filledCount,
    }
  })

  // Daftar Remedial (mengikuti batas ketercapaian asesmen atau batas ketuntasan sekolah)
  // Cara hitung nilai akhir yang sudah ada di tabel nilai_siswa TIDAK diubah.
  const effectivePassingGrade = ctx.passingThreshold ?? settingsStatus.passingGrade
  const enrichmentThreshold = settingsStatus.enrichmentThreshold

  const remedialStudents: RemedialStudentRowDto[] = []
  let remedialCount = 0
  let completedRemedialCount = 0

  if (effectivePassingGrade !== null) {
    for (const s of scoreRows) {
      const initialScore = Number(s.initialScore)
      const remedialScore = parseNumericOrNull(s.remedialScore)
      const finalScore = Number(s.finalScore)

      if (finalScore < effectivePassingGrade || initialScore < effectivePassingGrade) {
        let status: RemedialStudentRowDto['status']
        if (finalScore < effectivePassingGrade) {
          status = remedialScore === null ? 'perlu_remedial' : 'masih_belum_tuntas'
          remedialCount += 1
        } else {
          status = 'tuntas_setelah_remedial'
          completedRemedialCount += 1
        }

        remedialStudents.push({
          studentId: s.studentId,
          nisn: s.nisn,
          studentName: s.studentName,
          initialScore: roundToTwo(initialScore),
          remedialScore: remedialScore !== null ? roundToTwo(remedialScore) : null,
          finalScore: roundToTwo(finalScore),
          effectivePassingGrade: roundToTwo(effectivePassingGrade),
          gapToPassing: roundToTwo(Math.max(0, effectivePassingGrade - finalScore)),
          status,
        })
      }
    }

    // Urutkan yang belum tuntas paling atas (nilai terendah lebih dulu)
    remedialStudents.sort((a, b) => {
      const rank = (st: RemedialStudentRowDto['status']) =>
        st === 'perlu_remedial' ? 0 : st === 'masih_belum_tuntas' ? 1 : 2
      if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status)
      return a.finalScore - b.finalScore
    })
  }

  // Daftar Pengayaan (mengikuti ambang batas pengayaan dari /pengaturan/penilaian)
  const enrichmentStudents: EnrichmentStudentRowDto[] = []
  if (enrichmentThreshold !== null) {
    for (const s of scoreRows) {
      const initialScore = Number(s.initialScore)
      const finalScore = Number(s.finalScore)
      if (finalScore >= enrichmentThreshold) {
        enrichmentStudents.push({
          studentId: s.studentId,
          nisn: s.nisn,
          studentName: s.studentName,
          initialScore: roundToTwo(initialScore),
          finalScore: roundToTwo(finalScore),
          enrichmentThreshold: roundToTwo(enrichmentThreshold),
          marginAboveThreshold: roundToTwo(finalScore - enrichmentThreshold),
        })
      }
    }
    enrichmentStudents.sort((a, b) => b.finalScore - a.finalScore)
  }

  const availableBlueprints: AnalysisBlueprintOptionDto[] = blueprintRows.map((bp) => ({
    id: bp.id,
    subjectAssignmentId: bp.subjectAssignmentId,
    title: bp.title,
    assessmentLabel: bp.assessmentLabel,
    questionCount: bp.questionCount,
  }))

  return {
    ok: true,
    data: {
      assessment: {
        id: ctx.id,
        title: ctx.title,
        date: ctx.date,
        categoryName: ctx.categoryName,
        categoryType: ctx.categoryType,
        subjectAssignmentId: ctx.subjectAssignmentId,
        classId: ctx.classId,
        className: ctx.className,
        subjectName: ctx.subjectName,
        subjectCode: ctx.subjectCode,
        teacherId: ctx.teacherId,
        teacherName: ctx.teacherName,
        passingThreshold: ctx.passingThreshold,
        analysisItemCount: items.length,
        scoredStudentCount: computed.analyzedStudentCount,
      },
      canManage: user.role === USER_ROLES.TEACHER,
      effectivePassingGrade,
      enrichmentThreshold,
      gradingConfigured: settingsStatus.gradingConfigured,
      availableBlueprints,
      items,
      analyzedItems: computed.analyzedItems,
      matrixStudents,
      remedialStudents,
      enrichmentStudents,
      summary: {
        totalItems: items.length,
        totalStudentsInClass: enrolledStudents.length,
        analyzedStudentCount: computed.analyzedStudentCount,
        upperGroupSize: computed.upperGroupSize,
        lowerGroupSize: computed.lowerGroupSize,
        difficultyCounts: computed.difficultyCounts,
        discriminationCounts: computed.discriminationCounts,
        remedialCount,
        completedRemedialCount,
        enrichmentCount: enrichmentStudents.length,
      },
    },
  }
}

// ============================================================================
// 3. ATUR DAFTAR BUTIR SOAL MANUAL UNTUK ASESMEN (Khusus Guru Pengampu)
// ============================================================================
export async function configureAssessmentAnalysisItems(
  assessmentId: string,
  payload: ConfigureAnalysisItemsPayload,
  user: AuthUser,
): Promise<ItemAnalysisServiceResult<AssessmentItemAnalysisResponse>> {
  const ctxRes = await resolveAccessibleAssessment(assessmentId, user, true)
  if (!ctxRes.ok) return ctxRes
  const ctx = ctxRes.data

  const db = getDb()

  // Jika ada tautan ke butir_soal Bank Soal, verifikasi kepemilikan pada penugasan yang sama
  const linkedQuestionIds = Array.from(
    new Set(
      payload.items
        .map((i) => i.questionItemId)
        .filter((id): id is string => Boolean(id)),
    ),
  )

  if (linkedQuestionIds.length > 0) {
    const validQuestions = await db
      .select({ id: questionItems.id })
      .from(questionItems)
      .where(
        and(
          inArray(questionItems.id, linkedQuestionIds),
          eq(questionItems.subjectAssignmentId, ctx.subjectAssignmentId),
        ),
      )
    if (validQuestions.length !== linkedQuestionIds.length) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN',
        message: 'Terdapat butir soal yang bukan milik penugasan kelas dan mata pelajaran ini.',
      }
    }
  }

  const existingItems = await db
    .select({
      id: assessmentAnalysisItems.id,
      questionNumber: assessmentAnalysisItems.questionNumber,
    })
    .from(assessmentAnalysisItems)
    .where(eq(assessmentAnalysisItems.assessmentId, assessmentId))

  const existingById = new Map(existingItems.map((e) => [e.id, e]))
  const keptIds = new Set<string>()

  // Periksa agar skor maksimal baru tidak lebih kecil dari skor siswa yang sudah tercatat
  const existingItemIds = existingItems.map((e) => e.id)
  if (existingItemIds.length > 0) {
    const maxRecordedRows = await db
      .select({
        analysisItemId: studentItemScores.analysisItemId,
        maxRecorded: sql<string>`max(${studentItemScores.score})`,
      })
      .from(studentItemScores)
      .where(inArray(studentItemScores.analysisItemId, existingItemIds))
      .groupBy(studentItemScores.analysisItemId)

    const maxRecordedMap = new Map(
      maxRecordedRows.map((r) => [r.analysisItemId, Number(r.maxRecorded)]),
    )

    for (const item of payload.items) {
      if (item.id && existingById.has(item.id)) {
        const highestRecorded = maxRecordedMap.get(item.id)
        if (highestRecorded !== undefined && item.maxScore < highestRecorded) {
          return {
            ok: false,
            status: 400,
            code: 'INVALID_MAX_SCORE',
            message: `Skor maksimal Soal No. ${item.questionNumber} (${item.maxScore}) tidak boleh lebih kecil dari skor siswa yang sudah tersimpan (${highestRecorded}).`,
          }
        }
      }
    }
  }

  const now = new Date()

  await db.transaction(async (tx) => {
    for (const item of payload.items) {
      if (item.id && existingById.has(item.id)) {
        keptIds.add(item.id)
      }
    }

    // Hapus butir yang dikeluarkan dari daftar (skor siswa pada butir tersebut ikut cascade)
    const idsToDelete = existingItems
      .filter((e) => !keptIds.has(e.id))
      .map((e) => e.id)
    if (idsToDelete.length > 0) {
      await tx
        .delete(assessmentAnalysisItems)
        .where(inArray(assessmentAnalysisItems.id, idsToDelete))
    }

    // Geser sementara nomor soal butir yang dipertahankan agar tidak bentrok unique (asesmen_id, nomor_soal) saat tukar nomor
    if (keptIds.size > 0) {
      let tempOffset = 10000
      for (const id of keptIds) {
        tempOffset += 1
        await tx
          .update(assessmentAnalysisItems)
          .set({ questionNumber: tempOffset, updatedAt: now })
          .where(eq(assessmentAnalysisItems.id, id))
      }
    }

    for (const item of payload.items) {
      const normalizedLabel = item.label.trim() || `Soal No. ${item.questionNumber}`
      if (item.id && keptIds.has(item.id)) {
        await tx
          .update(assessmentAnalysisItems)
          .set({
            questionNumber: item.questionNumber,
            label: normalizedLabel,
            maxScore: item.maxScore.toFixed(2),
            questionItemId: item.questionItemId ?? null,
            updatedAt: now,
          })
          .where(eq(assessmentAnalysisItems.id, item.id))
      } else {
        await tx.insert(assessmentAnalysisItems).values({
          assessmentId,
          questionItemId: item.questionItemId ?? null,
          questionNumber: item.questionNumber,
          label: normalizedLabel,
          maxScore: item.maxScore.toFixed(2),
          createdAt: now,
          updatedAt: now,
        })
      }
    }
  })

  return getAssessmentItemAnalysis(assessmentId, user)
}

// ============================================================================
// 4. IMPOR DAFTAR BUTIR SOAL DARI KISI-KISI BANK SOAL (Khusus Guru Pengampu)
// ============================================================================
export async function importBlueprintToAnalysis(
  assessmentId: string,
  payload: ImportBlueprintAnalysisPayload,
  user: AuthUser,
): Promise<ItemAnalysisServiceResult<AssessmentItemAnalysisResponse>> {
  const ctxRes = await resolveAccessibleAssessment(assessmentId, user, true)
  if (!ctxRes.ok) return ctxRes
  const ctx = ctxRes.data

  const db = getDb()
  const bpRows = await db
    .select({
      id: questionBlueprints.id,
      subjectAssignmentId: questionBlueprints.subjectAssignmentId,
    })
    .from(questionBlueprints)
    .where(eq(questionBlueprints.id, payload.blueprintId))
    .limit(1)

  const blueprint = bpRows[0]
  if (!blueprint) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Dokumen Kisi-Kisi tidak ditemukan.',
    }
  }

  if (blueprint.subjectAssignmentId !== ctx.subjectAssignmentId) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Kisi-Kisi harus berasal dari kelas dan mata pelajaran yang sama dengan asesmen ini.',
    }
  }

  const bpItems = await db
    .select({
      questionItemId: questionBlueprintItems.questionItemId,
      questionNumber: questionBlueprintItems.questionNumber,
      indicator: questionBlueprintItems.indicator,
      scoreWeight: questionBlueprintItems.scoreWeight,
      learningObjectiveCode: questionItems.learningObjectiveCode,
      learningObjective: questionItems.learningObjective,
    })
    .from(questionBlueprintItems)
    .innerJoin(questionItems, eq(questionBlueprintItems.questionItemId, questionItems.id))
    .where(eq(questionBlueprintItems.blueprintId, blueprint.id))
    .orderBy(asc(questionBlueprintItems.questionNumber))

  if (bpItems.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'EMPTY_BLUEPRINT',
      message: 'Kisi-Kisi yang dipilih belum memiliki butir soal.',
    }
  }

  const now = new Date()

  // Ganti daftar butir analisis asesmen ini dengan butir dari Kisi-Kisi terpilih secara atomik
  await db.transaction(async (tx) => {
    await tx
      .delete(assessmentAnalysisItems)
      .where(eq(assessmentAnalysisItems.assessmentId, assessmentId))

    await tx.insert(assessmentAnalysisItems).values(
      bpItems.map((item, idx) => {
        const rawLabel =
          item.indicator?.trim() ||
          `${item.learningObjectiveCode ? `[${item.learningObjectiveCode}] ` : ''}${item.learningObjective}`
        const truncatedLabel =
          rawLabel.length > 250 ? `${rawLabel.slice(0, 247)}...` : rawLabel

        return {
          assessmentId,
          questionItemId: item.questionItemId,
          questionNumber: item.questionNumber || idx + 1,
          label: truncatedLabel || `Soal No. ${idx + 1}`,
          maxScore: Math.max(1, item.scoreWeight).toFixed(2),
          createdAt: now,
          updatedAt: now,
        }
      }),
    )
  })

  return getAssessmentItemAnalysis(assessmentId, user)
}

// ============================================================================
// 5. SIMPAN MATRIKS SKOR PER BUTIR SISWA (Khusus Guru Pengampu)
// ============================================================================
export async function saveStudentItemScores(
  assessmentId: string,
  payload: SaveItemScoresPayload,
  user: AuthUser,
): Promise<ItemAnalysisServiceResult<AssessmentItemAnalysisResponse>> {
  const ctxRes = await resolveAccessibleAssessment(assessmentId, user, true)
  if (!ctxRes.ok) return ctxRes
  const ctx = ctxRes.data

  const db = getDb()
  const [validItems, enrolledRows] = await Promise.all([
    db
      .select({
        id: assessmentAnalysisItems.id,
        questionNumber: assessmentAnalysisItems.questionNumber,
        maxScore: assessmentAnalysisItems.maxScore,
      })
      .from(assessmentAnalysisItems)
      .where(eq(assessmentAnalysisItems.assessmentId, assessmentId)),
    db
      .select({ studentId: classMembers.studentId })
      .from(classMembers)
      .where(
        and(
          eq(classMembers.classId, ctx.classId),
          eq(classMembers.academicYearId, ctx.academicYearId),
        ),
      ),
  ])

  if (validItems.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ANALYSIS_ITEMS',
      message: 'Atur daftar butir soal terlebih dahulu sebelum memasukkan skor per butir siswa.',
    }
  }

  const itemMap = new Map(
    validItems.map((i) => [i.id, { questionNumber: i.questionNumber, maxScore: Number(i.maxScore) }]),
  )
  const validStudentIds = new Set(enrolledRows.map((r) => r.studentId))

  // Validasi setiap sel skor terhadap daftar butir asesmen, anggota kelas, dan batas skor maksimal butir
  for (const entry of payload.scores) {
    const itemMeta = itemMap.get(entry.analysisItemId)
    if (!itemMeta) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_ANALYSIS_ITEM',
        message: 'Terdapat butir soal yang tidak terdaftar pada asesmen ini.',
      }
    }
    if (!validStudentIds.has(entry.studentId)) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_STUDENT',
        message: 'Terdapat siswa yang tidak terdaftar pada kelas asesmen ini.',
      }
    }
    if (entry.score !== null && (entry.score < 0 || entry.score > itemMeta.maxScore)) {
      return {
        ok: false,
        status: 400,
        code: 'SCORE_OUT_OF_RANGE',
        message: `Skor Soal No. ${itemMeta.questionNumber} harus berada di antara 0 sampai ${itemMeta.maxScore}.`,
      }
    }
  }

  const now = new Date()

  await db.transaction(async (tx) => {
    for (const entry of payload.scores) {
      if (entry.score === null) {
        await tx
          .delete(studentItemScores)
          .where(
            and(
              eq(studentItemScores.analysisItemId, entry.analysisItemId),
              eq(studentItemScores.studentId, entry.studentId),
            ),
          )
      } else {
        await tx
          .insert(studentItemScores)
          .values({
            analysisItemId: entry.analysisItemId,
            studentId: entry.studentId,
            score: entry.score.toFixed(2),
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [studentItemScores.analysisItemId, studentItemScores.studentId],
            set: {
              score: entry.score.toFixed(2),
              updatedAt: now,
            },
          })
      }
    }
  })

  return getAssessmentItemAnalysis(assessmentId, user)
}

// ============================================================================
// 6. HAPUS / RESET DATA ANALISIS BUTIR ASESMEN (Khusus Guru Pengampu)
// ============================================================================
export async function resetAssessmentAnalysis(
  assessmentId: string,
  user: AuthUser,
): Promise<ItemAnalysisServiceResult<{ assessmentId: string; message: string }>> {
  const ctxRes = await resolveAccessibleAssessment(assessmentId, user, true)
  if (!ctxRes.ok) return ctxRes

  const db = getDb()
  await db
    .delete(assessmentAnalysisItems)
    .where(eq(assessmentAnalysisItems.assessmentId, assessmentId))

  return {
    ok: true,
    data: {
      assessmentId,
      message: 'Data analisis butir soal pada asesmen ini berhasil dikosongkan.',
    },
  }
}

// ============================================================================
// 7. DETAIL ANALISIS BUTIR SOAL, REMEDIAL & PENGAYAAN DARI TUGAS ONLINE (Tahap 4 — Tahap D)
// ============================================================================
function buildQuestionLabel(questionText: string, orderNumber: number): string {
  const normalized = questionText.replace(/\s+/g, ' ').trim()
  if (!normalized) return `Soal No. ${orderNumber}`
  return normalized.length > 110 ? `${normalized.slice(0, 107)}...` : normalized
}

export async function getOnlineAssignmentItemAnalysis(
  onlineAssignmentId: string,
  user: AuthUser,
): Promise<ItemAnalysisServiceResult<OnlineAssignmentItemAnalysisResponse>> {
  const roleCheck = ensureViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const taskRows = await db
    .select({
      id: onlineAssignments.id,
      title: onlineAssignments.title,
      status: onlineAssignments.status,
      publishedAt: onlineAssignments.publishedAt,
      dueAt: onlineAssignments.dueAt,
      subjectAssignmentId: subjectAssignments.id,
      academicYearId: subjectAssignments.academicYearId,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      linkedAssessmentId: onlineAssignments.assessmentId,
      linkedAssessmentTitle: assessments.title,
      linkedAssessmentPassingThreshold: assessments.passingThreshold,
    })
    .from(onlineAssignments)
    .innerJoin(subjectAssignments, eq(onlineAssignments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(assessments, eq(onlineAssignments.assessmentId, assessments.id))
    .where(eq(onlineAssignments.id, onlineAssignmentId))
    .limit(1)

  const task = taskRows[0]
  if (!task) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Tugas online tidak ditemukan.',
    }
  }

  // Isolasi kepemilikan: Guru hanya boleh mengakses tugas online dari penugasan miliknya
  if (user.role === USER_ROLES.TEACHER && task.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menganalisis tugas online dari kelas dan mata pelajaran yang Anda ampu.',
    }
  }

  if (task.status !== ONLINE_ASSIGNMENT_STATUS.PUBLISHED) {
    return {
      ok: false,
      status: 400,
      code: 'ASSIGNMENT_NOT_PUBLISHED',
      message: 'Hanya tugas online yang sudah diterbitkan yang dapat dianalisis.',
    }
  }

  const [settingsStatus, questionRows, enrolledStudents, submittedAttempts, linkedScoreRows] =
    await Promise.all([
      getGradingSettingsSnapshot(),
      db
        .select({
          id: onlineAssignmentQuestions.id,
          questionItemId: onlineAssignmentQuestions.questionItemId,
          orderNumber: onlineAssignmentQuestions.orderNumber,
          questionType: onlineAssignmentQuestions.questionType,
          questionText: onlineAssignmentQuestions.questionText,
          maxScore: onlineAssignmentQuestions.maxScore,
          learningObjective: questionItems.learningObjective,
        })
        .from(onlineAssignmentQuestions)
        .leftJoin(questionItems, eq(onlineAssignmentQuestions.questionItemId, questionItems.id))
        .where(eq(onlineAssignmentQuestions.assignmentId, onlineAssignmentId))
        .orderBy(asc(onlineAssignmentQuestions.orderNumber)),
      db
        .select({
          studentId: students.id,
        })
        .from(classMembers)
        .innerJoin(students, eq(classMembers.studentId, students.id))
        .where(
          and(
            eq(classMembers.classId, task.classId),
            eq(classMembers.academicYearId, task.academicYearId),
            eq(students.isActive, true),
          ),
        ),
      // Sertakan seluruh pengerjaan yang sudah dikumpulkan maupun yang sudah dinilai penuh
      db
        .select({
          attemptId: studentAssignmentAttempts.id,
          studentId: studentAssignmentAttempts.studentId,
          nisn: students.nisn,
          studentName: students.name,
          status: studentAssignmentAttempts.status,
          totalScore: studentAssignmentAttempts.totalScore,
        })
        .from(studentAssignmentAttempts)
        .innerJoin(students, eq(studentAssignmentAttempts.studentId, students.id))
        .where(
          and(
            eq(studentAssignmentAttempts.assignmentId, onlineAssignmentId),
            inArray(studentAssignmentAttempts.status, [
              STUDENT_ATTEMPT_STATUS.SUBMITTED,
              STUDENT_ATTEMPT_STATUS.GRADED,
            ]),
          ),
        )
        .orderBy(asc(students.name)),
      task.linkedAssessmentId
        ? db
            .select({
              studentId: studentScores.studentId,
              initialScore: studentScores.initialScore,
              remedialScore: studentScores.remedialScore,
              finalScore: studentScores.finalScore,
            })
            .from(studentScores)
            .where(eq(studentScores.assessmentId, task.linkedAssessmentId))
        : Promise.resolve([]),
    ])

  const attemptIds = submittedAttempts.map((a) => a.attemptId)
  const answerRows =
    attemptIds.length > 0
      ? await db
          .select({
            attemptId: studentAssignmentAnswers.attemptId,
            questionId: studentAssignmentAnswers.questionId,
            score: studentAssignmentAnswers.score,
          })
          .from(studentAssignmentAnswers)
          .where(inArray(studentAssignmentAnswers.attemptId, attemptIds))
      : []

  const items: AnalysisItemDefinitionDto[] = questionRows.map((row) => ({
    id: row.id,
    questionItemId: row.questionItemId,
    questionNumber: row.orderNumber,
    label: buildQuestionLabel(row.questionText, row.orderNumber),
    maxScore: Number(row.maxScore),
    learningObjective: row.learningObjective ?? null,
    questionType: row.questionType,
  }))

  // Petakan skor jawaban per pengerjaan & soal untuk seluruh pengerjaan terkumpul/dinilai
  const attemptToStudentId = new Map(submittedAttempts.map((a) => [a.attemptId, a.studentId]))
  const recordedScoreKey = new Set<string>()
  const numericScores: Array<{ analysisItemId: string; studentId: string; score: number }> = []

  for (const ans of answerRows) {
    const studentId = attemptToStudentId.get(ans.attemptId)
    if (!studentId) continue
    const parsedScore = parseNumericOrNull(ans.score)
    if (parsedScore === null) continue
    numericScores.push({
      analysisItemId: ans.questionId,
      studentId,
      score: parsedScore,
    })
    recordedScoreKey.add(`${studentId}:${ans.questionId}`)
  }

  // Untuk soal pilihan ganda yang terlewat tidak dijawab siswa saat mengumpulkan, catat skor 0
  // agar rata-rata kesukaran (P) & daya pembeda (D) akurat terhadap seluruh pengumpul.
  // Soal uraian yang belum dinilai guru sengaja tidak diisi 0 agar tidak merusak Indeks P & D.
  const multipleChoiceQuestionIds = questionRows
    .filter((q) => q.questionType === QUESTION_TYPES.MULTIPLE_CHOICE)
    .map((q) => q.id)

  if (multipleChoiceQuestionIds.length > 0 && submittedAttempts.length > 0) {
    for (const attempt of submittedAttempts) {
      for (const questionId of multipleChoiceQuestionIds) {
        const key = `${attempt.studentId}:${questionId}`
        if (!recordedScoreKey.has(key)) {
          numericScores.push({
            analysisItemId: questionId,
            studentId: attempt.studentId,
            score: 0,
          })
          recordedScoreKey.add(key)
        }
      }
    }
  }

  // Hitung Indeks Tingkat Kesukaran (P) & Daya Pembeda (D) memakai kalkulator Standar Arikunto yang sama
  const computed = computeItemAnalysis(items, numericScores)

  // Daftar Remedial & Pengayaan menggunakan ambang yang sudah disetujui pada Bagian 2
  const linkedPassingThreshold = parseNumericOrNull(task.linkedAssessmentPassingThreshold)
  const effectivePassingGrade = linkedPassingThreshold ?? settingsStatus.passingGrade
  const enrichmentThreshold = settingsStatus.enrichmentThreshold

  const linkedScoreByStudent = new Map(linkedScoreRows.map((row) => [row.studentId, row]))

  const remedialStudents: RemedialStudentRowDto[] = []
  let remedialCount = 0
  let completedRemedialCount = 0

  const enrichmentStudents: EnrichmentStudentRowDto[] = []

  for (const attempt of submittedAttempts) {
    const attemptTotal = parseNumericOrNull(attempt.totalScore)
    if (attemptTotal === null) continue

    const linkedScore = linkedScoreByStudent.get(attempt.studentId)
    const initialScore = linkedScore ? Number(linkedScore.initialScore) : attemptTotal
    const remedialScore = linkedScore ? parseNumericOrNull(linkedScore.remedialScore) : null
    const finalScore = linkedScore ? Number(linkedScore.finalScore) : attemptTotal

    if (
      effectivePassingGrade !== null &&
      (finalScore < effectivePassingGrade || initialScore < effectivePassingGrade)
    ) {
      let status: RemedialStudentRowDto['status']
      if (finalScore < effectivePassingGrade) {
        status = remedialScore === null ? 'perlu_remedial' : 'masih_belum_tuntas'
        remedialCount += 1
      } else {
        status = 'tuntas_setelah_remedial'
        completedRemedialCount += 1
      }

      remedialStudents.push({
        studentId: attempt.studentId,
        nisn: attempt.nisn,
        studentName: attempt.studentName,
        initialScore: roundToTwo(initialScore),
        remedialScore: remedialScore !== null ? roundToTwo(remedialScore) : null,
        finalScore: roundToTwo(finalScore),
        effectivePassingGrade: roundToTwo(effectivePassingGrade),
        gapToPassing: roundToTwo(Math.max(0, effectivePassingGrade - finalScore)),
        status,
      })
    }

    if (enrichmentThreshold !== null && finalScore >= enrichmentThreshold) {
      enrichmentStudents.push({
        studentId: attempt.studentId,
        nisn: attempt.nisn,
        studentName: attempt.studentName,
        initialScore: roundToTwo(initialScore),
        finalScore: roundToTwo(finalScore),
        enrichmentThreshold: roundToTwo(enrichmentThreshold),
        marginAboveThreshold: roundToTwo(finalScore - enrichmentThreshold),
      })
    }
  }

  remedialStudents.sort((a, b) => {
    const rank = (st: RemedialStudentRowDto['status']) =>
      st === 'perlu_remedial' ? 0 : st === 'masih_belum_tuntas' ? 1 : 2
    if (rank(a.status) !== rank(b.status)) return rank(a.status) - rank(b.status)
    return a.finalScore - b.finalScore
  })

  enrichmentStudents.sort((a, b) => b.finalScore - a.finalScore)

  const gradedCount = submittedAttempts.filter(
    (a) => a.status === STUDENT_ATTEMPT_STATUS.GRADED,
  ).length
  const pendingEssayCount = submittedAttempts.length - gradedCount

  return {
    ok: true,
    data: {
      onlineAssignment: {
        id: task.id,
        title: task.title,
        publishedAt: task.publishedAt ? task.publishedAt.toISOString() : null,
        dueAt: task.dueAt ? task.dueAt.toISOString() : null,
        subjectAssignmentId: task.subjectAssignmentId,
        classId: task.classId,
        className: task.className,
        subjectName: task.subjectName,
        subjectCode: task.subjectCode,
        teacherId: task.teacherId,
        teacherName: task.teacherName,
        linkedAssessmentId: task.linkedAssessmentId ?? null,
        linkedAssessmentTitle: task.linkedAssessmentTitle ?? null,
        questionCount: items.length,
        submittedStudentCount: submittedAttempts.length,
        gradedStudentCount: gradedCount,
      },
      canManage: user.role === USER_ROLES.TEACHER,
      effectivePassingGrade,
      enrichmentThreshold,
      gradingConfigured: settingsStatus.gradingConfigured,
      items,
      analyzedItems: computed.analyzedItems,
      remedialStudents,
      enrichmentStudents,
      summary: {
        totalItems: items.length,
        totalStudentsInClass: enrolledStudents.length,
        analyzedStudentCount: computed.analyzedStudentCount,
        upperGroupSize: computed.upperGroupSize,
        lowerGroupSize: computed.lowerGroupSize,
        difficultyCounts: computed.difficultyCounts,
        discriminationCounts: computed.discriminationCounts,
        remedialCount,
        completedRemedialCount,
        enrichmentCount: enrichmentStudents.length,
        submittedCount: submittedAttempts.length,
        gradedCount,
        pendingEssayCount,
      },
    },
  }
}
