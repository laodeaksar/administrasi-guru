import { and, asc, eq, inArray, or, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  classes,
  classMembers,
  onlineAssignmentQuestions,
  onlineAssignments,
  studentAssignmentAnswers,
  studentAssignmentAttempts,
  students,
  subjectAssignments,
  subjects,
  users,
} from '@/server/db/schema'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import {
  ONLINE_ASSIGNMENT_STATUS,
  STUDENT_ATTEMPT_STATUS,
  type StudentAttemptStatus,
} from '@/shared/constants/assignment'
import {
  MULTIPLE_CHOICE_OPTION_LABELS,
  type MultipleChoiceOptionLabel,
} from '@/shared/constants/question-bank'
import { USER_ROLES } from '@/shared/constants/roles'
import type {
  StudentAssignmentAnswerInput,
  StudentAssignmentDraftPayload,
  StudentAssignmentSearchParams,
  StudentAssignmentSubmitPayload,
} from '@/shared/schemas/assignment'
import type {
  OnlineAssignmentQuestionOptionDto,
  StudentAssignmentAvailability,
  StudentAssignmentDraftResponse,
  StudentAssignmentListItemDto,
  StudentAssignmentListResponse,
  StudentAssignmentQuestionDto,
  StudentAssignmentSubjectOptionDto,
  StudentAssignmentSubmitResponse,
  StudentAssignmentWorkspaceDto,
} from '@/shared/types/assignment'
import type { AuthUser } from '@/shared/types/auth'
import { isUuid } from '@/shared/utils/uuid'
import { autoGradeMultipleChoiceInTx, getAssignmentGradingRule } from './grading-service'
import type { AssignmentServiceResult } from './service'

// Layanan bisnis Tugas Online khusus Siswa (Tahap 4 — Tahap B & C)
// Aturan keamanan ketat di server:
// 1. Hanya peran SISWA yang boleh mengakses, dan hanya untuk kelasnya pada tahun ajaran aktif.
// 2. Hanya tugas berstatus 'terbit' yang boleh dilihat; tugas 'draft' atau kelas lain ditolak.
// 3. Kunci jawaban (answerKey), pedoman penskoran (scoringRubric), skor, dan nilai TIDAK PERNAH
//    dipilih maupun dikirim sebelum guru menerbitkan hasil penilaian (resultPublishedAt !== null).
// 4. Waktu buka & tenggat dihitung sepenuhnya memakai jam server (tidak menerima pengumpulan terlambat).
// 5. Satu pengerjaan unik per (tugas_id, siswa_id); pengumpulan memakai pembaruan atomik sehingga tidak bisa digandakan.

interface ActiveStudentContext {
  activeYear: { id: string; name: string; semester: string }
  student: { id: string; name: string; nisn: string }
  classIds: string[]
  primaryClassName: string | null
}

function normalizeQuestionOptions(raw: unknown): OnlineAssignmentQuestionOptionDto[] | null {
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

function normalizeSelectedOption(raw: string | null | undefined): MultipleChoiceOptionLabel | null {
  if (!raw) return null
  const upper = raw.trim().toUpperCase()
  return (MULTIPLE_CHOICE_OPTION_LABELS as readonly string[]).includes(upper)
    ? (upper as MultipleChoiceOptionLabel)
    : null
}

function computeAvailability(
  openAt: Date | null,
  dueAt: Date | null,
  now: Date,
): StudentAssignmentAvailability {
  if (openAt && now.getTime() < openAt.getTime()) {
    return 'belum_dibuka'
  }
  if (dueAt && now.getTime() > dueAt.getTime()) {
    return 'lewat_tenggat'
  }
  return 'tersedia'
}

function isAttemptLocked(status: StudentAttemptStatus): boolean {
  return (
    status === STUDENT_ATTEMPT_STATUS.SUBMITTED || status === STUDENT_ATTEMPT_STATUS.GRADED
  )
}

function isAnswerFilled(
  questionType: 'pilihan_ganda' | 'uraian',
  selectedOption: string | null,
  answerText: string | null,
): boolean {
  if (questionType === 'pilihan_ganda') {
    return Boolean(selectedOption && selectedOption.trim().length > 0)
  }
  return Boolean(answerText && answerText.trim().length > 0)
}

// Memetakan pengguna Siswa yang sedang login ke profil siswa dan daftar kelasnya pada tahun ajaran aktif
async function resolveActiveStudentContext(
  user: AuthUser,
): Promise<AssignmentServiceResult<ActiveStudentContext | null>> {
  if (user.role !== USER_ROLES.STUDENT) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Halaman ini hanya dapat diakses oleh akun Siswa.',
    }
  }

  const activeYear = await getActiveAcademicYear()
  if (!activeYear) {
    return { ok: true, data: null }
  }

  const db = getDb()
  const lookupConditions = [eq(students.userId, user.id)]
  if (user.nisn) {
    lookupConditions.push(eq(students.nisn, user.nisn))
  }

  const [student] = await db
    .select({
      id: students.id,
      name: students.name,
      nisn: students.nisn,
    })
    .from(students)
    .where(or(...lookupConditions))
    .limit(1)

  if (!student) {
    return { ok: true, data: null }
  }

  const memberships = await db
    .select({
      classId: classes.id,
      className: classes.name,
    })
    .from(classMembers)
    .innerJoin(classes, eq(classMembers.classId, classes.id))
    .where(
      and(
        eq(classMembers.studentId, student.id),
        eq(classes.academicYearId, activeYear.id),
      ),
    )
    .orderBy(asc(classes.name))

  return {
    ok: true,
    data: {
      activeYear: {
        id: activeYear.id,
        name: activeYear.name,
        semester: activeYear.semester,
      },
      student,
      classIds: memberships.map((m) => m.classId),
      primaryClassName: memberships[0]?.className ?? null,
    },
  }
}

// Memvalidasi daftar jawaban siswa terhadap soal yang benar-benar ada di tugas tersebut
function validateAnswersAgainstQuestions(
  incomingAnswers: ReadonlyArray<StudentAssignmentAnswerInput>,
  questionMap: ReadonlyMap<
    string,
    {
      id: string
      questionType: 'pilihan_ganda' | 'uraian'
      options: OnlineAssignmentQuestionOptionDto[] | null
    }
  >,
):
  | {
      ok: true
      normalized: Array<{
        questionId: string
        selectedOption: MultipleChoiceOptionLabel | null
        answerText: string | null
      }>
    }
  | { ok: false; status: 400; code: string; message: string } {
  const deduped = new Map<
    string,
    {
      questionId: string
      selectedOption: MultipleChoiceOptionLabel | null
      answerText: string | null
    }
  >()

  for (const item of incomingAnswers) {
    const question = questionMap.get(item.questionId)
    if (!question) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_QUESTION',
        message: 'Salah satu soal yang dikirim tidak termasuk dalam tugas ini.',
      }
    }

    if (question.questionType === 'pilihan_ganda') {
      const normalizedOpt = normalizeSelectedOption(item.selectedOption)
      if (normalizedOpt) {
        const allowedLabels = new Set((question.options ?? []).map((o) => o.label))
        if (!allowedLabels.has(normalizedOpt)) {
          return {
            ok: false,
            status: 400,
            code: 'INVALID_OPTION',
            message: 'Pilihan jawaban tidak valid untuk salah satu soal pilihan ganda.',
          }
        }
      }
      deduped.set(question.id, {
        questionId: question.id,
        selectedOption: normalizedOpt,
        answerText: null,
      })
    } else {
      const text = typeof item.answerText === 'string' ? item.answerText : null
      deduped.set(question.id, {
        questionId: question.id,
        selectedOption: null,
        answerText: text,
      })
    }
  }

  return { ok: true, normalized: Array.from(deduped.values()) }
}

// GET /api/tugas-saya — Daftar tugas berstatus TERBIT khusus untuk kelas siswa
export async function listStudentAssignments(
  params: StudentAssignmentSearchParams,
  user: AuthUser,
): Promise<AssignmentServiceResult<StudentAssignmentListResponse>> {
  await ensureDatabaseBootstrapped()

  const now = new Date()
  const ctxResult = await resolveActiveStudentContext(user)
  if (!ctxResult.ok) return ctxResult
  const ctx = ctxResult.data

  if (!ctx) {
    const activeYear = await getActiveAcademicYear()
    return {
      ok: true,
      data: {
        activeAcademicYear: activeYear
          ? { id: activeYear.id, name: activeYear.name, semester: activeYear.semester }
          : null,
        studentProfile: null,
        serverNow: now.toISOString(),
        subjects: [],
        summary: { total: 0, notStarted: 0, inProgress: 0, submitted: 0, graded: 0 },
        items: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
        totalPages: 1,
      },
    }
  }

  if (ctx.classIds.length === 0) {
    return {
      ok: true,
      data: {
        activeAcademicYear: ctx.activeYear,
        studentProfile: {
          id: ctx.student.id,
          name: ctx.student.name,
          nisn: ctx.student.nisn,
          className: null,
        },
        serverNow: now.toISOString(),
        subjects: [],
        summary: { total: 0, notStarted: 0, inProgress: 0, submitted: 0, graded: 0 },
        items: [],
        total: 0,
        page: params.page,
        pageSize: params.pageSize,
        totalPages: 1,
      },
    }
  }

  const db = getDb()

  // Hanya tugas berstatus 'terbit' pada kelas siswa di tahun ajaran aktif
  const rows = await db
    .select({
      id: onlineAssignments.id,
      title: onlineAssignments.title,
      instructions: onlineAssignments.instructions,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherName: users.name,
      openAt: onlineAssignments.openAt,
      dueAt: onlineAssignments.dueAt,
      publishedAt: onlineAssignments.publishedAt,
      resultPublishedAt: onlineAssignments.resultPublishedAt,
      attemptId: studentAssignmentAttempts.id,
      attemptStatus: studentAssignmentAttempts.status,
      attemptTotalScore: studentAssignmentAttempts.totalScore,
      startedAt: studentAssignmentAttempts.startedAt,
      submittedAt: studentAssignmentAttempts.submittedAt,
    })
    .from(onlineAssignments)
    .innerJoin(subjectAssignments, eq(onlineAssignments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(
      studentAssignmentAttempts,
      and(
        eq(studentAssignmentAttempts.assignmentId, onlineAssignments.id),
        eq(studentAssignmentAttempts.studentId, ctx.student.id),
      ),
    )
    .where(
      and(
        eq(onlineAssignments.status, ONLINE_ASSIGNMENT_STATUS.PUBLISHED),
        eq(classes.academicYearId, ctx.activeYear.id),
        inArray(subjectAssignments.classId, ctx.classIds),
      ),
    )

  const assignmentIds = rows.map((r) => r.id)
  const attemptIds = rows.map((r) => r.attemptId).filter((id): id is string => Boolean(id))

  const questionStatsMap = new Map<
    string,
    { total: number; multipleChoice: number; essay: number; totalMaxScore: number }
  >()
  if (assignmentIds.length > 0) {
    const qStats = await db
      .select({
        assignmentId: onlineAssignmentQuestions.assignmentId,
        total: sql<number>`count(*)::int`,
        multipleChoice: sql<number>`count(*) filter (where ${onlineAssignmentQuestions.questionType} = 'pilihan_ganda')::int`,
        essay: sql<number>`count(*) filter (where ${onlineAssignmentQuestions.questionType} = 'uraian')::int`,
        totalMaxScore: sql<string>`coalesce(sum(${onlineAssignmentQuestions.maxScore}), 0)`,
      })
      .from(onlineAssignmentQuestions)
      .where(inArray(onlineAssignmentQuestions.assignmentId, assignmentIds))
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

  const answeredCountMap = new Map<string, number>()
  if (attemptIds.length > 0) {
    const aStats = await db
      .select({
        attemptId: studentAssignmentAnswers.attemptId,
        answered: sql<number>`count(*) filter (where (${studentAssignmentAnswers.selectedOption} is not null and btrim(${studentAssignmentAnswers.selectedOption}) <> '') or (${studentAssignmentAnswers.answerText} is not null and btrim(${studentAssignmentAnswers.answerText}) <> ''))::int`,
      })
      .from(studentAssignmentAnswers)
      .where(inArray(studentAssignmentAnswers.attemptId, attemptIds))
      .groupBy(studentAssignmentAnswers.attemptId)

    for (const stat of aStats) {
      answeredCountMap.set(stat.attemptId, Number(stat.answered ?? 0))
    }
  }

  const subjectMap = new Map<string, StudentAssignmentSubjectOptionDto>()
  const summary = {
    total: 0,
    notStarted: 0,
    inProgress: 0,
    submitted: 0,
    graded: 0,
  }

  const allItems: StudentAssignmentListItemDto[] = rows.map((row) => {
    if (!subjectMap.has(row.subjectId)) {
      subjectMap.set(row.subjectId, {
        id: row.subjectId,
        name: row.subjectName,
        code: row.subjectCode,
      })
    }

    const attemptStatus: StudentAttemptStatus =
      row.attemptStatus ?? STUDENT_ATTEMPT_STATUS.NOT_STARTED
    summary.total += 1
    if (attemptStatus === STUDENT_ATTEMPT_STATUS.NOT_STARTED) summary.notStarted += 1
    else if (attemptStatus === STUDENT_ATTEMPT_STATUS.IN_PROGRESS) summary.inProgress += 1
    else if (attemptStatus === STUDENT_ATTEMPT_STATUS.SUBMITTED) summary.submitted += 1
    else if (attemptStatus === STUDENT_ATTEMPT_STATUS.GRADED) summary.graded += 1

    const qStat = questionStatsMap.get(row.id) ?? {
      total: 0,
      multipleChoice: 0,
      essay: 0,
      totalMaxScore: 0,
    }
    const availability = computeAvailability(row.openAt, row.dueAt, now)
    const canWork = availability === 'tersedia' && !isAttemptLocked(attemptStatus)
    const resultPublished = Boolean(row.resultPublishedAt)
    // Nilai HANYA dikirim ke siswa bila guru telah menerbitkan hasil penilaian
    const visibleTotalScore =
      resultPublished &&
      attemptStatus === STUDENT_ATTEMPT_STATUS.GRADED &&
      row.attemptTotalScore !== null
        ? Number(row.attemptTotalScore)
        : null

    return {
      id: row.id,
      title: row.title,
      instructions: row.instructions,
      classId: row.classId,
      className: row.className,
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      subjectCode: row.subjectCode,
      teacherName: row.teacherName,
      openAt: row.openAt ? row.openAt.toISOString() : null,
      dueAt: row.dueAt ? row.dueAt.toISOString() : null,
      publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
      questionCount: qStat.total,
      multipleChoiceCount: qStat.multipleChoice,
      essayCount: qStat.essay,
      totalMaxScore: Number(qStat.totalMaxScore.toFixed(2)),
      attemptStatus,
      answeredCount: row.attemptId ? (answeredCountMap.get(row.attemptId) ?? 0) : 0,
      startedAt: row.startedAt ? row.startedAt.toISOString() : null,
      submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
      availability,
      canWork,
      resultPublished,
      resultPublishedAt: row.resultPublishedAt ? row.resultPublishedAt.toISOString() : null,
      totalScore: visibleTotalScore,
    }
  })

  // Terapkan filter pencarian, status, dan mata pelajaran
  const normalizedSearch = params.search.trim().toLowerCase()
  const filtered = allItems.filter((item) => {
    if (params.status !== 'all' && item.attemptStatus !== params.status) return false
    if (params.subjectId !== 'all' && item.subjectId !== params.subjectId) return false
    if (normalizedSearch.length > 0) {
      const haystack =
        `${item.title} ${item.instructions ?? ''} ${item.subjectName} ${item.subjectCode} ${item.teacherName}`.toLowerCase()
      if (!haystack.includes(normalizedSearch)) return false
    }
    return true
  })

  // Urutkan sesuai parameter URL
  filtered.sort((a, b) => {
    const dir = params.sortDir === 'desc' ? -1 : 1
    if (params.sortBy === 'title') {
      return a.title.localeCompare(b.title, 'id') * dir
    }
    if (params.sortBy === 'publishedAt') {
      const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0
      const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0
      return (ta - tb) * dir
    }
    // Bawaan: urutkan menurut tenggat terdekat lebih dulu
    const da = a.dueAt ? Date.parse(a.dueAt) : Number.MAX_SAFE_INTEGER
    const dbTime = b.dueAt ? Date.parse(b.dueAt) : Number.MAX_SAFE_INTEGER
    return (da - dbTime) * dir
  })

  const totalCount = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalCount / params.pageSize))
  const safePage = Math.min(Math.max(1, params.page), totalPages)
  const start = (safePage - 1) * params.pageSize
  const pagedItems = filtered.slice(start, start + params.pageSize)

  return {
    ok: true,
    data: {
      activeAcademicYear: ctx.activeYear,
      studentProfile: {
        id: ctx.student.id,
        name: ctx.student.name,
        nisn: ctx.student.nisn,
        className: ctx.primaryClassName,
      },
      serverNow: now.toISOString(),
      subjects: Array.from(subjectMap.values()).sort((a, b) =>
        a.name.localeCompare(b.name, 'id'),
      ),
      summary,
      items: pagedItems,
      total: totalCount,
      page: safePage,
      pageSize: params.pageSize,
      totalPages,
    },
  }
}

// Helper internal untuk memverifikasi akses siswa ke satu tugas terbit milik kelasnya
async function loadAuthorizedStudentTask(assignmentId: string, user: AuthUser) {
  if (!isUuid(assignmentId)) {
    return {
      ok: false as const,
      status: 400 as const,
      code: 'INVALID_ID',
      message: 'ID tugas tidak valid.',
    }
  }

  const ctxResult = await resolveActiveStudentContext(user)
  if (!ctxResult.ok) return ctxResult
  const ctx = ctxResult.data

  if (!ctx) {
    return {
      ok: false as const,
      status: 404 as const,
      code: 'STUDENT_NOT_ENROLLED',
      message: 'Data kelas siswa pada tahun ajaran aktif belum ditemukan.',
    }
  }

  const db = getDb()
  const [task] = await db
    .select({
      id: onlineAssignments.id,
      title: onlineAssignments.title,
      instructions: onlineAssignments.instructions,
      status: onlineAssignments.status,
      openAt: onlineAssignments.openAt,
      dueAt: onlineAssignments.dueAt,
      resultPublishedAt: onlineAssignments.resultPublishedAt,
      classId: classes.id,
      className: classes.name,
      academicYearId: classes.academicYearId,
      subjectName: subjects.name,
      subjectCode: subjects.code,
      teacherName: users.name,
    })
    .from(onlineAssignments)
    .innerJoin(subjectAssignments, eq(onlineAssignments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(eq(onlineAssignments.id, assignmentId))
    .limit(1)

  // Tugas draft tidak pernah boleh diketahui keberadaannya oleh siswa
  if (!task || task.status !== ONLINE_ASSIGNMENT_STATUS.PUBLISHED) {
    return {
      ok: false as const,
      status: 404 as const,
      code: 'NOT_FOUND',
      message: 'Tugas tidak ditemukan atau belum diterbitkan.',
    }
  }

  if (task.academicYearId !== ctx.activeYear.id || !ctx.classIds.includes(task.classId)) {
    return {
      ok: false as const,
      status: 403 as const,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak membuka tugas milik kelas lain.',
    }
  }

  return { ok: true as const, data: { ctx, task } }
}

// GET /api/tugas-saya/:id — Memuat lembar kerja siswa.
// Nilai, skor per soal, catatan guru, kunci jawaban, dan pedoman penskoran HANYA diambil dan dikirim
// setelah guru menerbitkan hasil penilaian (task.resultPublishedAt !== null).
export async function getStudentAssignmentWorkspace(
  assignmentId: string,
  user: AuthUser,
): Promise<AssignmentServiceResult<StudentAssignmentWorkspaceDto>> {
  await ensureDatabaseBootstrapped()

  const authTask = await loadAuthorizedStudentTask(assignmentId, user)
  if (!authTask.ok) return authTask
  const { ctx, task } = authTask.data

  const db = getDb()
  const now = new Date()
  const availability = computeAvailability(task.openAt, task.dueAt, now)
  const isResultPublished = Boolean(task.resultPublishedAt)

  const [initialAttempt] = await db
    .select({
      id: studentAssignmentAttempts.id,
      status: studentAssignmentAttempts.status,
      startedAt: studentAssignmentAttempts.startedAt,
      submittedAt: studentAssignmentAttempts.submittedAt,
      updatedAt: studentAssignmentAttempts.updatedAt,
      ...(isResultPublished ? { totalScore: studentAssignmentAttempts.totalScore } : {}),
    })
    .from(studentAssignmentAttempts)
    .where(
      and(
        eq(studentAssignmentAttempts.assignmentId, task.id),
        eq(studentAssignmentAttempts.studentId, ctx.student.id),
      ),
    )
    .limit(1)

  let attempt = initialAttempt
  let passingGrade: number | null = null
  let attemptStatus: StudentAttemptStatus =
    attempt?.status ?? STUDENT_ATTEMPT_STATUS.NOT_STARTED

  // Pengaman: kunci jawaban & nilai HANYA boleh dilihat setelah hasil diterbitkan DAN siswa tidak bisa lagi mengubah jawaban
  const canViewPublishedResult =
    isResultPublished &&
    (isAttemptLocked(attemptStatus) || availability === 'lewat_tenggat')

  // Jika hasil sudah diterbitkan guru, pastikan soal PG milik siswa ini sudah terhitung otomatis
  if (canViewPublishedResult) {
    const gradingRule = await getAssignmentGradingRule()
    passingGrade = gradingRule.passingGrade

    if (attempt && attempt.status === STUDENT_ATTEMPT_STATUS.SUBMITTED) {
      await db.transaction(async (tx) => {
        await autoGradeMultipleChoiceInTx(tx, task.id, attempt!.id, gradingRule)
      })
      const [reloaded] = await db
        .select({
          id: studentAssignmentAttempts.id,
          status: studentAssignmentAttempts.status,
          startedAt: studentAssignmentAttempts.startedAt,
          submittedAt: studentAssignmentAttempts.submittedAt,
          updatedAt: studentAssignmentAttempts.updatedAt,
          totalScore: studentAssignmentAttempts.totalScore,
        })
        .from(studentAssignmentAttempts)
        .where(eq(studentAssignmentAttempts.id, attempt.id))
        .limit(1)
      if (reloaded) {
        attempt = reloaded
        attemptStatus = reloaded.status
      }
    }
  }

  // PENTING: Ketika hasil BELUM boleh dilihat, answerKey dan scoringRubric TIDAK PERNAH dipilih dari DB!
  const questionRows = canViewPublishedResult
    ? await db
        .select({
          id: onlineAssignmentQuestions.id,
          orderNumber: onlineAssignmentQuestions.orderNumber,
          questionType: onlineAssignmentQuestions.questionType,
          questionText: onlineAssignmentQuestions.questionText,
          options: onlineAssignmentQuestions.options,
          maxScore: onlineAssignmentQuestions.maxScore,
          answerKey: onlineAssignmentQuestions.answerKey,
          scoringRubric: onlineAssignmentQuestions.scoringRubric,
        })
        .from(onlineAssignmentQuestions)
        .where(eq(onlineAssignmentQuestions.assignmentId, task.id))
        .orderBy(asc(onlineAssignmentQuestions.orderNumber))
    : await db
        .select({
          id: onlineAssignmentQuestions.id,
          orderNumber: onlineAssignmentQuestions.orderNumber,
          questionType: onlineAssignmentQuestions.questionType,
          questionText: onlineAssignmentQuestions.questionText,
          options: onlineAssignmentQuestions.options,
          maxScore: onlineAssignmentQuestions.maxScore,
        })
        .from(onlineAssignmentQuestions)
        .where(eq(onlineAssignmentQuestions.assignmentId, task.id))
        .orderBy(asc(onlineAssignmentQuestions.orderNumber))

  const answerMap = new Map<
    string,
    {
      selectedOption: MultipleChoiceOptionLabel | null
      answerText: string | null
      updatedAt: Date
      awardedScore?: number | null
      teacherNotes?: string | null
    }
  >()
  let lastSavedAt: Date | null = attempt?.updatedAt ?? null
  let earnedPointsSum = 0
  let hasAnyAwardedScore = false

  if (attempt) {
    if (canViewPublishedResult) {
      const savedAnswers = await db
        .select({
          questionId: studentAssignmentAnswers.questionId,
          selectedOption: studentAssignmentAnswers.selectedOption,
          answerText: studentAssignmentAnswers.answerText,
          score: studentAssignmentAnswers.score,
          teacherNotes: studentAssignmentAnswers.teacherNotes,
          updatedAt: studentAssignmentAnswers.updatedAt,
        })
        .from(studentAssignmentAnswers)
        .where(eq(studentAssignmentAnswers.attemptId, attempt.id))

      for (const ans of savedAnswers) {
        const numericScore = ans.score !== null ? Number(ans.score) : null
        if (numericScore !== null && Number.isFinite(numericScore)) {
          earnedPointsSum += numericScore
          hasAnyAwardedScore = true
        }
        answerMap.set(ans.questionId, {
          selectedOption: normalizeSelectedOption(ans.selectedOption),
          answerText: ans.answerText,
          updatedAt: ans.updatedAt,
          awardedScore: numericScore,
          teacherNotes: ans.teacherNotes,
        })
        if (!lastSavedAt || ans.updatedAt.getTime() > lastSavedAt.getTime()) {
          lastSavedAt = ans.updatedAt
        }
      }
    } else {
      // PENTING: Hanya memilih jawaban siswa — kolom score dan teacherNotes TIDAK PERNAH diambil!
      const savedAnswers = await db
        .select({
          questionId: studentAssignmentAnswers.questionId,
          selectedOption: studentAssignmentAnswers.selectedOption,
          answerText: studentAssignmentAnswers.answerText,
          updatedAt: studentAssignmentAnswers.updatedAt,
        })
        .from(studentAssignmentAnswers)
        .where(eq(studentAssignmentAnswers.attemptId, attempt.id))

      for (const ans of savedAnswers) {
        answerMap.set(ans.questionId, {
          selectedOption: normalizeSelectedOption(ans.selectedOption),
          answerText: ans.answerText,
          updatedAt: ans.updatedAt,
        })
        if (!lastSavedAt || ans.updatedAt.getTime() > lastSavedAt.getTime()) {
          lastSavedAt = ans.updatedAt
        }
      }
    }
  }

  const totalMaxScore = Number(
    questionRows.reduce((sum, q) => sum + Number(q.maxScore), 0).toFixed(2),
  )

  // Jangan kirim isi soal sebelum waktu buka (berdasarkan jam server)
  const questions: StudentAssignmentQuestionDto[] =
    availability === 'belum_dibuka'
      ? []
      : questionRows.map((q) => {
          const saved = answerMap.get(q.id)
          const base: StudentAssignmentQuestionDto = {
            id: q.id,
            orderNumber: q.orderNumber,
            questionType: q.questionType,
            questionText: q.questionText,
            options: normalizeQuestionOptions(q.options),
            maxScore: Number(q.maxScore),
            selectedOption: saved?.selectedOption ?? null,
            answerText: saved?.answerText ?? null,
          }
          if (canViewPublishedResult) {
            const withKey = q as typeof q & {
              answerKey?: string | null
              scoringRubric?: string | null
            }
            base.answerKey = withKey.answerKey ?? null
            base.scoringRubric = withKey.scoringRubric ?? null
            base.awardedScore = saved?.awardedScore ?? null
            base.teacherNotes = saved?.teacherNotes ?? null
          }
          return base
        })

  const answeredCount = questions.filter((q) =>
    isAnswerFilled(q.questionType, q.selectedOption, q.answerText),
  ).length

  const canEdit = availability === 'tersedia' && !isAttemptLocked(attemptStatus)
  const rawTotalScore =
    canViewPublishedResult && attempt && 'totalScore' in attempt && attempt.totalScore !== null
      ? Number(attempt.totalScore)
      : null

  return {
    ok: true,
    data: {
      id: task.id,
      title: task.title,
      instructions: task.instructions,
      className: task.className,
      subjectName: task.subjectName,
      subjectCode: task.subjectCode,
      teacherName: task.teacherName,
      openAt: task.openAt ? task.openAt.toISOString() : null,
      dueAt: task.dueAt ? task.dueAt.toISOString() : null,
      serverNow: now.toISOString(),
      availability,
      attemptStatus,
      startedAt: attempt?.startedAt ? attempt.startedAt.toISOString() : null,
      submittedAt: attempt?.submittedAt ? attempt.submittedAt.toISOString() : null,
      lastSavedAt: lastSavedAt ? lastSavedAt.toISOString() : null,
      canEdit,
      questionCount: questionRows.length,
      answeredCount,
      totalMaxScore,
      resultPublished: canViewPublishedResult,
      resultPublishedAt:
        canViewPublishedResult && task.resultPublishedAt
          ? task.resultPublishedAt.toISOString()
          : null,
      totalScore:
        canViewPublishedResult && attemptStatus === STUDENT_ATTEMPT_STATUS.GRADED
          ? rawTotalScore
          : null,
      earnedPoints:
        canViewPublishedResult && hasAnyAwardedScore ? Number(earnedPointsSum.toFixed(2)) : null,
      passingGrade: canViewPublishedResult ? passingGrade : null,
      questions,
    },
  }
}

// POST /api/tugas-saya/:id/mulai — Menandai siswa mulai mengerjakan (idempoten, 1 baris per siswa per tugas)
export async function startStudentAssignment(
  assignmentId: string,
  user: AuthUser,
): Promise<AssignmentServiceResult<StudentAssignmentWorkspaceDto>> {
  await ensureDatabaseBootstrapped()

  const authTask = await loadAuthorizedStudentTask(assignmentId, user)
  if (!authTask.ok) return authTask
  const { ctx, task } = authTask.data

  const now = new Date()
  const availability = computeAvailability(task.openAt, task.dueAt, now)

  if (availability === 'belum_dibuka') {
    return {
      ok: false,
      status: 403,
      code: 'ASSIGNMENT_NOT_OPEN_YET',
      message: 'Tugas ini belum dibuka sesuai jadwal yang ditetapkan guru.',
    }
  }

  if (availability === 'lewat_tenggat') {
    return {
      ok: false,
      status: 409,
      code: 'ASSIGNMENT_PAST_DUE',
      message: 'Tenggat pengerjaan tugas ini sudah berakhir.',
    }
  }

  const db = getDb()
  const result = await db.transaction(async (tx) => {
    await tx
      .insert(studentAssignmentAttempts)
      .values({
        assignmentId: task.id,
        studentId: ctx.student.id,
        status: STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({
        target: [studentAssignmentAttempts.assignmentId, studentAssignmentAttempts.studentId],
      })

    // Pembaruan atomik agar tidak pernah menimpa status 'dikumpulkan' / 'sudah_dinilai' jika ada permintaan bersamaan
    const [activeAttempt] = await tx
      .update(studentAssignmentAttempts)
      .set({
        status: STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
        startedAt: sql`coalesce(${studentAssignmentAttempts.startedAt}, ${now})`,
        updatedAt: now,
      })
      .where(
        and(
          eq(studentAssignmentAttempts.assignmentId, task.id),
          eq(studentAssignmentAttempts.studentId, ctx.student.id),
          inArray(studentAssignmentAttempts.status, [
            STUDENT_ATTEMPT_STATUS.NOT_STARTED,
            STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
          ]),
        ),
      )
      .returning({
        id: studentAssignmentAttempts.id,
      })

    if (!activeAttempt) {
      return {
        ok: false as const,
        status: 409 as const,
        code: 'ALREADY_SUBMITTED',
        message: 'Tugas ini sudah Anda kumpulkan dan tidak dapat dikerjakan ulang.',
      }
    }

    return { ok: true as const }
  })

  if (!result.ok) return result
  return getStudentAssignmentWorkspace(assignmentId, user)
}

// PUT /api/tugas-saya/:id/draft — Simpan sementara jawaban siswa (otomatis berkala & tombol Simpan Draft)
export async function saveStudentAssignmentDraft(
  assignmentId: string,
  payload: StudentAssignmentDraftPayload,
  user: AuthUser,
): Promise<AssignmentServiceResult<StudentAssignmentDraftResponse>> {
  await ensureDatabaseBootstrapped()

  const authTask = await loadAuthorizedStudentTask(assignmentId, user)
  if (!authTask.ok) return authTask
  const { ctx, task } = authTask.data

  const now = new Date()
  const availability = computeAvailability(task.openAt, task.dueAt, now)

  if (availability === 'belum_dibuka') {
    return {
      ok: false,
      status: 403,
      code: 'ASSIGNMENT_NOT_OPEN_YET',
      message: 'Tugas belum dibuka, jawaban belum dapat disimpan.',
    }
  }

  if (availability === 'lewat_tenggat') {
    return {
      ok: false,
      status: 409,
      code: 'ASSIGNMENT_PAST_DUE',
      message: 'Tenggat pengumpulan sudah berakhir. Jawaban tidak dapat diubah lagi.',
    }
  }

  const db = getDb()
  const questionRows = await db
    .select({
      id: onlineAssignmentQuestions.id,
      questionType: onlineAssignmentQuestions.questionType,
      options: onlineAssignmentQuestions.options,
    })
    .from(onlineAssignmentQuestions)
    .where(eq(onlineAssignmentQuestions.assignmentId, task.id))

  const questionMap = new Map(
    questionRows.map((q) => [
      q.id,
      {
        id: q.id,
        questionType: q.questionType,
        options: normalizeQuestionOptions(q.options),
      },
    ]),
  )

  const validated = validateAnswersAgainstQuestions(payload.answers, questionMap)
  if (!validated.ok) return validated

  return db.transaction(async (tx) => {
    await tx
      .insert(studentAssignmentAttempts)
      .values({
        assignmentId: task.id,
        studentId: ctx.student.id,
        status: STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({
        target: [studentAssignmentAttempts.assignmentId, studentAssignmentAttempts.studentId],
      })

    // Kunci baris atomik: hanya izinkan simpan draft bila status masih 'belum_mulai' atau 'sedang_dikerjakan'
    // Mencegah permintaan simpan otomatis yang berjalan bersamaan menimpa tugas yang baru saja dikumpulkan
    const [attempt] = await tx
      .update(studentAssignmentAttempts)
      .set({
        status: STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
        startedAt: sql`coalesce(${studentAssignmentAttempts.startedAt}, ${now})`,
        updatedAt: now,
      })
      .where(
        and(
          eq(studentAssignmentAttempts.assignmentId, task.id),
          eq(studentAssignmentAttempts.studentId, ctx.student.id),
          inArray(studentAssignmentAttempts.status, [
            STUDENT_ATTEMPT_STATUS.NOT_STARTED,
            STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
          ]),
        ),
      )
      .returning({
        id: studentAssignmentAttempts.id,
        startedAt: studentAssignmentAttempts.startedAt,
      })

    if (!attempt) {
      return {
        ok: false as const,
        status: 409 as const,
        code: 'ALREADY_SUBMITTED',
        message: 'Tugas sudah dikumpulkan. Jawaban tidak dapat diubah lagi.',
      }
    }

    const effectiveStartedAt = attempt.startedAt ?? now

    for (const ans of validated.normalized) {
      await tx
        .insert(studentAssignmentAnswers)
        .values({
          attemptId: attempt.id,
          questionId: ans.questionId,
          selectedOption: ans.selectedOption,
          answerText: ans.answerText,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [studentAssignmentAnswers.attemptId, studentAssignmentAnswers.questionId],
          set: {
            selectedOption: ans.selectedOption,
            answerText: ans.answerText,
            updatedAt: now,
          },
        })
    }

    const [{ answered }] = await tx
      .select({
        answered: sql<number>`count(*) filter (where (${studentAssignmentAnswers.selectedOption} is not null and btrim(${studentAssignmentAnswers.selectedOption}) <> '') or (${studentAssignmentAnswers.answerText} is not null and btrim(${studentAssignmentAnswers.answerText}) <> ''))::int`,
      })
      .from(studentAssignmentAnswers)
      .where(eq(studentAssignmentAnswers.attemptId, attempt.id))

    return {
      ok: true as const,
      data: {
        assignmentId: task.id,
        attemptStatus: STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
        startedAt: effectiveStartedAt.toISOString(),
        lastSavedAt: now.toISOString(),
        answeredCount: Number(answered ?? 0),
        serverNow: now.toISOString(),
      },
    }
  })
}

// POST /api/tugas-saya/:id/kumpulkan — Kumpulkan tugas (1 kali, atomik, anti duplikasi, cek tenggat server)
export async function submitStudentAssignment(
  assignmentId: string,
  payload: StudentAssignmentSubmitPayload,
  user: AuthUser,
): Promise<AssignmentServiceResult<StudentAssignmentSubmitResponse>> {
  await ensureDatabaseBootstrapped()

  const authTask = await loadAuthorizedStudentTask(assignmentId, user)
  if (!authTask.ok) return authTask
  const { ctx, task } = authTask.data

  const now = new Date()
  const availability = computeAvailability(task.openAt, task.dueAt, now)

  if (availability === 'belum_dibuka') {
    return {
      ok: false,
      status: 403,
      code: 'ASSIGNMENT_NOT_OPEN_YET',
      message: 'Tugas belum dibuka sehingga belum dapat dikumpulkan.',
    }
  }

  if (availability === 'lewat_tenggat') {
    return {
      ok: false,
      status: 409,
      code: 'ASSIGNMENT_PAST_DUE',
      message: 'Tenggat pengumpulan sudah berakhir. Tugas tidak menerima pengumpulan terlambat.',
    }
  }

  const db = getDb()
  const questionRows = await db
    .select({
      id: onlineAssignmentQuestions.id,
      questionType: onlineAssignmentQuestions.questionType,
      options: onlineAssignmentQuestions.options,
    })
    .from(onlineAssignmentQuestions)
    .where(eq(onlineAssignmentQuestions.assignmentId, task.id))

  const questionMap = new Map(
    questionRows.map((q) => [
      q.id,
      {
        id: q.id,
        questionType: q.questionType,
        options: normalizeQuestionOptions(q.options),
      },
    ]),
  )

  const incomingAnswers = payload.answers ?? []
  const validated = validateAnswersAgainstQuestions(incomingAnswers, questionMap)
  if (!validated.ok) return validated

  const gradingRule = await getAssignmentGradingRule()

  return db.transaction(async (tx) => {
    // Pastikan baris pengerjaan unik untuk (tugas_id, siswa_id) tersedia
    await tx
      .insert(studentAssignmentAttempts)
      .values({
        assignmentId: task.id,
        studentId: ctx.student.id,
        status: STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing({
        target: [studentAssignmentAttempts.assignmentId, studentAssignmentAttempts.studentId],
      })

    // Transisi status atomik: hanya 1 permintaan yang bisa mengubah status ke 'dikumpulkan'
    const [lockedAttempt] = await tx
      .update(studentAssignmentAttempts)
      .set({
        status: STUDENT_ATTEMPT_STATUS.SUBMITTED,
        startedAt: sql`coalesce(${studentAssignmentAttempts.startedAt}, ${now})`,
        submittedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(studentAssignmentAttempts.assignmentId, task.id),
          eq(studentAssignmentAttempts.studentId, ctx.student.id),
          inArray(studentAssignmentAttempts.status, [
            STUDENT_ATTEMPT_STATUS.NOT_STARTED,
            STUDENT_ATTEMPT_STATUS.IN_PROGRESS,
          ]),
        ),
      )
      .returning({
        id: studentAssignmentAttempts.id,
        submittedAt: studentAssignmentAttempts.submittedAt,
      })

    if (!lockedAttempt) {
      return {
        ok: false as const,
        status: 409 as const,
        code: 'ALREADY_SUBMITTED',
        message: 'Tugas ini sudah pernah Anda kumpulkan sebelumnya.',
      }
    }

    // Simpan seluruh jawaban terakhir secara atomik di dalam transaksi yang sama
    for (const ans of validated.normalized) {
      await tx
        .insert(studentAssignmentAnswers)
        .values({
          attemptId: lockedAttempt.id,
          questionId: ans.questionId,
          selectedOption: ans.selectedOption,
          answerText: ans.answerText,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [studentAssignmentAnswers.attemptId, studentAssignmentAnswers.questionId],
          set: {
            selectedOption: ans.selectedOption,
            answerText: ans.answerText,
            updatedAt: now,
          },
        })
    }

    // Penilaian otomatis soal Pilihan Ganda di server (nilai & kunci TETAP tidak dikirim ke siswa)
    const autoGradeResult = await autoGradeMultipleChoiceInTx(
      tx,
      task.id,
      lockedAttempt.id,
      gradingRule,
    )

    const [{ answered }] = await tx
      .select({
        answered: sql<number>`count(*) filter (where (${studentAssignmentAnswers.selectedOption} is not null and btrim(${studentAssignmentAnswers.selectedOption}) <> '') or (${studentAssignmentAnswers.answerText} is not null and btrim(${studentAssignmentAnswers.answerText}) <> ''))::int`,
      })
      .from(studentAssignmentAnswers)
      .where(eq(studentAssignmentAnswers.attemptId, lockedAttempt.id))

    return {
      ok: true as const,
      data: {
        assignmentId: task.id,
        attemptStatus: autoGradeResult.status,
        submittedAt: (lockedAttempt.submittedAt ?? now).toISOString(),
        answeredCount: Number(answered ?? 0),
        questionCount: questionRows.length,
        serverNow: now.toISOString(),
      },
    }
  })
}
