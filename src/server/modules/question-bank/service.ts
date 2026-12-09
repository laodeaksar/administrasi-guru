import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  classes,
  questionBlueprintItems,
  questionBlueprints,
  questionItems,
  subjectAssignments,
  subjects,
  teachingDocuments,
  users,
} from '@/server/db/schema'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  type MultipleChoiceOptionLabel,
  QUESTION_DIFFICULTY_VALUES,
  QUESTION_TYPE_VALUES,
  type QuestionDifficulty,
  type QuestionType,
} from '@/shared/constants/question-bank'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  QuestionBankSearchParams,
  QuestionBlueprintPayload,
  QuestionItemPayload,
} from '@/shared/schemas/question-bank'
import type { AuthUser } from '@/shared/types/auth'
import type {
  BlueprintDifficultySummaryDto,
  BlueprintItemDetailDto,
  BlueprintObjectiveSummaryDto,
  BlueprintSummaryDto,
  BlueprintTypeSummaryDto,
  CpAtpObjectiveOptionDto,
  QuestionBankAssignmentOptionDto,
  QuestionBankOptionsResponse,
  QuestionBankSubjectOptionDto,
  QuestionBlueprintDetailDto,
  QuestionBlueprintListItemDto,
  QuestionBlueprintListResponse,
  QuestionItemDto,
  QuestionItemListResponse,
  QuestionOptionDto,
} from '@/shared/types/question-bank'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

export type QuestionBankServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404 | 409; code: string; message: string }

function normalizeOptions(raw: unknown): QuestionOptionDto[] | null {
  if (!Array.isArray(raw)) return null
  const validLabels = new Set<string>(MULTIPLE_CHOICE_OPTION_LABELS)
  const parsed: QuestionOptionDto[] = []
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

// Mengekstrak daftar Tujuan Pembelajaran (TP) dari isi JSONB dokumen CP/ATP
export function extractCpAtpObjectives(
  docs: ReadonlyArray<{
    id: string
    title: string
    content: Record<string, unknown>
  }>,
): CpAtpObjectiveOptionDto[] {
  const result: CpAtpObjectiveOptionDto[] = []
  for (const doc of docs) {
    const rawList = doc.content?.learningObjectives
    if (!Array.isArray(rawList)) continue
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      const code = typeof rec.code === 'string' ? rec.code.trim() : ''
      const objective = typeof rec.objective === 'string' ? rec.objective.trim() : ''
      const topicScope = typeof rec.topicScope === 'string' ? rec.topicScope.trim() : ''
      if (objective.length === 0) continue
      result.push({
        teachingDocumentId: doc.id,
        documentTitle: doc.title,
        code,
        objective,
        topicScope,
      })
    }
  }
  return result
}

// Menghitung ringkasan Kisi-Kisi per Tujuan Pembelajaran, Tingkat Kesulitan, dan Bentuk Soal di server
export function buildBlueprintSummary(
  items: ReadonlyArray<{
    questionNumber: number
    scoreWeight: number
    learningObjectiveCode: string | null
    learningObjective: string
    difficulty: QuestionDifficulty
    questionType: QuestionType
  }>,
): BlueprintSummaryDto {
  const totalQuestions = items.length
  const totalScoreWeight = items.reduce((sum, item) => sum + item.scoreWeight, 0)

  const difficultyCounts: Record<QuestionDifficulty, number> = {
    mudah: 0,
    sedang: 0,
    sulit: 0,
  }
  const typeCounts: Record<QuestionType, number> = {
    pilihan_ganda: 0,
    uraian: 0,
  }

  const objectiveMap = new Map<string, BlueprintObjectiveSummaryDto>()

  for (const item of items) {
    difficultyCounts[item.difficulty] += 1
    typeCounts[item.questionType] += 1

    const normalizedCode = item.learningObjectiveCode?.trim() || null
    const normalizedObj = item.learningObjective.trim()
    const key = `${(normalizedCode ?? '').toLowerCase()}::${normalizedObj.toLowerCase()}`

    const group = objectiveMap.get(key) ?? {
      learningObjectiveCode: normalizedCode,
      learningObjective: normalizedObj,
      totalQuestions: 0,
      totalScoreWeight: 0,
      easyCount: 0,
      mediumCount: 0,
      hardCount: 0,
      questionNumbers: [],
    }

    group.totalQuestions += 1
    group.totalScoreWeight += item.scoreWeight
    if (item.difficulty === 'mudah') group.easyCount += 1
    else if (item.difficulty === 'sedang') group.mediumCount += 1
    else group.hardCount += 1
    group.questionNumbers.push(item.questionNumber)
    objectiveMap.set(key, group)
  }

  const byDifficulty: BlueprintDifficultySummaryDto[] = QUESTION_DIFFICULTY_VALUES.map(
    (difficulty) => ({
      difficulty,
      count: difficultyCounts[difficulty],
      percentage:
        totalQuestions > 0 ? Number(((difficultyCounts[difficulty] / totalQuestions) * 100).toFixed(1)) : 0,
    }),
  )

  const byType: BlueprintTypeSummaryDto[] = QUESTION_TYPE_VALUES.map((questionType) => ({
    questionType,
    count: typeCounts[questionType],
    percentage:
      totalQuestions > 0 ? Number(((typeCounts[questionType] / totalQuestions) * 100).toFixed(1)) : 0,
  }))

  const byObjective: BlueprintObjectiveSummaryDto[] = Array.from(objectiveMap.values()).map(
    (group) => ({
      ...group,
      questionNumbers: [...group.questionNumbers].sort((a, b) => a - b),
    }),
  )

  return {
    totalQuestions,
    totalScoreWeight,
    byDifficulty,
    byType,
    byObjective,
  }
}

// Memastikan hanya Guru dan Kepala Sekolah yang boleh mengakses data Bank Soal (Siswa & Admin ditolak)
function ensureAllowedViewerRole(user: AuthUser): QuestionBankServiceResult<true> {
  if (user.role !== USER_ROLES.TEACHER && user.role !== USER_ROLES.HEADMASTER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki izin untuk mengakses Bank Soal dan Kisi-Kisi.',
    }
  }
  return { ok: true, data: true }
}

function ensureTeacherWriteRole(user: AuthUser): QuestionBankServiceResult<true> {
  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru yang dapat menambah, mengubah, atau menghapus butir soal dan kisi-kisi.',
    }
  }
  return { ok: true, data: true }
}

// ============================================================================
// 1. OPSI FILTER & PENUGASAN (termasuk daftar TP dari CP/ATP tiap penugasan)
// ============================================================================
export async function getQuestionBankOptions(
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionBankOptionsResponse>> {
  const roleCheck = ensureAllowedViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  await ensureDatabaseBootstrapped()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        activeAcademicYear: null,
        canManage: user.role === USER_ROLES.TEACHER,
        assignments: [],
        subjects: [],
        teachers: [],
        learningObjectives: [],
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
      teacherEmail: users.email,
      teacherNip: users.nip,
    })
    .from(subjectAssignments)
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(and(...assignmentConditions))
    .orderBy(asc(classes.name), asc(subjects.name), asc(users.name))

  const assignmentIds = assignmentRows.map((row) => row.id)

  const [cpAtpDocs, existingObjectives] =
    assignmentIds.length > 0
      ? await Promise.all([
          db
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
                eq(teachingDocuments.type, 'cp_atp'),
              ),
            )
            .orderBy(desc(teachingDocuments.updatedAt)),
          db
            .selectDistinct({
              learningObjective: questionItems.learningObjective,
            })
            .from(questionItems)
            .where(inArray(questionItems.subjectAssignmentId, assignmentIds))
            .orderBy(asc(questionItems.learningObjective)),
        ])
      : [[], []]

  const cpDocsByAssignment = new Map<
    string,
    Array<{ id: string; title: string; content: Record<string, unknown> }>
  >()
  for (const doc of cpAtpDocs) {
    const list = cpDocsByAssignment.get(doc.subjectAssignmentId) ?? []
    list.push({ id: doc.id, title: doc.title, content: doc.content })
    cpDocsByAssignment.set(doc.subjectAssignmentId, list)
  }

  const assignments: QuestionBankAssignmentOptionDto[] = assignmentRows.map((row) => ({
    id: row.id,
    classId: row.classId,
    className: row.className,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    label:
      user.role === USER_ROLES.HEADMASTER
        ? `Kelas ${row.className} · ${row.subjectName} (${row.teacherName})`
        : `Kelas ${row.className} · ${row.subjectName}`,
    cpAtpObjectives: extractCpAtpObjectives(cpDocsByAssignment.get(row.id) ?? []),
  }))

  const subjectMap = new Map<string, QuestionBankSubjectOptionDto>()
  const teacherMap = new Map<
    string,
    { id: string; name: string; email: string; nip: string | null }
  >()
  for (const row of assignmentRows) {
    if (!subjectMap.has(row.subjectId)) {
      subjectMap.set(row.subjectId, {
        id: row.subjectId,
        code: row.subjectCode,
        name: row.subjectName,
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

  const learningObjectiveSet = new Set<string>()
  for (const row of existingObjectives) {
    const trimmed = row.learningObjective.trim()
    if (trimmed) learningObjectiveSet.add(trimmed)
  }
  for (const a of assignments) {
    for (const tp of a.cpAtpObjectives) {
      if (tp.objective.trim()) learningObjectiveSet.add(tp.objective.trim())
    }
  }

  return {
    ok: true,
    data: {
      activeAcademicYear,
      canManage: user.role === USER_ROLES.TEACHER,
      assignments,
      subjects: Array.from(subjectMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      teachers: Array.from(teacherMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
      learningObjectives: Array.from(learningObjectiveSet).sort((a, b) => a.localeCompare(b)),
    },
  }
}

// ============================================================================
// 2. DAFTAR & DETAIL BUTIR SOAL
// ============================================================================
export async function listQuestionItems(
  params: QuestionBankSearchParams,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionItemListResponse>> {
  const roleCheck = ensureAllowedViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  await ensureDatabaseBootstrapped()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        items: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
        activeAcademicYear: null,
      },
    }
  }

  const db = getDb()
  const conditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]

  // Isolasi kepemilikan di server: Guru hanya boleh melihat butir soal miliknya sendiri
  if (user.role === USER_ROLES.TEACHER) {
    conditions.push(eq(subjectAssignments.teacherId, user.id))
  } else if (params.teacherId !== 'all') {
    conditions.push(eq(subjectAssignments.teacherId, params.teacherId))
  }

  if (params.subjectId !== 'all' && isUuid(params.subjectId)) {
    conditions.push(eq(subjectAssignments.subjectId, params.subjectId))
  }

  if (params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)) {
    conditions.push(eq(questionItems.subjectAssignmentId, params.subjectAssignmentId))
  }

  if (params.difficulty !== 'all') {
    conditions.push(eq(questionItems.difficulty, params.difficulty))
  }

  if (params.questionType !== 'all') {
    conditions.push(eq(questionItems.questionType, params.questionType))
  }

  const trimmedObjective = params.learningObjective.trim()
  if (trimmedObjective) {
    const pattern = `%${trimmedObjective}%`
    const objectiveFilter = or(
      ilike(questionItems.learningObjective, pattern),
      ilike(questionItems.learningObjectiveCode, pattern),
    )
    if (objectiveFilter) conditions.push(objectiveFilter)
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchFilter = or(
      ilike(questionItems.questionText, pattern),
      ilike(questionItems.learningObjective, pattern),
      ilike(questionItems.learningObjectiveCode, pattern),
      ilike(questionItems.answerKey, pattern),
      ilike(subjects.name, pattern),
      ilike(classes.name, pattern),
    )
    if (searchFilter) conditions.push(searchFilter)
  }

  const whereClause = and(...conditions)
  const sortOrder = params.sortDir === 'asc' ? asc : desc

  const orderByClause = (() => {
    switch (params.sortBy) {
      case 'difficulty':
        return [sortOrder(questionItems.difficulty), desc(questionItems.updatedAt)]
      case 'questionType':
        return [sortOrder(questionItems.questionType), desc(questionItems.updatedAt)]
      case 'learningObjective':
        return [sortOrder(questionItems.learningObjective), desc(questionItems.updatedAt)]
      case 'updatedAt':
      default:
        return [sortOrder(questionItems.updatedAt), desc(questionItems.createdAt)]
    }
  })()

  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(questionItems)
      .innerJoin(subjectAssignments, eq(questionItems.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(whereClause),
    db
      .select({
        id: questionItems.id,
        subjectAssignmentId: questionItems.subjectAssignmentId,
        classId: classes.id,
        className: classes.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        teacherId: users.id,
        teacherName: users.name,
        teachingDocumentId: questionItems.teachingDocumentId,
        teachingDocumentTitle: teachingDocuments.title,
        learningObjectiveCode: questionItems.learningObjectiveCode,
        learningObjective: questionItems.learningObjective,
        questionType: questionItems.questionType,
        difficulty: questionItems.difficulty,
        questionText: questionItems.questionText,
        options: questionItems.options,
        answerKey: questionItems.answerKey,
        scoringRubric: questionItems.scoringRubric,
        createdAt: questionItems.createdAt,
        updatedAt: questionItems.updatedAt,
      })
      .from(questionItems)
      .innerJoin(subjectAssignments, eq(questionItems.subjectAssignmentId, subjectAssignments.id))
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .leftJoin(teachingDocuments, eq(questionItems.teachingDocumentId, teachingDocuments.id))
      .where(whereClause)
      .orderBy(...orderByClause)
      .limit(params.pageSize)
      .offset(offset),
  ])

  const questionIds = rows.map((row) => row.id)
  const usageRows =
    questionIds.length > 0
      ? await db
          .select({
            questionItemId: questionBlueprintItems.questionItemId,
            count: sql<number>`count(*)::int`,
          })
          .from(questionBlueprintItems)
          .where(inArray(questionBlueprintItems.questionItemId, questionIds))
          .groupBy(questionBlueprintItems.questionItemId)
      : []

  const usageMap = new Map(usageRows.map((row) => [row.questionItemId, Number(row.count ?? 0)]))

  const items: QuestionItemDto[] = rows.map((row) => ({
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    classId: row.classId,
    className: row.className,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    teachingDocumentId: row.teachingDocumentId ?? null,
    teachingDocumentTitle: row.teachingDocumentTitle ?? null,
    learningObjectiveCode: row.learningObjectiveCode ?? null,
    learningObjective: row.learningObjective,
    questionType: row.questionType,
    difficulty: row.difficulty,
    questionText: row.questionText,
    options: row.questionType === 'pilihan_ganda' ? normalizeOptions(row.options) : null,
    answerKey: row.answerKey,
    scoringRubric: row.scoringRubric ?? null,
    blueprintUsageCount: usageMap.get(row.id) ?? 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }))

  return {
    ok: true,
    data: {
      items,
      total: Number(countRows[0]?.total ?? 0),
      page: params.page,
      pageSize: params.pageSize,
      activeAcademicYear,
    },
  }
}

export async function getQuestionItemDetail(
  id: string,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionItemDto>> {
  const roleCheck = ensureAllowedViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID butir soal tidak valid.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: questionItems.id,
      subjectAssignmentId: questionItems.subjectAssignmentId,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      teachingDocumentId: questionItems.teachingDocumentId,
      teachingDocumentTitle: teachingDocuments.title,
      learningObjectiveCode: questionItems.learningObjectiveCode,
      learningObjective: questionItems.learningObjective,
      questionType: questionItems.questionType,
      difficulty: questionItems.difficulty,
      questionText: questionItems.questionText,
      options: questionItems.options,
      answerKey: questionItems.answerKey,
      scoringRubric: questionItems.scoringRubric,
      createdAt: questionItems.createdAt,
      updatedAt: questionItems.updatedAt,
    })
    .from(questionItems)
    .innerJoin(subjectAssignments, eq(questionItems.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(teachingDocuments, eq(questionItems.teachingDocumentId, teachingDocuments.id))
    .where(eq(questionItems.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Butir soal tidak ditemukan.',
    }
  }

  if (user.role === USER_ROLES.TEACHER && row.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak melihat butir soal milik guru lain.',
    }
  }

  const usageRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(questionBlueprintItems)
    .where(eq(questionBlueprintItems.questionItemId, row.id))

  return {
    ok: true,
    data: {
      id: row.id,
      subjectAssignmentId: row.subjectAssignmentId,
      classId: row.classId,
      className: row.className,
      subjectId: row.subjectId,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      teachingDocumentId: row.teachingDocumentId ?? null,
      teachingDocumentTitle: row.teachingDocumentTitle ?? null,
      learningObjectiveCode: row.learningObjectiveCode ?? null,
      learningObjective: row.learningObjective,
      questionType: row.questionType,
      difficulty: row.difficulty,
      questionText: row.questionText,
      options: row.questionType === 'pilihan_ganda' ? normalizeOptions(row.options) : null,
      answerKey: row.answerKey,
      scoringRubric: row.scoringRubric ?? null,
      blueprintUsageCount: Number(usageRows[0]?.count ?? 0),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    },
  }
}

// Memverifikasi penugasan milik guru pada tahun ajaran aktif & validitas tautan CP/ATP opsional
async function verifyTeacherAssignmentAndCpLink(params: {
  subjectAssignmentId: string
  teachingDocumentId: string | null
  user: AuthUser
}): Promise<QuestionBankServiceResult<{ academicYearId: string }>> {
  const activeAcademicYear = await getActiveAcademicYear()
  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Tahun ajaran aktif belum diatur oleh Admin sekolah.',
    }
  }

  const db = getDb()
  const assignmentRows = await db
    .select({
      id: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.id, params.subjectAssignmentId))
    .limit(1)

  const assignment = assignmentRows[0]
  if (!assignment) {
    return {
      ok: false,
      status: 404,
      code: 'ASSIGNMENT_NOT_FOUND',
      message: 'Penugasan mengajar tidak ditemukan.',
    }
  }

  if (assignment.teacherId !== params.user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengelola butir soal untuk penugasan mengajar Anda sendiri.',
    }
  }

  if (assignment.academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 400,
      code: 'INACTIVE_ACADEMIC_YEAR',
      message: 'Butir soal hanya dapat disimpan untuk penugasan pada tahun ajaran aktif.',
    }
  }

  if (params.teachingDocumentId) {
    const docRows = await db
      .select({
        id: teachingDocuments.id,
        subjectAssignmentId: teachingDocuments.subjectAssignmentId,
        type: teachingDocuments.type,
      })
      .from(teachingDocuments)
      .where(eq(teachingDocuments.id, params.teachingDocumentId))
      .limit(1)

    const doc = docRows[0]
    if (!doc || doc.type !== 'cp_atp' || doc.subjectAssignmentId !== params.subjectAssignmentId) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_CP_ATP_REFERENCE',
        message: 'Dokumen CP/ATP yang dipilih tidak sesuai dengan penugasan mengajar ini.',
      }
    }
  }

  return { ok: true, data: { academicYearId: activeAcademicYear.id } }
}

// ============================================================================
// 3. TAMBAH, UBAH, HAPUS BUTIR SOAL (Khusus Guru Pemilik)
// ============================================================================
export async function createQuestionItem(
  payload: QuestionItemPayload,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionItemDto>> {
  const writeCheck = ensureTeacherWriteRole(user)
  if (!writeCheck.ok) return writeCheck

  await ensureDatabaseBootstrapped()
  const verify = await verifyTeacherAssignmentAndCpLink({
    subjectAssignmentId: payload.subjectAssignmentId,
    teachingDocumentId: payload.teachingDocumentId ?? null,
    user,
  })
  if (!verify.ok) return verify

  const db = getDb()
  const now = new Date()
  const normalizedOptions =
    payload.questionType === 'pilihan_ganda' && payload.options
      ? payload.options.map((opt) => ({
          label: opt.label,
          text: opt.text.trim(),
        }))
      : null
  const normalizedAnswerKey =
    payload.questionType === 'pilihan_ganda'
      ? payload.answerKey.trim().toUpperCase()
      : payload.answerKey.trim()

  const inserted = await db
    .insert(questionItems)
    .values({
      subjectAssignmentId: payload.subjectAssignmentId,
      teachingDocumentId: payload.teachingDocumentId ?? null,
      learningObjectiveCode: payload.learningObjectiveCode?.trim() || null,
      learningObjective: payload.learningObjective.trim(),
      questionType: payload.questionType,
      difficulty: payload.difficulty,
      questionText: payload.questionText.trim(),
      options: normalizedOptions,
      answerKey: normalizedAnswerKey,
      scoringRubric: payload.scoringRubric?.trim() || null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: questionItems.id })

  return getQuestionItemDetail(inserted[0].id, user)
}

export async function updateQuestionItem(
  id: string,
  payload: QuestionItemPayload,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionItemDto>> {
  const writeCheck = ensureTeacherWriteRole(user)
  if (!writeCheck.ok) return writeCheck

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID butir soal tidak valid.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: questionItems.id,
      subjectAssignmentId: questionItems.subjectAssignmentId,
      teacherId: subjectAssignments.teacherId,
    })
    .from(questionItems)
    .innerJoin(subjectAssignments, eq(questionItems.subjectAssignmentId, subjectAssignments.id))
    .where(eq(questionItems.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Butir soal tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak mengubah butir soal milik guru lain.',
    }
  }

  // Cegah pemindahan kelas/mapel jika soal sudah dipakai di kisi-kisi agar data kisi-kisi tetap konsisten
  if (existing.subjectAssignmentId !== payload.subjectAssignmentId) {
    const usedRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(questionBlueprintItems)
      .where(eq(questionBlueprintItems.questionItemId, id))
    if (Number(usedRows[0]?.count ?? 0) > 0) {
      return {
        ok: false,
        status: 409,
        code: 'QUESTION_IN_BLUEPRINT',
        message:
          'Kelas/mata pelajaran soal tidak dapat diubah karena butir soal sudah masuk dalam kisi-kisi. Lepaskan dari kisi-kisi terlebih dahulu.',
      }
    }
  }

  const verify = await verifyTeacherAssignmentAndCpLink({
    subjectAssignmentId: payload.subjectAssignmentId,
    teachingDocumentId: payload.teachingDocumentId ?? null,
    user,
  })
  if (!verify.ok) return verify

  const normalizedOptions =
    payload.questionType === 'pilihan_ganda' && payload.options
      ? payload.options.map((opt) => ({
          label: opt.label,
          text: opt.text.trim(),
        }))
      : null
  const normalizedAnswerKey =
    payload.questionType === 'pilihan_ganda'
      ? payload.answerKey.trim().toUpperCase()
      : payload.answerKey.trim()

  await db
    .update(questionItems)
    .set({
      subjectAssignmentId: payload.subjectAssignmentId,
      teachingDocumentId: payload.teachingDocumentId ?? null,
      learningObjectiveCode: payload.learningObjectiveCode?.trim() || null,
      learningObjective: payload.learningObjective.trim(),
      questionType: payload.questionType,
      difficulty: payload.difficulty,
      questionText: payload.questionText.trim(),
      options: normalizedOptions,
      answerKey: normalizedAnswerKey,
      scoringRubric: payload.scoringRubric?.trim() || null,
      updatedAt: new Date(),
    })
    .where(eq(questionItems.id, id))

  return getQuestionItemDetail(id, user)
}

export async function deleteQuestionItem(
  id: string,
  user: AuthUser,
): Promise<QuestionBankServiceResult<{ id: string; message: string }>> {
  const writeCheck = ensureTeacherWriteRole(user)
  if (!writeCheck.ok) return writeCheck

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID butir soal tidak valid.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: questionItems.id,
      teacherId: subjectAssignments.teacherId,
    })
    .from(questionItems)
    .innerJoin(subjectAssignments, eq(questionItems.subjectAssignmentId, subjectAssignments.id))
    .where(eq(questionItems.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Butir soal tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak menghapus butir soal milik guru lain.',
    }
  }

  await db.delete(questionItems).where(eq(questionItems.id, id))

  return {
    ok: true,
    data: {
      id,
      message: 'Butir soal berhasil dihapus.',
    },
  }
}

// ============================================================================
// 4. DAFTAR, DETAIL, & PENGELOLAAN KISI-KISI
// ============================================================================
export async function listQuestionBlueprints(
  params: QuestionBankSearchParams,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionBlueprintListResponse>> {
  const roleCheck = ensureAllowedViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  await ensureDatabaseBootstrapped()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        items: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
        activeAcademicYear: null,
      },
    }
  }

  const db = getDb()
  const conditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]

  if (user.role === USER_ROLES.TEACHER) {
    conditions.push(eq(subjectAssignments.teacherId, user.id))
  } else if (params.teacherId !== 'all') {
    conditions.push(eq(subjectAssignments.teacherId, params.teacherId))
  }

  if (params.subjectId !== 'all' && isUuid(params.subjectId)) {
    conditions.push(eq(subjectAssignments.subjectId, params.subjectId))
  }

  if (params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)) {
    conditions.push(eq(questionBlueprints.subjectAssignmentId, params.subjectAssignmentId))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchFilter = or(
      ilike(questionBlueprints.title, pattern),
      ilike(questionBlueprints.assessmentLabel, pattern),
      ilike(subjects.name, pattern),
      ilike(classes.name, pattern),
    )
    if (searchFilter) conditions.push(searchFilter)
  }

  const whereClause = and(...conditions)
  const offset = (params.page - 1) * params.pageSize

  const [countRows, rows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(questionBlueprints)
      .innerJoin(
        subjectAssignments,
        eq(questionBlueprints.subjectAssignmentId, subjectAssignments.id),
      )
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .where(whereClause),
    db
      .select({
        id: questionBlueprints.id,
        subjectAssignmentId: questionBlueprints.subjectAssignmentId,
        classId: classes.id,
        className: classes.name,
        subjectId: subjects.id,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        teacherId: users.id,
        teacherName: users.name,
        title: questionBlueprints.title,
        assessmentLabel: questionBlueprints.assessmentLabel,
        notes: questionBlueprints.notes,
        createdAt: questionBlueprints.createdAt,
        updatedAt: questionBlueprints.updatedAt,
      })
      .from(questionBlueprints)
      .innerJoin(
        subjectAssignments,
        eq(questionBlueprints.subjectAssignmentId, subjectAssignments.id),
      )
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .where(whereClause)
      .orderBy(desc(questionBlueprints.updatedAt), desc(questionBlueprints.createdAt))
      .limit(params.pageSize)
      .offset(offset),
  ])

  const blueprintIds = rows.map((row) => row.id)
  const itemRows =
    blueprintIds.length > 0
      ? await db
          .select({
            blueprintId: questionBlueprintItems.blueprintId,
            scoreWeight: questionBlueprintItems.scoreWeight,
            difficulty: questionItems.difficulty,
            learningObjective: questionItems.learningObjective,
          })
          .from(questionBlueprintItems)
          .innerJoin(questionItems, eq(questionBlueprintItems.questionItemId, questionItems.id))
          .where(inArray(questionBlueprintItems.blueprintId, blueprintIds))
      : []

  const aggMap = new Map<
    string,
    {
      questionCount: number
      totalScoreWeight: number
      easyCount: number
      mediumCount: number
      hardCount: number
      objectives: Set<string>
    }
  >()

  for (const row of itemRows) {
    const agg = aggMap.get(row.blueprintId) ?? {
      questionCount: 0,
      totalScoreWeight: 0,
      easyCount: 0,
      mediumCount: 0,
      hardCount: 0,
      objectives: new Set<string>(),
    }
    agg.questionCount += 1
    agg.totalScoreWeight += row.scoreWeight
    if (row.difficulty === 'mudah') agg.easyCount += 1
    else if (row.difficulty === 'sedang') agg.mediumCount += 1
    else agg.hardCount += 1
    agg.objectives.add(row.learningObjective.trim().toLowerCase())
    aggMap.set(row.blueprintId, agg)
  }

  const items: QuestionBlueprintListItemDto[] = rows.map((row) => {
    const agg = aggMap.get(row.id)
    return {
      id: row.id,
      subjectAssignmentId: row.subjectAssignmentId,
      classId: row.classId,
      className: row.className,
      subjectId: row.subjectId,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      title: row.title,
      assessmentLabel: row.assessmentLabel ?? null,
      notes: row.notes ?? null,
      questionCount: agg?.questionCount ?? 0,
      totalScoreWeight: agg?.totalScoreWeight ?? 0,
      easyCount: agg?.easyCount ?? 0,
      mediumCount: agg?.mediumCount ?? 0,
      hardCount: agg?.hardCount ?? 0,
      objectiveCount: agg?.objectives.size ?? 0,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    }
  })

  return {
    ok: true,
    data: {
      items,
      total: Number(countRows[0]?.total ?? 0),
      page: params.page,
      pageSize: params.pageSize,
      activeAcademicYear,
    },
  }
}

export async function getQuestionBlueprintDetail(
  id: string,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionBlueprintDetailDto>> {
  const roleCheck = ensureAllowedViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID kisi-kisi tidak valid.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: questionBlueprints.id,
      subjectAssignmentId: questionBlueprints.subjectAssignmentId,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      title: questionBlueprints.title,
      assessmentLabel: questionBlueprints.assessmentLabel,
      notes: questionBlueprints.notes,
      createdAt: questionBlueprints.createdAt,
      updatedAt: questionBlueprints.updatedAt,
    })
    .from(questionBlueprints)
    .innerJoin(
      subjectAssignments,
      eq(questionBlueprints.subjectAssignmentId, subjectAssignments.id),
    )
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(eq(questionBlueprints.id, id))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Dokumen kisi-kisi tidak ditemukan.',
    }
  }

  if (user.role === USER_ROLES.TEACHER && row.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak melihat kisi-kisi milik guru lain.',
    }
  }

  const joinedItems = await db
    .select({
      id: questionBlueprintItems.id,
      questionItemId: questionBlueprintItems.questionItemId,
      questionNumber: questionBlueprintItems.questionNumber,
      indicator: questionBlueprintItems.indicator,
      scoreWeight: questionBlueprintItems.scoreWeight,
      learningObjectiveCode: questionItems.learningObjectiveCode,
      learningObjective: questionItems.learningObjective,
      questionType: questionItems.questionType,
      difficulty: questionItems.difficulty,
      questionText: questionItems.questionText,
      options: questionItems.options,
      answerKey: questionItems.answerKey,
    })
    .from(questionBlueprintItems)
    .innerJoin(questionItems, eq(questionBlueprintItems.questionItemId, questionItems.id))
    .where(eq(questionBlueprintItems.blueprintId, row.id))
    .orderBy(asc(questionBlueprintItems.questionNumber), asc(questionBlueprintItems.createdAt))

  const items: BlueprintItemDetailDto[] = joinedItems.map((item) => ({
    id: item.id,
    questionItemId: item.questionItemId,
    questionNumber: item.questionNumber,
    indicator: item.indicator ?? null,
    scoreWeight: item.scoreWeight,
    learningObjectiveCode: item.learningObjectiveCode ?? null,
    learningObjective: item.learningObjective,
    questionType: item.questionType,
    difficulty: item.difficulty,
    questionText: item.questionText,
    options: item.questionType === 'pilihan_ganda' ? normalizeOptions(item.options) : null,
    answerKey: item.answerKey,
  }))

  const summary = buildBlueprintSummary(items)

  return {
    ok: true,
    data: {
      id: row.id,
      subjectAssignmentId: row.subjectAssignmentId,
      classId: row.classId,
      className: row.className,
      subjectId: row.subjectId,
      subjectCode: row.subjectCode,
      subjectName: row.subjectName,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      title: row.title,
      assessmentLabel: row.assessmentLabel ?? null,
      notes: row.notes ?? null,
      questionCount: summary.totalQuestions,
      totalScoreWeight: summary.totalScoreWeight,
      easyCount: summary.byDifficulty.find((d) => d.difficulty === 'mudah')?.count ?? 0,
      mediumCount: summary.byDifficulty.find((d) => d.difficulty === 'sedang')?.count ?? 0,
      hardCount: summary.byDifficulty.find((d) => d.difficulty === 'sulit')?.count ?? 0,
      objectiveCount: summary.byObjective.length,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      items,
      summary,
    },
  }
}

// Memverifikasi penugasan milik guru + seluruh butir soal yang dipilih benar-benar milik penugasan tersebut
async function verifyBlueprintOwnershipAndQuestions(
  payload: QuestionBlueprintPayload,
  user: AuthUser,
): Promise<QuestionBankServiceResult<true>> {
  const verify = await verifyTeacherAssignmentAndCpLink({
    subjectAssignmentId: payload.subjectAssignmentId,
    teachingDocumentId: null,
    user,
  })
  if (!verify.ok) return verify

  const db = getDb()
  const questionIds = payload.items.map((item) => item.questionItemId)
  const foundQuestions = await db
    .select({
      id: questionItems.id,
      subjectAssignmentId: questionItems.subjectAssignmentId,
      teacherId: subjectAssignments.teacherId,
    })
    .from(questionItems)
    .innerJoin(subjectAssignments, eq(questionItems.subjectAssignmentId, subjectAssignments.id))
    .where(inArray(questionItems.id, questionIds))

  if (foundQuestions.length !== questionIds.length) {
    return {
      ok: false,
      status: 400,
      code: 'QUESTION_NOT_FOUND',
      message: 'Sebagian butir soal yang dipilih tidak ditemukan di Bank Soal.',
    }
  }

  for (const q of foundQuestions) {
    if (q.teacherId !== user.id) {
      return {
        ok: false,
        status: 403,
        code: 'FORBIDDEN',
        message: 'Anda tidak dapat memasukkan butir soal milik guru lain ke dalam kisi-kisi.',
      }
    }
    if (q.subjectAssignmentId !== payload.subjectAssignmentId) {
      return {
        ok: false,
        status: 400,
        code: 'ASSIGNMENT_MISMATCH',
        message: 'Seluruh butir soal dalam satu kisi-kisi harus berasal dari kelas dan mata pelajaran yang sama.',
      }
    }
  }

  return { ok: true, data: true }
}

export async function createQuestionBlueprint(
  payload: QuestionBlueprintPayload,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionBlueprintDetailDto>> {
  const writeCheck = ensureTeacherWriteRole(user)
  if (!writeCheck.ok) return writeCheck

  await ensureDatabaseBootstrapped()
  const verify = await verifyBlueprintOwnershipAndQuestions(payload, user)
  if (!verify.ok) return verify

  const db = getDb()
  const now = new Date()

  const createdId = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(questionBlueprints)
      .values({
        subjectAssignmentId: payload.subjectAssignmentId,
        title: payload.title.trim(),
        assessmentLabel: payload.assessmentLabel?.trim() || null,
        notes: payload.notes?.trim() || null,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: questionBlueprints.id })

    const blueprintId = inserted[0].id
    await tx.insert(questionBlueprintItems).values(
      payload.items.map((item) => ({
        blueprintId,
        questionItemId: item.questionItemId,
        questionNumber: item.questionNumber,
        indicator: item.indicator?.trim() || null,
        scoreWeight: item.scoreWeight,
        createdAt: now,
      })),
    )

    return blueprintId
  })

  return getQuestionBlueprintDetail(createdId, user)
}

export async function updateQuestionBlueprint(
  id: string,
  payload: QuestionBlueprintPayload,
  user: AuthUser,
): Promise<QuestionBankServiceResult<QuestionBlueprintDetailDto>> {
  const writeCheck = ensureTeacherWriteRole(user)
  if (!writeCheck.ok) return writeCheck

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID kisi-kisi tidak valid.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: questionBlueprints.id,
      teacherId: subjectAssignments.teacherId,
    })
    .from(questionBlueprints)
    .innerJoin(
      subjectAssignments,
      eq(questionBlueprints.subjectAssignmentId, subjectAssignments.id),
    )
    .where(eq(questionBlueprints.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Dokumen kisi-kisi tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak mengubah kisi-kisi milik guru lain.',
    }
  }

  const verify = await verifyBlueprintOwnershipAndQuestions(payload, user)
  if (!verify.ok) return verify

  const now = new Date()
  await db.transaction(async (tx) => {
    await tx
      .update(questionBlueprints)
      .set({
        subjectAssignmentId: payload.subjectAssignmentId,
        title: payload.title.trim(),
        assessmentLabel: payload.assessmentLabel?.trim() || null,
        notes: payload.notes?.trim() || null,
        updatedAt: now,
      })
      .where(eq(questionBlueprints.id, id))

    await tx.delete(questionBlueprintItems).where(eq(questionBlueprintItems.blueprintId, id))

    await tx.insert(questionBlueprintItems).values(
      payload.items.map((item) => ({
        blueprintId: id,
        questionItemId: item.questionItemId,
        questionNumber: item.questionNumber,
        indicator: item.indicator?.trim() || null,
        scoreWeight: item.scoreWeight,
        createdAt: now,
      })),
    )
  })

  return getQuestionBlueprintDetail(id, user)
}

export async function deleteQuestionBlueprint(
  id: string,
  user: AuthUser,
): Promise<QuestionBankServiceResult<{ id: string; message: string }>> {
  const writeCheck = ensureTeacherWriteRole(user)
  if (!writeCheck.ok) return writeCheck

  if (!isUuid(id)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID kisi-kisi tidak valid.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: questionBlueprints.id,
      teacherId: subjectAssignments.teacherId,
    })
    .from(questionBlueprints)
    .innerJoin(
      subjectAssignments,
      eq(questionBlueprints.subjectAssignmentId, subjectAssignments.id),
    )
    .where(eq(questionBlueprints.id, id))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Dokumen kisi-kisi tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak menghapus kisi-kisi milik guru lain.',
    }
  }

  await db.delete(questionBlueprints).where(eq(questionBlueprints.id, id))

  return {
    ok: true,
    data: {
      id,
      message: 'Dokumen kisi-kisi berhasil dihapus.',
    },
  }
}
