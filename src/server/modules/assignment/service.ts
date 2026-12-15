import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  assessmentCategories,
  assessments,
  classes,
  onlineAssignmentQuestions,
  onlineAssignments,
  questionItems,
  studentAssignmentAnswers,
  studentAssignmentAttempts,
  subjectAssignments,
  subjects,
  users,
} from '@/server/db/schema'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import {
  ONLINE_ASSIGNMENT_STATUS,
  STUDENT_ATTEMPT_STATUS,
} from '@/shared/constants/assignment'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  type MultipleChoiceOptionLabel,
} from '@/shared/constants/question-bank'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  OnlineAssignmentPayload,
  OnlineAssignmentQuestionInput,
  OnlineAssignmentSearchParams,
} from '@/shared/schemas/assignment'
import type {
  AssignmentBankQuestionListResponse,
  AssignmentBankQuestionOptionDto,
  OnlineAssignmentAssessmentOptionDto,
  OnlineAssignmentClassOptionDto,
  OnlineAssignmentDetailDto,
  OnlineAssignmentListItemDto,
  OnlineAssignmentListResponse,
  OnlineAssignmentOptionDto,
  OnlineAssignmentOptionsResponse,
  OnlineAssignmentQuestionDto,
  OnlineAssignmentQuestionOptionDto,
  OnlineAssignmentTeacherOptionDto,
} from '@/shared/types/assignment'
import type { AuthUser } from '@/shared/types/auth'
import { isUuid } from '@/shared/utils/uuid'

// Layanan bisnis Tugas Online (Tahap 4 — Tahap A: Guru membuat & menerbitkan tugas)
// Semua pembatasan hak akses, kepemilikan penugasan, dan penguncian soal diverifikasi di server.

export type AssignmentServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404 | 409; code: string; message: string }

function normalizeOptions(raw: unknown): OnlineAssignmentQuestionOptionDto[] | null {
  if (!Array.isArray(raw)) return null
  const validLabels = new Set<string>(MULTIPLE_CHOICE_OPTION_LABELS)
  const parsed: OnlineAssignmentQuestionOptionDto[] = []
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue
    const rec = entry as Record<string, unknown>
    const label = typeof rec.label === 'string' ? rec.label.trim().toUpperCase() : ''
    const text = typeof rec.text === 'string' ? rec.text.trim() : ''
    if (validLabels.has(label) && text.length > 0) {
      parsed.push({ label: label as MultipleChoiceOptionLabel, text })
    }
  }
  return parsed.length > 0 ? parsed : null
}

function normalizeQuestionForComparison(q: {
  questionType: string
  questionText: string
  options: OnlineAssignmentQuestionOptionDto[] | null
  answerKey: string
  scoringRubric: string | null
  maxScore: number
}) {
  return {
    questionType: q.questionType,
    questionText: q.questionText.trim(),
    options:
      q.questionType === 'pilihan_ganda' && q.options
        ? q.options.map((opt) => ({
            label: opt.label.trim().toUpperCase(),
            text: opt.text.trim(),
          }))
        : null,
    answerKey:
      q.questionType === 'pilihan_ganda' ? q.answerKey.trim().toUpperCase() : q.answerKey.trim(),
    scoringRubric: (q.scoringRubric ?? '').trim(),
    maxScore: Number(q.maxScore.toFixed(2)),
  }
}

function areQuestionListsIdentical(
  existingQuestions: OnlineAssignmentQuestionDto[],
  incomingQuestions: OnlineAssignmentQuestionInput[],
): boolean {
  if (existingQuestions.length !== incomingQuestions.length) return false

  for (let i = 0; i < existingQuestions.length; i += 1) {
    const a = normalizeQuestionForComparison(existingQuestions[i])
    const inc = incomingQuestions[i]
    const b = normalizeQuestionForComparison({
      questionType: inc.questionType,
      questionText: inc.questionText,
      options:
        inc.questionType === 'pilihan_ganda'
          ? (inc.options ?? []).map((opt) => ({
              label: opt.label,
              text: opt.text,
            }))
          : null,
      answerKey: inc.answerKey,
      scoringRubric: inc.scoringRubric || null,
      maxScore: inc.maxScore,
    })

    if (JSON.stringify(a) !== JSON.stringify(b)) {
      return false
    }
  }

  return true
}

function formatScoreDecimal(score: number): string {
  return Number(score).toFixed(2)
}

// Mengambil jumlah pengerjaan siswa yang sudah dimulai/dikumpulkan & status kunci soal
async function getAttemptStatsMap(
  assignmentIds: string[],
): Promise<Map<string, { startedCount: number; submittedCount: number; hasAnswers: boolean }>> {
  const result = new Map<
    string,
    { startedCount: number; submittedCount: number; hasAnswers: boolean }
  >()
  if (assignmentIds.length === 0) return result

  const db = getDb()
  const attemptRows = await db
    .select({
      assignmentId: studentAssignmentAttempts.assignmentId,
      startedCount: sql<number>`count(*) filter (where ${studentAssignmentAttempts.status} <> ${STUDENT_ATTEMPT_STATUS.NOT_STARTED})::int`,
      submittedCount: sql<number>`count(*) filter (where ${studentAssignmentAttempts.status} in (${STUDENT_ATTEMPT_STATUS.SUBMITTED}, ${STUDENT_ATTEMPT_STATUS.GRADED}))::int`,
    })
    .from(studentAssignmentAttempts)
    .where(inArray(studentAssignmentAttempts.assignmentId, assignmentIds))
    .groupBy(studentAssignmentAttempts.assignmentId)

  for (const row of attemptRows) {
    result.set(row.assignmentId, {
      startedCount: Number(row.startedCount ?? 0),
      submittedCount: Number(row.submittedCount ?? 0),
      hasAnswers: false,
    })
  }

  const answerRows = await db
    .select({
      assignmentId: studentAssignmentAttempts.assignmentId,
      answerCount: sql<number>`count(*)::int`,
    })
    .from(studentAssignmentAnswers)
    .innerJoin(
      studentAssignmentAttempts,
      eq(studentAssignmentAnswers.attemptId, studentAssignmentAttempts.id),
    )
    .where(inArray(studentAssignmentAttempts.assignmentId, assignmentIds))
    .groupBy(studentAssignmentAttempts.assignmentId)

  for (const row of answerRows) {
    const existing = result.get(row.assignmentId) ?? {
      startedCount: 0,
      submittedCount: 0,
      hasAnswers: false,
    }
    existing.hasAnswers = Number(row.answerCount ?? 0) > 0
    result.set(row.assignmentId, existing)
  }

  return result
}

// GET /api/tugas/opsi — Penugasan mengajar, kelas, guru, dan asesmen opsional pada tahun ajaran aktif
export async function getOnlineAssignmentOptions(
  user: AuthUser,
): Promise<AssignmentServiceResult<OnlineAssignmentOptionsResponse>> {
  await ensureDatabaseBootstrapped()

  if (
    user.role !== USER_ROLES.TEACHER &&
    user.role !== USER_ROLES.HEADMASTER &&
    user.role !== USER_ROLES.ADMIN
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki akses ke fitur Tugas Online.',
    }
  }

  const activeYear = await getActiveAcademicYear()
  if (!activeYear) {
    return {
      ok: true,
      data: {
        activeAcademicYear: null,
        canManage: user.role === USER_ROLES.TEACHER,
        assignments: [],
        classes: [],
        teachers: [],
        assessments: [],
      },
    }
  }

  const db = getDb()
  const conditions = [eq(classes.academicYearId, activeYear.id)]
  // Guru melihat penugasan miliknya sendiri DAN kelas perwaliannya (untuk pemantauan baca-saja)
  if (user.role === USER_ROLES.TEACHER) {
    conditions.push(
      or(eq(subjectAssignments.teacherId, user.id), eq(classes.homeroomTeacherId, user.id))!,
    )
  }

  const rows = await db
    .select({
      id: subjectAssignments.id,
      classId: classes.id,
      className: classes.name,
      gradeLevel: classes.gradeLevel,
      subjectId: subjects.id,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherId: users.id,
      teacherName: users.name,
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(and(...conditions))
    .orderBy(asc(classes.name), asc(subjects.name))

  // Untuk formulir buat/ubah tugas, guru hanya boleh memilih penugasan yang ia ampu sendiri
  const manageableRows =
    user.role === USER_ROLES.TEACHER ? rows.filter((row) => row.teacherId === user.id) : rows

  const assignmentOptions: OnlineAssignmentOptionDto[] = manageableRows.map((row) => ({
    ...row,
    label: `${row.className} — ${row.subjectName}`,
  }))

  const classMap = new Map<string, OnlineAssignmentClassOptionDto>()
  const teacherMap = new Map<string, OnlineAssignmentTeacherOptionDto>()

  for (const row of rows) {
    if (!classMap.has(row.classId)) {
      classMap.set(row.classId, {
        id: row.classId,
        name: row.className,
        gradeLevel: row.gradeLevel,
      })
    }
    if (!teacherMap.has(row.teacherId)) {
      teacherMap.set(row.teacherId, {
        id: row.teacherId,
        name: row.teacherName,
      })
    }
  }

  // Ambil daftar asesmen yang dapat ditautkan secara opsional ke tugas (hanya pada penugasan yang boleh diakses)
  const assignmentIds = assignmentOptions.map((item) => item.id)
  let assessmentOptions: OnlineAssignmentAssessmentOptionDto[] = []

  if (assignmentIds.length > 0 && user.role === USER_ROLES.TEACHER) {
    const assessmentRows = await db
      .select({
        id: assessments.id,
        subjectAssignmentId: assessmentCategories.subjectAssignmentId,
        title: assessments.title,
        categoryName: assessmentCategories.name,
        date: assessments.date,
      })
      .from(assessments)
      .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
      .where(inArray(assessmentCategories.subjectAssignmentId, assignmentIds))
      .orderBy(desc(assessments.date), asc(assessments.title))

    assessmentOptions = assessmentRows.map((row) => ({
      id: row.id,
      subjectAssignmentId: row.subjectAssignmentId,
      title: row.title,
      categoryName: row.categoryName,
      date: row.date,
    }))
  }

  return {
    ok: true,
    data: {
      activeAcademicYear: {
        id: activeYear.id,
        name: activeYear.name,
        semester: activeYear.semester,
      },
      canManage: user.role === USER_ROLES.TEACHER,
      assignments: assignmentOptions,
      classes: Array.from(classMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'id')),
      teachers: Array.from(teacherMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'id')),
      assessments: assessmentOptions,
    },
  }
}

// GET /api/tugas/butir-soal — Ambil daftar butir soal dari Bank Soal milik guru untuk penugasan tertentu
export async function listBankQuestionsForAssignment(
  subjectAssignmentId: string,
  search: string,
  user: AuthUser,
): Promise<AssignmentServiceResult<AssignmentBankQuestionListResponse>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru yang dapat mengambil butir soal dari Bank Soal untuk tugas.',
    }
  }

  if (!isUuid(subjectAssignmentId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'Penugasan mengajar tidak valid.',
    }
  }

  const activeYear = await getActiveAcademicYear()
  if (!activeYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif.',
    }
  }

  const db = getDb()
  const [assignment] = await db
    .select({
      id: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      academicYearId: classes.academicYearId,
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .where(eq(subjectAssignments.id, subjectAssignmentId))
    .limit(1)

  if (!assignment || assignment.academicYearId !== activeYear.id) {
    return {
      ok: false,
      status: 404,
      code: 'ASSIGNMENT_NOT_FOUND',
      message: 'Penugasan mengajar tidak ditemukan pada tahun ajaran aktif.',
    }
  }

  if (assignment.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak mengakses Bank Soal milik guru lain.',
    }
  }

  const conditions = [eq(questionItems.subjectAssignmentId, subjectAssignmentId)]
  const trimmedSearch = search.trim()
  if (trimmedSearch.length > 0) {
    const pattern = `%${trimmedSearch}%`
    conditions.push(
      or(
        ilike(questionItems.questionText, pattern),
        ilike(questionItems.learningObjective, pattern),
        ilike(questionItems.learningObjectiveCode, pattern),
      )!,
    )
  }

  const rows = await db
    .select({
      id: questionItems.id,
      subjectAssignmentId: questionItems.subjectAssignmentId,
      learningObjectiveCode: questionItems.learningObjectiveCode,
      learningObjective: questionItems.learningObjective,
      questionType: questionItems.questionType,
      difficulty: questionItems.difficulty,
      questionText: questionItems.questionText,
      options: questionItems.options,
      answerKey: questionItems.answerKey,
      scoringRubric: questionItems.scoringRubric,
    })
    .from(questionItems)
    .where(and(...conditions))
    .orderBy(desc(questionItems.updatedAt))
    .limit(100)

  const items: AssignmentBankQuestionOptionDto[] = rows.map((row) => ({
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    learningObjectiveCode: row.learningObjectiveCode,
    learningObjective: row.learningObjective,
    questionType: row.questionType,
    difficulty: row.difficulty,
    questionText: row.questionText,
    options: normalizeOptions(row.options),
    answerKey: row.answerKey,
    scoringRubric: row.scoringRubric,
  }))

  return { ok: true, data: { items } }
}

// GET /api/tugas — Daftar tugas online dengan cari, filter status & kelas, dan paginasi
export async function listOnlineAssignments(
  params: OnlineAssignmentSearchParams,
  user: AuthUser,
): Promise<AssignmentServiceResult<OnlineAssignmentListResponse>> {
  await ensureDatabaseBootstrapped()

  if (
    user.role !== USER_ROLES.TEACHER &&
    user.role !== USER_ROLES.HEADMASTER &&
    user.role !== USER_ROLES.ADMIN
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki akses untuk melihat daftar tugas online.',
    }
  }

  const activeYear = await getActiveAcademicYear()
  if (!activeYear) {
    return {
      ok: true,
      data: {
        items: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
        totalPages: 1,
      },
    }
  }

  const db = getDb()
  const conditions = [eq(classes.academicYearId, activeYear.id)]

  // Isolasi ketat: Guru melihat tugas miliknya sendiri + tugas lintas mapel di kelas perwaliannya (baca-saja)
  if (user.role === USER_ROLES.TEACHER) {
    conditions.push(
      or(eq(subjectAssignments.teacherId, user.id), eq(classes.homeroomTeacherId, user.id))!,
    )
  } else if (params.teacherId !== 'all') {
    conditions.push(eq(subjectAssignments.teacherId, params.teacherId))
  }

  if (params.status !== 'all') {
    conditions.push(eq(onlineAssignments.status, params.status))
  }

  if (params.classId !== 'all' && isUuid(params.classId)) {
    conditions.push(eq(subjectAssignments.classId, params.classId))
  }

  if (params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)) {
    conditions.push(eq(onlineAssignments.subjectAssignmentId, params.subjectAssignmentId))
  }

  const searchText = params.search.trim()
  if (searchText.length > 0) {
    const pattern = `%${searchText}%`
    conditions.push(
      or(
        ilike(onlineAssignments.title, pattern),
        ilike(onlineAssignments.instructions, pattern),
        ilike(classes.name, pattern),
        ilike(subjects.name, pattern),
        ilike(users.name, pattern),
      )!,
    )
  }

  const whereClause = and(...conditions)

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(onlineAssignments)
    .innerJoin(subjectAssignments, eq(onlineAssignments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(whereClause)

  const totalCount = Number(total ?? 0)
  const totalPages = Math.max(1, Math.ceil(totalCount / params.pageSize))
  const safePage = Math.min(Math.max(1, params.page), totalPages)
  const offset = (safePage - 1) * params.pageSize

  const sortColumn = (() => {
    switch (params.sortBy) {
      case 'title':
        return onlineAssignments.title
      case 'dueAt':
        return onlineAssignments.dueAt
      case 'status':
        return onlineAssignments.status
      default:
        return onlineAssignments.updatedAt
    }
  })()

  const orderByExpr = params.sortDir === 'asc' ? asc(sortColumn) : desc(sortColumn)

  const rows = await db
    .select({
      id: onlineAssignments.id,
      subjectAssignmentId: onlineAssignments.subjectAssignmentId,
      classId: classes.id,
      className: classes.name,
      gradeLevel: classes.gradeLevel,
      subjectId: subjects.id,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherId: users.id,
      teacherName: users.name,
      assessmentId: onlineAssignments.assessmentId,
      assessmentTitle: assessments.title,
      title: onlineAssignments.title,
      instructions: onlineAssignments.instructions,
      status: onlineAssignments.status,
      openAt: onlineAssignments.openAt,
      dueAt: onlineAssignments.dueAt,
      publishedAt: onlineAssignments.publishedAt,
      resultPublishedAt: onlineAssignments.resultPublishedAt,
      createdAt: onlineAssignments.createdAt,
      updatedAt: onlineAssignments.updatedAt,
    })
    .from(onlineAssignments)
    .innerJoin(subjectAssignments, eq(onlineAssignments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(assessments, eq(onlineAssignments.assessmentId, assessments.id))
    .where(whereClause)
    .orderBy(orderByExpr, desc(onlineAssignments.updatedAt))
    .limit(params.pageSize)
    .offset(offset)

  const ids = rows.map((r) => r.id)
  const questionStatsMap = new Map<
    string,
    { total: number; multipleChoice: number; essay: number; totalMaxScore: number }
  >()

  if (ids.length > 0) {
    const qStats = await db
      .select({
        assignmentId: onlineAssignmentQuestions.assignmentId,
        total: sql<number>`count(*)::int`,
        multipleChoice: sql<number>`count(*) filter (where ${onlineAssignmentQuestions.questionType} = 'pilihan_ganda')::int`,
        essay: sql<number>`count(*) filter (where ${onlineAssignmentQuestions.questionType} = 'uraian')::int`,
        totalMaxScore: sql<string>`coalesce(sum(${onlineAssignmentQuestions.maxScore}), 0)`,
      })
      .from(onlineAssignmentQuestions)
      .where(inArray(onlineAssignmentQuestions.assignmentId, ids))
      .groupBy(onlineAssignmentQuestions.assignmentId)

    for (const stat of qStats) {
      questionStatsMap.set(stat.assignmentId, {
        total: Number(stat.total ?? 0),
        multipleChoice: Number(stat.multipleChoice ?? 0),
        essay: Number(stat.essay ?? 0),
        totalMaxScore: Number(stat.totalMaxScore ?? 0),
      })
    }
  }

  const attemptStatsMap = await getAttemptStatsMap(ids)

  const items: OnlineAssignmentListItemDto[] = rows.map((row) => {
    const qStat = questionStatsMap.get(row.id) ?? {
      total: 0,
      multipleChoice: 0,
      essay: 0,
      totalMaxScore: 0,
    }
    const aStat = attemptStatsMap.get(row.id) ?? {
      startedCount: 0,
      submittedCount: 0,
      hasAnswers: false,
    }

    return {
      id: row.id,
      subjectAssignmentId: row.subjectAssignmentId,
      classId: row.classId,
      className: row.className,
      gradeLevel: row.gradeLevel,
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      subjectCode: row.subjectCode,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      assessmentId: row.assessmentId,
      assessmentTitle: row.assessmentTitle ?? null,
      title: row.title,
      instructions: row.instructions,
      status: row.status,
      openAt: row.openAt ? row.openAt.toISOString() : null,
      dueAt: row.dueAt ? row.dueAt.toISOString() : null,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      resultPublishedAt: row.resultPublishedAt ? row.resultPublishedAt.toISOString() : null,
      questionCount: qStat.total,
      multipleChoiceCount: qStat.multipleChoice,
      essayCount: qStat.essay,
      totalMaxScore: Number(qStat.totalMaxScore.toFixed(2)),
      startedAttemptCount: aStat.startedCount,
      submittedAttemptCount: aStat.submittedCount,
      isQuestionsLocked: aStat.startedCount > 0 || aStat.hasAnswers,
      canManageItem: user.role === USER_ROLES.TEACHER && row.teacherId === user.id,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }
  })

  return {
    ok: true,
    data: {
      items,
      total: totalCount,
      page: safePage,
      pageSize: params.pageSize,
      totalPages,
    },
  }
}

// GET /api/tugas/:id — Rincian lengkap tugas online beserta daftar soal terurut
export async function getOnlineAssignmentDetail(
  id: string,
  user: AuthUser,
): Promise<AssignmentServiceResult<OnlineAssignmentDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (
    user.role !== USER_ROLES.TEACHER &&
    user.role !== USER_ROLES.HEADMASTER &&
    user.role !== USER_ROLES.ADMIN
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki akses untuk melihat detail tugas ini.',
    }
  }

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID tugas tidak valid.',
    }
  }

  const db = getDb()
  const [row] = await db
    .select({
      id: onlineAssignments.id,
      subjectAssignmentId: onlineAssignments.subjectAssignmentId,
      classId: classes.id,
      className: classes.name,
      gradeLevel: classes.gradeLevel,
      homeroomTeacherId: classes.homeroomTeacherId,
      subjectId: subjects.id,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherId: users.id,
      teacherName: users.name,
      assessmentId: onlineAssignments.assessmentId,
      assessmentTitle: assessments.title,
      title: onlineAssignments.title,
      instructions: onlineAssignments.instructions,
      status: onlineAssignments.status,
      openAt: onlineAssignments.openAt,
      dueAt: onlineAssignments.dueAt,
      publishedAt: onlineAssignments.publishedAt,
      resultPublishedAt: onlineAssignments.resultPublishedAt,
      createdAt: onlineAssignments.createdAt,
      updatedAt: onlineAssignments.updatedAt,
    })
    .from(onlineAssignments)
    .innerJoin(subjectAssignments, eq(onlineAssignments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(assessments, eq(onlineAssignments.assessmentId, assessments.id))
    .where(eq(onlineAssignments.id, id))
    .limit(1)

  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Tugas tidak ditemukan.',
    }
  }

  // Verifikasi kepemilikan ketat untuk Guru (pengampu atau Wali Kelas kelas terkait untuk baca-saja)
  if (
    user.role === USER_ROLES.TEACHER &&
    row.teacherId !== user.id &&
    row.homeroomTeacherId !== user.id
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki akses ke tugas milik guru lain.',
    }
  }

  const questionRows = await db
    .select({
      id: onlineAssignmentQuestions.id,
      questionItemId: onlineAssignmentQuestions.questionItemId,
      orderNumber: onlineAssignmentQuestions.orderNumber,
      questionType: onlineAssignmentQuestions.questionType,
      questionText: onlineAssignmentQuestions.questionText,
      options: onlineAssignmentQuestions.options,
      answerKey: onlineAssignmentQuestions.answerKey,
      scoringRubric: onlineAssignmentQuestions.scoringRubric,
      maxScore: onlineAssignmentQuestions.maxScore,
    })
    .from(onlineAssignmentQuestions)
    .where(eq(onlineAssignmentQuestions.assignmentId, row.id))
    .orderBy(asc(onlineAssignmentQuestions.orderNumber))

  const questions: OnlineAssignmentQuestionDto[] = questionRows.map((q) => ({
    id: q.id,
    questionItemId: q.questionItemId,
    orderNumber: q.orderNumber,
    questionType: q.questionType,
    questionText: q.questionText,
    options: normalizeOptions(q.options),
    answerKey: q.answerKey,
    scoringRubric: q.scoringRubric,
    maxScore: Number(q.maxScore),
  }))

  const attemptStatsMap = await getAttemptStatsMap([row.id])
  const aStat = attemptStatsMap.get(row.id) ?? {
    startedCount: 0,
    submittedCount: 0,
    hasAnswers: false,
  }

  const multipleChoiceCount = questions.filter((q) => q.questionType === 'pilihan_ganda').length
  const essayCount = questions.filter((q) => q.questionType === 'uraian').length
  const totalMaxScore = Number(
    questions.reduce((acc, q) => acc + q.maxScore, 0).toFixed(2),
  )

  return {
    ok: true,
    data: {
      id: row.id,
      subjectAssignmentId: row.subjectAssignmentId,
      classId: row.classId,
      className: row.className,
      gradeLevel: row.gradeLevel,
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      subjectCode: row.subjectCode,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      assessmentId: row.assessmentId,
      assessmentTitle: row.assessmentTitle ?? null,
      title: row.title,
      instructions: row.instructions,
      status: row.status,
      openAt: row.openAt ? row.openAt.toISOString() : null,
      dueAt: row.dueAt ? row.dueAt.toISOString() : null,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      resultPublishedAt: row.resultPublishedAt ? row.resultPublishedAt.toISOString() : null,
      questionCount: questions.length,
      multipleChoiceCount,
      essayCount,
      totalMaxScore,
      startedAttemptCount: aStat.startedCount,
      submittedAttemptCount: aStat.submittedCount,
      isQuestionsLocked: aStat.startedCount > 0 || aStat.hasAnswers,
      canManageItem: user.role === USER_ROLES.TEACHER && row.teacherId === user.id,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      questions,
    },
  }
}

// Validasi kepemilikan penugasan, asesmen opsional, dan referensi butir soal Bank Soal di server
async function validateAssignmentReferences(
  payload: OnlineAssignmentPayload,
  user: AuthUser,
): Promise<AssignmentServiceResult<{ academicYearId: string }>> {
  const activeYear = await getActiveAcademicYear()
  if (!activeYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Hubungi Admin sekolah.',
    }
  }

  const db = getDb()
  const [assignment] = await db
    .select({
      id: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      academicYearId: classes.academicYearId,
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .where(eq(subjectAssignments.id, payload.subjectAssignmentId))
    .limit(1)

  if (!assignment || assignment.academicYearId !== activeYear.id) {
    return {
      ok: false,
      status: 404,
      code: 'ASSIGNMENT_NOT_FOUND',
      message: 'Penugasan mengajar tidak ditemukan pada tahun ajaran aktif.',
    }
  }

  if (assignment.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat membuat atau mengubah tugas untuk kelas dan mapel yang Anda ampu.',
    }
  }

  // Jika ditautkan ke asesmen opsional, wajib milik penugasan mengajar yang sama
  if (payload.assessmentId) {
    const [assessment] = await db
      .select({
        id: assessments.id,
        subjectAssignmentId: assessmentCategories.subjectAssignmentId,
      })
      .from(assessments)
      .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
      .where(eq(assessments.id, payload.assessmentId))
      .limit(1)

    if (!assessment) {
      return {
        ok: false,
        status: 404,
        code: 'ASSESSMENT_NOT_FOUND',
        message: 'Asesmen tujuan tidak ditemukan.',
      }
    }

    if (assessment.subjectAssignmentId !== payload.subjectAssignmentId) {
      return {
        ok: false,
        status: 400,
        code: 'ASSESSMENT_MISMATCH',
        message: 'Asesmen yang dipilih harus berasal dari kelas dan mata pelajaran yang sama.',
      }
    }
  }

  // Jika ada soal yang merujuk ke Bank Soal, pastikan seluruh butir soal tersebut milik penugasan guru ini
  const referencedItemIds = Array.from(
    new Set(
      payload.questions
        .map((q) => q.questionItemId)
        .filter((id): id is string => Boolean(id)),
    ),
  )

  if (referencedItemIds.length > 0) {
    const bankRows = await db
      .select({
        id: questionItems.id,
        subjectAssignmentId: questionItems.subjectAssignmentId,
      })
      .from(questionItems)
      .where(inArray(questionItems.id, referencedItemIds))

    if (bankRows.length !== referencedItemIds.length) {
      return {
        ok: false,
        status: 400,
        code: 'QUESTION_ITEM_NOT_FOUND',
        message: 'Salah satu soal referensi dari Bank Soal tidak ditemukan.',
      }
    }

    const hasForeignItem = bankRows.some(
      (item) => item.subjectAssignmentId !== payload.subjectAssignmentId,
    )
    if (hasForeignItem) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN',
        message: 'Butir soal referensi harus berasal dari Bank Soal pada penugasan mengajar yang sama.',
      }
    }
  }

  return { ok: true, data: { academicYearId: activeYear.id } }
}

// POST /api/tugas — Buat tugas baru (Draft atau langsung Terbit) beserta daftar soalnya
export async function createOnlineAssignment(
  payload: OnlineAssignmentPayload,
  user: AuthUser,
): Promise<AssignmentServiceResult<OnlineAssignmentDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru yang dapat membuat tugas online.',
    }
  }

  const validation = await validateAssignmentReferences(payload, user)
  if (!validation.ok) return validation

  const db = getDb()
  const now = new Date()

  const createdId = await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(onlineAssignments)
      .values({
        subjectAssignmentId: payload.subjectAssignmentId,
        assessmentId: payload.assessmentId,
        title: payload.title.trim(),
        instructions: payload.instructions.trim() || null,
        status: payload.status,
        openAt: payload.openAt ? new Date(payload.openAt) : null,
        dueAt: payload.dueAt ? new Date(payload.dueAt) : null,
        publishedAt: payload.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED ? now : null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: onlineAssignments.id })

    if (payload.questions.length > 0) {
      await tx.insert(onlineAssignmentQuestions).values(
        payload.questions.map((q, index) => ({
          assignmentId: inserted.id,
          questionItemId: q.questionItemId ?? null,
          orderNumber: index + 1,
          questionType: q.questionType,
          questionText: q.questionText.trim(),
          options:
            q.questionType === 'pilihan_ganda' && q.options
              ? q.options.map((opt) => ({
                  label: opt.label,
                  text: opt.text.trim(),
                }))
              : null,
          answerKey:
            q.questionType === 'pilihan_ganda'
              ? q.answerKey.trim().toUpperCase()
              : q.answerKey.trim(),
          scoringRubric: q.scoringRubric.trim() || null,
          maxScore: formatScoreDecimal(q.maxScore),
          createdAt: now,
          updatedAt: now,
        })),
      )
    }

    return inserted.id
  })

  return getOnlineAssignmentDetail(createdId, user)
}

// PUT /api/tugas/:id — Ubah tugas dan soalnya (mengunci perubahan soal bila sudah dikerjakan siswa)
export async function updateOnlineAssignment(
  id: string,
  payload: OnlineAssignmentPayload,
  user: AuthUser,
): Promise<AssignmentServiceResult<OnlineAssignmentDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru yang dapat mengubah tugas online.',
    }
  }

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID tugas tidak valid.',
    }
  }

  const existingDetail = await getOnlineAssignmentDetail(id, user)
  if (!existingDetail.ok) return existingDetail
  const existing = existingDetail.data

  if (!existing.canManageItem) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengubah tugas yang Anda buat sendiri.',
    }
  }

  const validation = await validateAssignmentReferences(payload, user)
  if (!validation.ok) return validation

  // Aturan kunci wajib di server:
  // Jika sudah ada siswa yang mulai atau mengumpulkan tugas, soal, penugasan, dan status terbit tidak boleh diubah.
  if (existing.isQuestionsLocked) {
    if (payload.subjectAssignmentId !== existing.subjectAssignmentId) {
      return {
        ok: false,
        status: 409,
        code: 'QUESTIONS_LOCKED',
        message:
          'Kelas dan mata pelajaran tugas tidak dapat diganti karena sudah ada siswa yang mengerjakan tugas ini.',
      }
    }

    if (payload.status !== ONLINE_ASSIGNMENT_STATUS.PUBLISHED) {
      return {
        ok: false,
        status: 409,
        code: 'QUESTIONS_LOCKED',
        message:
          'Tugas tidak dapat dikembalikan ke Draft karena sudah ada siswa yang mengerjakan tugas ini.',
      }
    }

    if (!areQuestionListsIdentical(existing.questions, payload.questions)) {
      return {
        ok: false,
        status: 409,
        code: 'QUESTIONS_LOCKED',
        message:
          'Soal tugas terkunci dan tidak dapat diubah karena sudah ada siswa yang mengerjakan tugas ini.',
      }
    }
  }

  const db = getDb()
  const now = new Date()
  const nextPublishedAt =
    payload.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED
      ? existing.publishedAt
        ? new Date(existing.publishedAt)
        : now
      : null

  const txResult = await db.transaction(async (tx) => {
    // Cek ulang di dalam transaksi agar siswa yang baru mulai di jeda waktu singkat tidak kehilangan jawaban
    let lockedNow = existing.isQuestionsLocked
    if (!lockedNow) {
      const [concurrentAttempt] = await tx
        .select({ id: studentAssignmentAttempts.id })
        .from(studentAssignmentAttempts)
        .where(
          and(
            eq(studentAssignmentAttempts.assignmentId, id),
            ne(studentAssignmentAttempts.status, STUDENT_ATTEMPT_STATUS.NOT_STARTED),
          ),
        )
        .limit(1)
      if (concurrentAttempt) {
        lockedNow = true
      }
    }

    if (lockedNow) {
      if (
        payload.subjectAssignmentId !== existing.subjectAssignmentId ||
        payload.status !== ONLINE_ASSIGNMENT_STATUS.PUBLISHED ||
        !areQuestionListsIdentical(existing.questions, payload.questions)
      ) {
        return {
          ok: false as const,
          status: 409 as const,
          code: 'QUESTIONS_LOCKED',
          message:
            'Soal tugas terkunci dan tidak dapat diubah karena sudah ada siswa yang mengerjakan tugas ini.',
        }
      }
    }

    await tx
      .update(onlineAssignments)
      .set({
        subjectAssignmentId: payload.subjectAssignmentId,
        assessmentId: payload.assessmentId,
        title: payload.title.trim(),
        instructions: payload.instructions.trim() || null,
        status: payload.status,
        openAt: payload.openAt ? new Date(payload.openAt) : null,
        dueAt: payload.dueAt ? new Date(payload.dueAt) : null,
        publishedAt: nextPublishedAt,
        updatedAt: now,
      })
      .where(eq(onlineAssignments.id, id))

    // Hanya perbarui tabel soal_tugas bila soal tidak terkunci
    if (!lockedNow) {
      await tx
        .delete(onlineAssignmentQuestions)
        .where(eq(onlineAssignmentQuestions.assignmentId, id))

      if (payload.questions.length > 0) {
        await tx.insert(onlineAssignmentQuestions).values(
          payload.questions.map((q, index) => ({
            assignmentId: id,
            questionItemId: q.questionItemId ?? null,
            orderNumber: index + 1,
            questionType: q.questionType,
            questionText: q.questionText.trim(),
            options:
              q.questionType === 'pilihan_ganda' && q.options
                ? q.options.map((opt) => ({
                    label: opt.label,
                    text: opt.text.trim(),
                  }))
                : null,
            answerKey:
              q.questionType === 'pilihan_ganda'
                ? q.answerKey.trim().toUpperCase()
                : q.answerKey.trim(),
            scoringRubric: q.scoringRubric.trim() || null,
            maxScore: formatScoreDecimal(q.maxScore),
            createdAt: now,
            updatedAt: now,
          })),
        )
      }
    }

    return { ok: true as const }
  })

  if (!txResult.ok) return txResult

  return getOnlineAssignmentDetail(id, user)
}

// POST /api/tugas/:id/terbitkan — Terbitkan tugas dari Draft ke kelas
export async function publishOnlineAssignment(
  id: string,
  user: AuthUser,
): Promise<AssignmentServiceResult<OnlineAssignmentDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru yang dapat menerbitkan tugas online.',
    }
  }

  const existingDetail = await getOnlineAssignmentDetail(id, user)
  if (!existingDetail.ok) return existingDetail
  const existing = existingDetail.data

  if (!existing.canManageItem) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menerbitkan tugas yang Anda buat sendiri.',
    }
  }

  if (existing.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED) {
    return {
      ok: false,
      status: 409,
      code: 'ALREADY_PUBLISHED',
      message: 'Tugas ini sudah diterbitkan sebelumnya.',
    }
  }

  if (existing.questions.length < 1) {
    return {
      ok: false,
      status: 400,
      code: 'NO_QUESTIONS',
      message: 'Tambahkan minimal 1 soal terlebih dahulu sebelum menerbitkan tugas.',
    }
  }

  if (!existing.dueAt) {
    return {
      ok: false,
      status: 400,
      code: 'DUE_DATE_REQUIRED',
      message: 'Tentukan tenggat pengumpulan terlebih dahulu sebelum menerbitkan tugas.',
    }
  }

  if (existing.openAt && Date.parse(existing.dueAt) <= Date.parse(existing.openAt)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_SCHEDULE',
      message: 'Tenggat pengumpulan harus lebih akhir dari waktu buka tugas.',
    }
  }

  const db = getDb()
  const now = new Date()
  await db
    .update(onlineAssignments)
    .set({
      status: ONLINE_ASSIGNMENT_STATUS.PUBLISHED,
      publishedAt: now,
      updatedAt: now,
    })
    .where(eq(onlineAssignments.id, id))

  return getOnlineAssignmentDetail(id, user)
}

// POST /api/tugas/:id/tarik-draft — Kembalikan tugas Terbit menjadi Draft (hanya bila belum dikerjakan siswa)
export async function unpublishOnlineAssignment(
  id: string,
  user: AuthUser,
): Promise<AssignmentServiceResult<OnlineAssignmentDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru yang dapat menarik kembali tugas ke Draft.',
    }
  }

  const existingDetail = await getOnlineAssignmentDetail(id, user)
  if (!existingDetail.ok) return existingDetail
  const existing = existingDetail.data

  if (!existing.canManageItem) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menarik kembali tugas yang Anda buat sendiri.',
    }
  }

  if (existing.status === ONLINE_ASSIGNMENT_STATUS.DRAFT) {
    return {
      ok: false,
      status: 409,
      code: 'ALREADY_DRAFT',
      message: 'Tugas ini masih berstatus Draft.',
    }
  }

  if (existing.isQuestionsLocked) {
    return {
      ok: false,
      status: 409,
      code: 'TASK_HAS_ATTEMPTS',
      message:
        'Tugas tidak dapat ditarik ke Draft karena sudah ada siswa yang mulai mengerjakan.',
    }
  }

  const db = getDb()
  const now = new Date()
  await db
    .update(onlineAssignments)
    .set({
      status: ONLINE_ASSIGNMENT_STATUS.DRAFT,
      publishedAt: null,
      updatedAt: now,
    })
    .where(eq(onlineAssignments.id, id))

  return getOnlineAssignmentDetail(id, user)
}

// DELETE /api/tugas/:id — Hapus tugas (diblokir bila sudah ada siswa yang mengerjakan)
export async function deleteOnlineAssignment(
  id: string,
  user: AuthUser,
): Promise<AssignmentServiceResult<{ id: string }>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru yang dapat menghapus tugas online.',
    }
  }

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID tugas tidak valid.',
    }
  }

  const existingDetail = await getOnlineAssignmentDetail(id, user)
  if (!existingDetail.ok) return existingDetail

  if (!existingDetail.data.canManageItem) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menghapus tugas yang Anda buat sendiri.',
    }
  }

  if (existingDetail.data.isQuestionsLocked) {
    return {
      ok: false,
      status: 409,
      code: 'TASK_HAS_ATTEMPTS',
      message:
        'Tugas tidak dapat dihapus karena sudah ada siswa yang mengerjakan tugas ini.',
    }
  }

  const db = getDb()
  // Pastikan pengecekan ulang pengerjaan aktif tepat sebelum penghapusan
  const [activeAttempt] = await db
    .select({ id: studentAssignmentAttempts.id })
    .from(studentAssignmentAttempts)
    .where(
      and(
        eq(studentAssignmentAttempts.assignmentId, id),
        ne(studentAssignmentAttempts.status, STUDENT_ATTEMPT_STATUS.NOT_STARTED),
      ),
    )
    .limit(1)

  if (activeAttempt) {
    return {
      ok: false,
      status: 409,
      code: 'TASK_HAS_ATTEMPTS',
      message:
        'Tugas tidak dapat dihapus karena sudah ada siswa yang mengerjakan tugas ini.',
    }
  }

  await db.delete(onlineAssignments).where(eq(onlineAssignments.id, id))
  return { ok: true, data: { id } }
}
