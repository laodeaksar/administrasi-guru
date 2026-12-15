import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  assessmentCategories,
  assessments,
  classes,
  classMembers,
  onlineAssignmentQuestions,
  onlineAssignments,
  schoolSettings,
  studentAssignmentAnswers,
  studentAssignmentAttempts,
  studentScores,
  students,
  subjectAssignments,
  subjects,
  users,
} from '@/server/db/schema'
import {
  calculateRemedialFinalScore,
  isScoreInRange,
  roundScore,
} from '@/server/modules/assessment/service'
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
  AssignmentSubmissionsSearchParams,
  GradeAttemptPayload,
  SyncAssessmentScoresPayload,
} from '@/shared/schemas/assignment'
import type {
  AssignmentAttemptDetailDto,
  AssignmentAttemptQuestionAnswerDto,
  AssignmentGradingRuleDto,
  AssignmentSubmissionRowDto,
  AssignmentSubmissionsResponse,
  OnlineAssignmentDetailDto,
  OnlineAssignmentListItemDto,
  OnlineAssignmentQuestionOptionDto,
  SyncAssessmentScoreConflictDto,
  SyncAssessmentScoresResponse,
} from '@/shared/types/assignment'
import type { AuthUser } from '@/shared/types/auth'
import type { RemedialRule } from '@/shared/types/settings'
import { isUuid } from '@/shared/utils/uuid'
import { getOnlineAssignmentDetail } from './service'

// Layanan bisnis Penilaian Tugas Online (Tahap 4 — Tahap C):
// 1. Penilaian otomatis soal Pilihan Ganda di server (membandingkan pilihan siswa dengan kunci).
// 2. Penilaian manual soal Uraian oleh guru pengampu (0 <= skor <= skor maksimal soal + catatan).
// 3. Perhitungan nilai akhir tugas dalam rentang pengaturan Admin (/pengaturan/penilaian).
// 4. Pengiriman nilai ke asesmen terhubung (nilai_siswa.nilai_awal) tanpa menimpa nilai manual tanpa konfirmasi.
// 5. Terbit/sembunyikan hasil penilaian agar siswa baru melihat nilai & kunci jawaban setelah diterbitkan.
// 6. Isolasi hak akses ketat di server: Guru pengampu kelola penuh; Wali Kelas (kelas perwalian),
//    Kepala Sekolah, dan Admin hanya membaca; Siswa ditolak 403.

export type GradingServiceResult<T> =
  | { ok: true; data: T }
  | {
      ok: false
      status: 400 | 403 | 404 | 409
      code: string
      message: string
      conflicts?: SyncAssessmentScoreConflictDto[]
    }

export interface FullGradingRule extends AssignmentGradingRuleDto {
  remedialRule: RemedialRule | null
  remedialMaxScore: number | null
}

function toNumberOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function formatDecimal(value: number): string {
  return roundScore(value).toFixed(2)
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

// Mengambil aturan penilaian sekolah dari /pengaturan/penilaian (tanpa mengarang nilai bawaan)
export async function getAssignmentGradingRule(): Promise<FullGradingRule> {
  const db = getDb()
  const [settings] = await db
    .select({
      minScore: schoolSettings.minScore,
      maxScore: schoolSettings.maxScore,
      passingGrade: schoolSettings.passingGrade,
      remedialRule: schoolSettings.remedialRule,
      remedialMaxScore: schoolSettings.remedialMaxScore,
    })
    .from(schoolSettings)
    .where(eq(schoolSettings.id, 1))
    .limit(1)

  const minScore = toNumberOrNull(settings?.minScore)
  const maxScore = toNumberOrNull(settings?.maxScore)
  const passingGrade = toNumberOrNull(settings?.passingGrade)
  const remedialRule = settings?.remedialRule ?? null
  const remedialMaxScore = toNumberOrNull(settings?.remedialMaxScore)

  const configured =
    minScore !== null &&
    maxScore !== null &&
    passingGrade !== null &&
    remedialRule !== null &&
    (remedialRule !== 'batas_maksimal' || remedialMaxScore !== null)

  return {
    configured,
    minScore,
    maxScore,
    passingGrade,
    remedialRule,
    remedialMaxScore,
  }
}

// Menghitung nilai akhir tugas dalam rentang [minScore, maxScore] yang diatur Admin
export function computeScaledTaskScore(
  earnedPoints: number,
  totalMaxScore: number,
  minScore: number,
  maxScore: number,
): number {
  if (!Number.isFinite(totalMaxScore) || totalMaxScore <= 0) {
    return roundScore(minScore)
  }
  const safeRatio = Math.max(0, Math.min(1, earnedPoints / totalMaxScore))
  const raw = minScore + safeRatio * (maxScore - minScore)
  const rounded = roundScore(raw)
  return Math.max(minScore, Math.min(maxScore, rounded))
}

type DbClient = ReturnType<typeof getDb>
type DbTransaction = Parameters<Parameters<DbClient['transaction']>[0]>[0]

// Menilai otomatis seluruh soal Pilihan Ganda di server untuk satu pengerjaan yang sudah dikumpulkan.
// Jika tugas tidak memiliki soal uraian (atau semua soal sudah dinilai) dan aturan penilaian sudah diatur,
// nilai akhir tugas langsung dihitung dan status diubah menjadi 'sudah_dinilai'.
export async function autoGradeMultipleChoiceInTx(
  tx: DbTransaction,
  assignmentId: string,
  attemptId: string,
  gradingRule: FullGradingRule,
): Promise<{
  status: 'dikumpulkan' | 'sudah_dinilai'
  totalScore: number | null
  earnedPoints: number
}> {
  const now = new Date()

  const questions = await tx
    .select({
      id: onlineAssignmentQuestions.id,
      questionType: onlineAssignmentQuestions.questionType,
      answerKey: onlineAssignmentQuestions.answerKey,
      maxScore: onlineAssignmentQuestions.maxScore,
    })
    .from(onlineAssignmentQuestions)
    .where(eq(onlineAssignmentQuestions.assignmentId, assignmentId))

  const existingAnswers = await tx
    .select({
      questionId: studentAssignmentAnswers.questionId,
      selectedOption: studentAssignmentAnswers.selectedOption,
      answerText: studentAssignmentAnswers.answerText,
      score: studentAssignmentAnswers.score,
      teacherNotes: studentAssignmentAnswers.teacherNotes,
    })
    .from(studentAssignmentAnswers)
    .where(eq(studentAssignmentAnswers.attemptId, attemptId))

  const answerMap = new Map(existingAnswers.map((a) => [a.questionId, a]))

  let totalMaxScore = 0
  let earnedPoints = 0
  let allQuestionsScored = questions.length > 0

  for (const q of questions) {
    const maxScoreNum = Number(q.maxScore)
    totalMaxScore += maxScoreNum
    const existing = answerMap.get(q.id)

    if (q.questionType === 'pilihan_ganda') {
      const expectedKey = q.answerKey.trim().toUpperCase()
      const selected = existing?.selectedOption?.trim().toUpperCase() ?? null
      const autoScore = selected && selected === expectedKey ? maxScoreNum : 0
      earnedPoints += autoScore

      const existingScoreNum = toNumberOrNull(existing?.score)
      if (!existing || existingScoreNum === null || Math.abs(existingScoreNum - autoScore) >= 0.01) {
        await tx
          .insert(studentAssignmentAnswers)
          .values({
            attemptId,
            questionId: q.id,
            selectedOption: existing?.selectedOption ?? null,
            answerText: null,
            score: formatDecimal(autoScore),
            teacherNotes: existing?.teacherNotes ?? null,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [studentAssignmentAnswers.attemptId, studentAssignmentAnswers.questionId],
            set: {
              score: formatDecimal(autoScore),
              updatedAt: now,
            },
          })
      }
    } else {
      const essayScore = toNumberOrNull(existing?.score)
      if (essayScore === null) {
        allQuestionsScored = false
      } else {
        earnedPoints += essayScore
      }
    }
  }

  earnedPoints = roundScore(earnedPoints)
  totalMaxScore = roundScore(totalMaxScore)

  if (
    allQuestionsScored &&
    gradingRule.configured &&
    gradingRule.minScore !== null &&
    gradingRule.maxScore !== null
  ) {
    const scaledScore = computeScaledTaskScore(
      earnedPoints,
      totalMaxScore,
      gradingRule.minScore,
      gradingRule.maxScore,
    )

    await tx
      .update(studentAssignmentAttempts)
      .set({
        status: STUDENT_ATTEMPT_STATUS.GRADED,
        totalScore: formatDecimal(scaledScore),
        updatedAt: now,
      })
      .where(eq(studentAssignmentAttempts.id, attemptId))

    return {
      status: STUDENT_ATTEMPT_STATUS.GRADED,
      totalScore: scaledScore,
      earnedPoints,
    }
  }

  return {
    status: STUDENT_ATTEMPT_STATUS.SUBMITTED,
    totalScore: null,
    earnedPoints,
  }
}

interface AuthorizedGradingAssignment {
  row: {
    id: string
    subjectAssignmentId: string
    classId: string
    className: string
    gradeLevel: string
    homeroomTeacherId: string | null
    subjectId: string
    subjectName: string
    subjectCode: string
    teacherId: string
    teacherName: string
    assessmentId: string | null
    assessmentTitle: string | null
    title: string
    instructions: string | null
    status: 'draft' | 'terbit'
    openAt: Date | null
    dueAt: Date | null
    publishedAt: Date | null
    resultPublishedAt: Date | null
    createdAt: Date
    updatedAt: Date
  }
  canManage: boolean
  isHomeroomReadOnly: boolean
}

// Memverifikasi hak akses peran pada halaman penilaian & hasil tugas:
// - Guru pengampu: kelola penuh (canManage = true)
// - Wali Kelas kelas terkait: baca-saja (canManage = false, isHomeroomReadOnly = true)
// - Kepala Sekolah & Admin: baca-saja (canManage = false)
// - Siswa & guru mapel lain: ditolak 403
async function loadAuthorizedGradingAssignment(
  assignmentId: string,
  user: AuthUser,
): Promise<GradingServiceResult<AuthorizedGradingAssignment>> {
  if (
    user.role !== USER_ROLES.TEACHER &&
    user.role !== USER_ROLES.HEADMASTER &&
    user.role !== USER_ROLES.ADMIN
  ) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki akses ke halaman pengerjaan dan penilaian tugas.',
    }
  }

  if (!isUuid(assignmentId)) {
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
    .where(eq(onlineAssignments.id, assignmentId))
    .limit(1)

  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Tugas tidak ditemukan.',
    }
  }

  if (user.role === USER_ROLES.HEADMASTER || user.role === USER_ROLES.ADMIN) {
    return {
      ok: true,
      data: { row, canManage: false, isHomeroomReadOnly: false },
    }
  }

  if (row.teacherId === user.id) {
    return {
      ok: true,
      data: { row, canManage: true, isHomeroomReadOnly: false },
    }
  }

  if (row.homeroomTeacherId && row.homeroomTeacherId === user.id) {
    return {
      ok: true,
      data: { row, canManage: false, isHomeroomReadOnly: true },
    }
  }

  return {
    ok: false,
    status: 403,
    code: 'FORBIDDEN',
    message: 'Anda hanya dapat melihat penilaian tugas yang Anda ampu atau pada kelas perwalian Anda.',
  }
}

// Memastikan seluruh pengerjaan berstatus 'dikumpulkan' yang belum terisi skor PG sudah dinilai otomatis
async function ensureSubmittedAttemptsAutoGraded(
  assignmentId: string,
  gradingRule: FullGradingRule,
): Promise<void> {
  const db = getDb()
  const submittedAttempts = await db
    .select({
      id: studentAssignmentAttempts.id,
      status: studentAssignmentAttempts.status,
      totalScore: studentAssignmentAttempts.totalScore,
    })
    .from(studentAssignmentAttempts)
    .where(
      and(
        eq(studentAssignmentAttempts.assignmentId, assignmentId),
        inArray(studentAssignmentAttempts.status, [
          STUDENT_ATTEMPT_STATUS.SUBMITTED,
          STUDENT_ATTEMPT_STATUS.GRADED,
        ]),
      ),
    )

  if (submittedAttempts.length === 0) return

  const questions = await db
    .select({
      id: onlineAssignmentQuestions.id,
      questionType: onlineAssignmentQuestions.questionType,
    })
    .from(onlineAssignmentQuestions)
    .where(eq(onlineAssignmentQuestions.assignmentId, assignmentId))

  const pgQuestionIds = questions
    .filter((q) => q.questionType === 'pilihan_ganda')
    .map((q) => q.id)
  const essayCount = questions.length - pgQuestionIds.length

  const attemptIds = submittedAttempts.map((a) => a.id)
  const scoredPgCounts = new Map<string, number>()

  if (pgQuestionIds.length > 0) {
    const rows = await db
      .select({
        attemptId: studentAssignmentAnswers.attemptId,
        scoredPg: sql<number>`count(*) filter (where ${studentAssignmentAnswers.score} is not null)::int`,
      })
      .from(studentAssignmentAnswers)
      .where(
        and(
          inArray(studentAssignmentAnswers.attemptId, attemptIds),
          inArray(studentAssignmentAnswers.questionId, pgQuestionIds),
        ),
      )
      .groupBy(studentAssignmentAnswers.attemptId)

    for (const r of rows) {
      scoredPgCounts.set(r.attemptId, Number(r.scoredPg ?? 0))
    }
  }

  const attemptsToBackfill = submittedAttempts.filter((attempt) => {
    const scoredPg = scoredPgCounts.get(attempt.id) ?? 0
    const missingPgScore = pgQuestionIds.length > 0 && scoredPg < pgQuestionIds.length
    const missingFinalForPgOnly =
      essayCount === 0 &&
      gradingRule.configured &&
      (attempt.status !== STUDENT_ATTEMPT_STATUS.GRADED || attempt.totalScore === null)
    return missingPgScore || missingFinalForPgOnly
  })

  if (attemptsToBackfill.length === 0) return

  await db.transaction(async (tx) => {
    for (const attempt of attemptsToBackfill) {
      await autoGradeMultipleChoiceInTx(tx, assignmentId, attempt.id, gradingRule)
    }
  })
}

const STATUS_SORT_ORDER: Record<StudentAttemptStatus, number> = {
  belum_mulai: 0,
  sedang_dikerjakan: 1,
  dikumpulkan: 2,
  sudah_dinilai: 3,
}

// GET /api/tugas/:id/pengerjaan — Daftar seluruh siswa kelas beserta status pengerjaan, nilai, & sinkronisasi asesmen
export async function getAssignmentSubmissions(
  assignmentId: string,
  params: AssignmentSubmissionsSearchParams,
  user: AuthUser,
): Promise<GradingServiceResult<AssignmentSubmissionsResponse>> {
  await ensureDatabaseBootstrapped()

  const auth = await loadAuthorizedGradingAssignment(assignmentId, user)
  if (!auth.ok) return auth
  const { row, canManage, isHomeroomReadOnly } = auth.data

  const gradingRule = await getAssignmentGradingRule()
  await ensureSubmittedAttemptsAutoGraded(row.id, gradingRule)

  const db = getDb()

  // Ambil daftar soal tugas untuk statistik jumlah PG/Uraian & skor maksimal
  const questions = await db
    .select({
      id: onlineAssignmentQuestions.id,
      questionType: onlineAssignmentQuestions.questionType,
      maxScore: onlineAssignmentQuestions.maxScore,
    })
    .from(onlineAssignmentQuestions)
    .where(eq(onlineAssignmentQuestions.assignmentId, row.id))

  const multipleChoiceCount = questions.filter((q) => q.questionType === 'pilihan_ganda').length
  const essayQuestionIds = new Set(
    questions.filter((q) => q.questionType === 'uraian').map((q) => q.id),
  )
  const essayCount = essayQuestionIds.size
  const totalMaxScore = roundScore(questions.reduce((acc, q) => acc + Number(q.maxScore), 0))

  // Ambil seluruh siswa yang terdaftar di kelas tugas ini (agar siswa belum mengumpulkan terlihat jelas)
  const enrolledStudents = await db
    .select({
      studentId: students.id,
      nisn: students.nisn,
      studentName: students.name,
    })
    .from(classMembers)
    .innerJoin(students, eq(classMembers.studentId, students.id))
    .where(eq(classMembers.classId, row.classId))
    .orderBy(asc(students.name))

  // Ambil seluruh pengerjaan tugas siswa pada tugas ini
  const attempts = await db
    .select({
      id: studentAssignmentAttempts.id,
      studentId: studentAssignmentAttempts.studentId,
      status: studentAssignmentAttempts.status,
      startedAt: studentAssignmentAttempts.startedAt,
      submittedAt: studentAssignmentAttempts.submittedAt,
      totalScore: studentAssignmentAttempts.totalScore,
    })
    .from(studentAssignmentAttempts)
    .where(eq(studentAssignmentAttempts.assignmentId, row.id))

  const attemptByStudentId = new Map(attempts.map((a) => [a.studentId, a]))
  const attemptIds = attempts.map((a) => a.id)

  // Ambil statistik jawaban & poin per pengerjaan
  const answerStatsByAttemptId = new Map<
    string,
    { answeredCount: number; gradedEssayCount: number; earnedPoints: number; hasAnyScore: boolean }
  >()

  if (attemptIds.length > 0) {
    const answerRows = await db
      .select({
        attemptId: studentAssignmentAnswers.attemptId,
        questionId: studentAssignmentAnswers.questionId,
        selectedOption: studentAssignmentAnswers.selectedOption,
        answerText: studentAssignmentAnswers.answerText,
        score: studentAssignmentAnswers.score,
      })
      .from(studentAssignmentAnswers)
      .where(inArray(studentAssignmentAnswers.attemptId, attemptIds))

    for (const ans of answerRows) {
      const current = answerStatsByAttemptId.get(ans.attemptId) ?? {
        answeredCount: 0,
        gradedEssayCount: 0,
        earnedPoints: 0,
        hasAnyScore: false,
      }

      const filled =
        (ans.selectedOption !== null && ans.selectedOption.trim().length > 0) ||
        (ans.answerText !== null && ans.answerText.trim().length > 0)
      if (filled) {
        current.answeredCount += 1
      }

      const scoreNum = toNumberOrNull(ans.score)
      if (scoreNum !== null) {
        current.hasAnyScore = true
        current.earnedPoints = roundScore(current.earnedPoints + scoreNum)
        if (essayQuestionIds.has(ans.questionId)) {
          current.gradedEssayCount += 1
        }
      }

      answerStatsByAttemptId.set(ans.attemptId, current)
    }
  }

  // Jika tugas terhubung ke asesmen, ambil nilai_siswa yang sudah ada untuk mendeteksi konflik nilai manual
  const existingScoreMap = new Map<
    string,
    { initialScore: number; finalScore: number }
  >()
  if (row.assessmentId) {
    const existingRows = await db
      .select({
        studentId: studentScores.studentId,
        initialScore: studentScores.initialScore,
        finalScore: studentScores.finalScore,
      })
      .from(studentScores)
      .where(eq(studentScores.assessmentId, row.assessmentId))

    for (const existing of existingRows) {
      existingScoreMap.set(existing.studentId, {
        initialScore: Number(existing.initialScore),
        finalScore: Number(existing.finalScore),
      })
    }
  }

  let startedAttemptCount = 0
  let submittedAttemptCount = 0

  const summary = {
    totalStudents: enrolledStudents.length,
    notStartedCount: 0,
    inProgressCount: 0,
    submittedWaitingGradeCount: 0,
    gradedCount: 0,
    syncedCount: 0,
    conflictCount: 0,
    averageScore: null as number | null,
  }

  let scoreSum = 0
  let scoreCount = 0

  const allRows: AssignmentSubmissionRowDto[] = enrolledStudents.map((student) => {
    const attempt = attemptByStudentId.get(student.studentId)
    const status: StudentAttemptStatus = attempt?.status ?? STUDENT_ATTEMPT_STATUS.NOT_STARTED

    if (status !== STUDENT_ATTEMPT_STATUS.NOT_STARTED) {
      startedAttemptCount += 1
    }
    if (status === STUDENT_ATTEMPT_STATUS.SUBMITTED || status === STUDENT_ATTEMPT_STATUS.GRADED) {
      submittedAttemptCount += 1
    }

    if (status === STUDENT_ATTEMPT_STATUS.NOT_STARTED) summary.notStartedCount += 1
    else if (status === STUDENT_ATTEMPT_STATUS.IN_PROGRESS) summary.inProgressCount += 1
    else if (status === STUDENT_ATTEMPT_STATUS.SUBMITTED) summary.submittedWaitingGradeCount += 1
    else if (status === STUDENT_ATTEMPT_STATUS.GRADED) summary.gradedCount += 1

    const ansStat = attempt ? answerStatsByAttemptId.get(attempt.id) : undefined
    const totalScore = toNumberOrNull(attempt?.totalScore)
    if (status === STUDENT_ATTEMPT_STATUS.GRADED && totalScore !== null) {
      scoreSum += totalScore
      scoreCount += 1
    }

    const existingAssessmentScore = existingScoreMap.get(student.studentId)
    const existingInitial = existingAssessmentScore?.initialScore ?? null
    const existingFinal = existingAssessmentScore?.finalScore ?? null

    const hasComparableScores =
      Boolean(row.assessmentId) &&
      status === STUDENT_ATTEMPT_STATUS.GRADED &&
      totalScore !== null &&
      existingInitial !== null

    const isSyncedToAssessment =
      hasComparableScores && Math.abs((existingInitial as number) - (totalScore as number)) < 0.01
    const hasManualConflict =
      hasComparableScores && Math.abs((existingInitial as number) - (totalScore as number)) >= 0.01

    if (isSyncedToAssessment) summary.syncedCount += 1
    if (hasManualConflict) summary.conflictCount += 1

    return {
      studentId: student.studentId,
      nisn: student.nisn,
      studentName: student.studentName,
      attemptId: attempt?.id ?? null,
      status,
      startedAt: attempt?.startedAt ? attempt.startedAt.toISOString() : null,
      submittedAt: attempt?.submittedAt ? attempt.submittedAt.toISOString() : null,
      answeredCount: ansStat?.answeredCount ?? 0,
      gradedEssayCount: ansStat?.gradedEssayCount ?? 0,
      totalEssayCount: essayCount,
      earnedPoints: ansStat?.hasAnyScore ? ansStat.earnedPoints : null,
      totalScore,
      existingAssessmentInitialScore: existingInitial,
      existingAssessmentFinalScore: existingFinal,
      isSyncedToAssessment,
      hasManualConflict,
    }
  })

  summary.averageScore = scoreCount > 0 ? roundScore(scoreSum / scoreCount) : null

  // Filter pencarian & status pengerjaan
  const normalizedSearch = params.search.trim().toLowerCase()
  const filtered = allRows.filter((item) => {
    if (params.status !== 'all' && item.status !== params.status) return false
    if (normalizedSearch.length > 0) {
      const haystack = `${item.studentName} ${item.nisn}`.toLowerCase()
      if (!haystack.includes(normalizedSearch)) return false
    }
    return true
  })

  // Urutkan sesuai parameter URL
  filtered.sort((a, b) => {
    const dir = params.sortDir === 'desc' ? -1 : 1
    if (params.sortBy === 'status') {
      const diff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status]
      return diff !== 0 ? diff * dir : a.studentName.localeCompare(b.studentName, 'id')
    }
    if (params.sortBy === 'submittedAt') {
      const ta = a.submittedAt ? Date.parse(a.submittedAt) : 0
      const tb = b.submittedAt ? Date.parse(b.submittedAt) : 0
      return ta !== tb ? (ta - tb) * dir : a.studentName.localeCompare(b.studentName, 'id')
    }
    if (params.sortBy === 'totalScore') {
      const sa = a.totalScore ?? -1
      const sb = b.totalScore ?? -1
      return sa !== sb ? (sa - sb) * dir : a.studentName.localeCompare(b.studentName, 'id')
    }
    return a.studentName.localeCompare(b.studentName, 'id') * dir
  })

  const totalCount = filtered.length
  const totalPages = Math.max(1, Math.ceil(totalCount / params.pageSize))
  const safePage = Math.min(Math.max(1, params.page), totalPages)
  const offset = (safePage - 1) * params.pageSize
  const pagedItems = filtered.slice(offset, offset + params.pageSize)

  const assignmentDto: OnlineAssignmentListItemDto = {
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
    startedAttemptCount,
    submittedAttemptCount,
    isQuestionsLocked: startedAttemptCount > 0,
    canManageItem: canManage,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }

  return {
    ok: true,
    data: {
      assignment: assignmentDto,
      canManage,
      isHomeroomReadOnly,
      gradingRule: {
        configured: gradingRule.configured,
        minScore: gradingRule.minScore,
        maxScore: gradingRule.maxScore,
        passingGrade: gradingRule.passingGrade,
      },
      summary,
      items: pagedItems,
      total: totalCount,
      page: safePage,
      pageSize: params.pageSize,
      totalPages,
    },
  }
}

// GET /api/tugas/:id/pengerjaan/:attemptId — Rincian jawaban satu siswa untuk dikoreksi atau dilihat
export async function getAttemptDetailForGrading(
  assignmentId: string,
  attemptId: string,
  user: AuthUser,
): Promise<GradingServiceResult<AssignmentAttemptDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (!isUuid(attemptId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID pengerjaan siswa tidak valid.',
    }
  }

  const auth = await loadAuthorizedGradingAssignment(assignmentId, user)
  if (!auth.ok) return auth
  const { row, canManage } = auth.data

  const gradingRule = await getAssignmentGradingRule()
  const db = getDb()

  const [attempt] = await db
    .select({
      id: studentAssignmentAttempts.id,
      assignmentId: studentAssignmentAttempts.assignmentId,
      studentId: students.id,
      studentName: students.name,
      nisn: students.nisn,
      status: studentAssignmentAttempts.status,
      startedAt: studentAssignmentAttempts.startedAt,
      submittedAt: studentAssignmentAttempts.submittedAt,
      totalScore: studentAssignmentAttempts.totalScore,
    })
    .from(studentAssignmentAttempts)
    .innerJoin(students, eq(studentAssignmentAttempts.studentId, students.id))
    .where(
      and(
        eq(studentAssignmentAttempts.id, attemptId),
        eq(studentAssignmentAttempts.assignmentId, row.id),
      ),
    )
    .limit(1)

  if (!attempt) {
    return {
      ok: false,
      status: 404,
      code: 'ATTEMPT_NOT_FOUND',
      message: 'Data pengerjaan siswa tidak ditemukan pada tugas ini.',
    }
  }

  if (
    attempt.status !== STUDENT_ATTEMPT_STATUS.SUBMITTED &&
    attempt.status !== STUDENT_ATTEMPT_STATUS.GRADED
  ) {
    return {
      ok: false,
      status: 409,
      code: 'ATTEMPT_NOT_SUBMITTED',
      message: 'Siswa belum mengumpulkan tugas sehingga jawaban belum dapat dinilai.',
    }
  }

  // Pastikan soal pilihan ganda sudah terhitung otomatis sebelum ditampilkan
  await db.transaction(async (tx) => {
    await autoGradeMultipleChoiceInTx(tx, row.id, attempt.id, gradingRule)
  })

  const [refreshedAttempt] = await db
    .select({
      status: studentAssignmentAttempts.status,
      totalScore: studentAssignmentAttempts.totalScore,
    })
    .from(studentAssignmentAttempts)
    .where(eq(studentAssignmentAttempts.id, attempt.id))
    .limit(1)

  const questionRows = await db
    .select({
      id: onlineAssignmentQuestions.id,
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

  const answerRows = await db
    .select({
      questionId: studentAssignmentAnswers.questionId,
      selectedOption: studentAssignmentAnswers.selectedOption,
      answerText: studentAssignmentAnswers.answerText,
      score: studentAssignmentAnswers.score,
      teacherNotes: studentAssignmentAnswers.teacherNotes,
    })
    .from(studentAssignmentAnswers)
    .where(eq(studentAssignmentAnswers.attemptId, attempt.id))

  const answerMap = new Map(answerRows.map((a) => [a.questionId, a]))

  let earnedPoints = 0
  let totalMaxScore = 0

  const questions: AssignmentAttemptQuestionAnswerDto[] = questionRows.map((q) => {
    const maxScoreNum = Number(q.maxScore)
    totalMaxScore += maxScoreNum

    const ans = answerMap.get(q.id)
    const selectedOption = normalizeSelectedOption(ans?.selectedOption)
    const scoreNum = toNumberOrNull(ans?.score)
    if (scoreNum !== null) {
      earnedPoints += scoreNum
    }

    const isCorrect =
      q.questionType === 'pilihan_ganda'
        ? Boolean(selectedOption && selectedOption === q.answerKey.trim().toUpperCase())
        : null

    return {
      questionId: q.id,
      orderNumber: q.orderNumber,
      questionType: q.questionType,
      questionText: q.questionText,
      options: normalizeQuestionOptions(q.options),
      answerKey: q.answerKey,
      scoringRubric: q.scoringRubric,
      maxScore: maxScoreNum,
      selectedOption,
      answerText: ans?.answerText ?? null,
      score: scoreNum,
      teacherNotes: ans?.teacherNotes ?? null,
      isCorrect,
    }
  })

  return {
    ok: true,
    data: {
      assignmentId: row.id,
      assignmentTitle: row.title,
      className: row.className,
      subjectName: row.subjectName,
      canManage,
      gradingRule: {
        configured: gradingRule.configured,
        minScore: gradingRule.minScore,
        maxScore: gradingRule.maxScore,
        passingGrade: gradingRule.passingGrade,
      },
      attemptId: attempt.id,
      studentId: attempt.studentId,
      studentName: attempt.studentName,
      nisn: attempt.nisn,
      status: refreshedAttempt?.status ?? attempt.status,
      startedAt: attempt.startedAt ? attempt.startedAt.toISOString() : null,
      submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
      earnedPoints: roundScore(earnedPoints),
      totalMaxScore: roundScore(totalMaxScore),
      totalScore: toNumberOrNull(refreshedAttempt?.totalScore ?? attempt.totalScore),
      questions,
    },
  }
}

// PUT /api/tugas/:id/pengerjaan/:attemptId/nilai — Simpan penilaian manual uraian & catatan guru
export async function saveAttemptGrades(
  assignmentId: string,
  attemptId: string,
  payload: GradeAttemptPayload,
  user: AuthUser,
): Promise<GradingServiceResult<AssignmentAttemptDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru pengampu yang dapat menilai jawaban siswa.',
    }
  }

  if (!isUuid(attemptId)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_ID',
      message: 'ID pengerjaan siswa tidak valid.',
    }
  }

  const auth = await loadAuthorizedGradingAssignment(assignmentId, user)
  if (!auth.ok) return auth
  if (!auth.data.canManage) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menilai pengerjaan pada tugas yang Anda ampu sendiri.',
    }
  }

  const gradingRule = await getAssignmentGradingRule()
  if (!gradingRule.configured || gradingRule.minScore === null || gradingRule.maxScore === null) {
    return {
      ok: false,
      status: 400,
      code: 'GRADING_NOT_CONFIGURED',
      message:
        'Pengaturan rentang nilai belum dilengkapi oleh Admin. Lengkapi dulu di halaman Pengaturan Penilaian.',
    }
  }

  const db = getDb()
  const [attempt] = await db
    .select({
      id: studentAssignmentAttempts.id,
      status: studentAssignmentAttempts.status,
    })
    .from(studentAssignmentAttempts)
    .where(
      and(
        eq(studentAssignmentAttempts.id, attemptId),
        eq(studentAssignmentAttempts.assignmentId, auth.data.row.id),
      ),
    )
    .limit(1)

  if (!attempt) {
    return {
      ok: false,
      status: 404,
      code: 'ATTEMPT_NOT_FOUND',
      message: 'Data pengerjaan siswa tidak ditemukan pada tugas ini.',
    }
  }

  if (
    attempt.status !== STUDENT_ATTEMPT_STATUS.SUBMITTED &&
    attempt.status !== STUDENT_ATTEMPT_STATUS.GRADED
  ) {
    return {
      ok: false,
      status: 409,
      code: 'ATTEMPT_NOT_SUBMITTED',
      message: 'Siswa belum mengumpulkan tugas sehingga jawaban belum dapat dinilai.',
    }
  }

  const questionRows = await db
    .select({
      id: onlineAssignmentQuestions.id,
      orderNumber: onlineAssignmentQuestions.orderNumber,
      questionType: onlineAssignmentQuestions.questionType,
      answerKey: onlineAssignmentQuestions.answerKey,
      maxScore: onlineAssignmentQuestions.maxScore,
    })
    .from(onlineAssignmentQuestions)
    .where(eq(onlineAssignmentQuestions.assignmentId, auth.data.row.id))

  const questionMap = new Map(questionRows.map((q) => [q.id, q]))

  // Validasi setiap butir nilai di server: wajib milik tugas ini dan 0 <= skor <= skor maksimal soal
  for (const item of payload.items) {
    const question = questionMap.get(item.questionId)
    if (!question) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_QUESTION',
        message: 'Salah satu soal yang dinilai tidak termasuk dalam tugas ini.',
      }
    }

    const maxScoreNum = Number(question.maxScore)
    if (item.score < 0 || item.score > maxScoreNum) {
      return {
        ok: false,
        status: 400,
        code: 'SCORE_OUT_OF_RANGE',
        message: `Skor soal nomor ${question.orderNumber} harus berada antara 0 sampai ${maxScoreNum}.`,
      }
    }
  }

  const now = new Date()

  await db.transaction(async (tx) => {
    // 1. Pastikan seluruh soal pilihan ganda sudah dinilai otomatis dari kunci jawaban
    await autoGradeMultipleChoiceInTx(tx, auth.data.row.id, attempt.id, gradingRule)

    // 2. Simpan penilaian manual guru untuk soal uraian (serta catatan guru bila ada pada soal PG)
    for (const item of payload.items) {
      const question = questionMap.get(item.questionId)!
      const notesValue = item.teacherNotes.trim() || null

      if (question.questionType === 'uraian') {
        await tx
          .insert(studentAssignmentAnswers)
          .values({
            attemptId: attempt.id,
            questionId: question.id,
            selectedOption: null,
            answerText: null,
            score: formatDecimal(item.score),
            teacherNotes: notesValue,
            createdAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [studentAssignmentAnswers.attemptId, studentAssignmentAnswers.questionId],
            set: {
              score: formatDecimal(item.score),
              teacherNotes: notesValue,
              updatedAt: now,
            },
          })
      } else {
        // Soal pilihan ganda: skor tetap mengikuti penilaian otomatis server, catatan guru boleh diperbarui
        await tx
          .update(studentAssignmentAnswers)
          .set({
            teacherNotes: notesValue,
            updatedAt: now,
          })
          .where(
            and(
              eq(studentAssignmentAnswers.attemptId, attempt.id),
              eq(studentAssignmentAnswers.questionId, question.id),
            ),
          )
      }
    }

    // 3. Hitung ulang total skor dan nilai akhir tugas dalam rentang pengaturan Admin
    const latestAnswers = await tx
      .select({
        questionId: studentAssignmentAnswers.questionId,
        score: studentAssignmentAnswers.score,
      })
      .from(studentAssignmentAnswers)
      .where(eq(studentAssignmentAnswers.attemptId, attempt.id))

    const scoreMap = new Map(latestAnswers.map((a) => [a.questionId, toNumberOrNull(a.score)]))

    let allScored = questionRows.length > 0
    let earnedPoints = 0
    let totalMaxScore = 0

    for (const q of questionRows) {
      totalMaxScore += Number(q.maxScore)
      const s = scoreMap.get(q.id) ?? null
      if (s === null) {
        allScored = false
      } else {
        earnedPoints += s
      }
    }

    if (allScored) {
      const scaledScore = computeScaledTaskScore(
        roundScore(earnedPoints),
        roundScore(totalMaxScore),
        gradingRule.minScore!,
        gradingRule.maxScore!,
      )

      await tx
        .update(studentAssignmentAttempts)
        .set({
          status: STUDENT_ATTEMPT_STATUS.GRADED,
          totalScore: formatDecimal(scaledScore),
          updatedAt: now,
        })
        .where(eq(studentAssignmentAttempts.id, attempt.id))
    } else {
      await tx
        .update(studentAssignmentAttempts)
        .set({
          status: STUDENT_ATTEMPT_STATUS.SUBMITTED,
          totalScore: null,
          updatedAt: now,
        })
        .where(eq(studentAssignmentAttempts.id, attempt.id))
    }
  })

  return getAttemptDetailForGrading(assignmentId, attemptId, user)
}

// POST /api/tugas/:id/kirim-nilai — Kirim nilai tugas ke nilai_siswa (kolom nilai_awal) tanpa menimpa nilai manual tanpa konfirmasi
export async function syncTaskScoresToAssessment(
  assignmentId: string,
  payload: SyncAssessmentScoresPayload,
  user: AuthUser,
): Promise<GradingServiceResult<SyncAssessmentScoresResponse>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru pengampu yang dapat mengirim nilai tugas ke daftar nilai.',
    }
  }

  const auth = await loadAuthorizedGradingAssignment(assignmentId, user)
  if (!auth.ok) return auth
  if (!auth.data.canManage) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengirim nilai untuk tugas yang Anda ampu sendiri.',
    }
  }

  const task = auth.data.row
  if (!task.assessmentId) {
    return {
      ok: false,
      status: 400,
      code: 'NO_LINKED_ASSESSMENT',
      message:
        'Tugas ini belum dihubungkan ke asesmen di menu Nilai. Hubungkan dulu lewat tombol Ubah Tugas.',
    }
  }

  const gradingRule = await getAssignmentGradingRule()
  if (
    !gradingRule.configured ||
    gradingRule.minScore === null ||
    gradingRule.maxScore === null ||
    gradingRule.remedialRule === null
  ) {
    return {
      ok: false,
      status: 400,
      code: 'GRADING_NOT_CONFIGURED',
      message:
        'Pengaturan penilaian sekolah belum dilengkapi oleh Admin. Lengkapi dulu di halaman Pengaturan Penilaian.',
    }
  }

  // Pastikan seluruh pengerjaan PG-saja sudah terhitung nilainya sebelum dikirim
  await ensureSubmittedAttemptsAutoGraded(task.id, gradingRule)

  const db = getDb()

  // Verifikasi asesmen tujuan memang milik penugasan mengajar yang sama
  const [linkedAssessment] = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      subjectAssignmentId: assessmentCategories.subjectAssignmentId,
    })
    .from(assessments)
    .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
    .where(eq(assessments.id, task.assessmentId))
    .limit(1)

  if (!linkedAssessment || linkedAssessment.subjectAssignmentId !== task.subjectAssignmentId) {
    return {
      ok: false,
      status: 400,
      code: 'ASSESSMENT_MISMATCH',
      message: 'Asesmen tujuan tidak ditemukan atau tidak sesuai dengan kelas dan mapel tugas ini.',
    }
  }

  const gradedAttempts = await db
    .select({
      studentId: studentAssignmentAttempts.studentId,
      studentName: students.name,
      totalScore: studentAssignmentAttempts.totalScore,
    })
    .from(studentAssignmentAttempts)
    .innerJoin(students, eq(studentAssignmentAttempts.studentId, students.id))
    .where(
      and(
        eq(studentAssignmentAttempts.assignmentId, task.id),
        eq(studentAssignmentAttempts.status, STUDENT_ATTEMPT_STATUS.GRADED),
      ),
    )

  const allowedStudentIdSet = payload.studentIds ? new Set(payload.studentIds) : null
  const targets = gradedAttempts
    .map((item) => ({
      studentId: item.studentId,
      studentName: item.studentName,
      taskScore: toNumberOrNull(item.totalScore),
    }))
    .filter(
      (item): item is { studentId: string; studentName: string; taskScore: number } =>
        item.taskScore !== null &&
        (!allowedStudentIdSet || allowedStudentIdSet.has(item.studentId)),
    )

  if (targets.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'NO_GRADED_ATTEMPTS',
      message: 'Belum ada siswa yang berstatus Sudah Dinilai untuk dikirim ke daftar nilai.',
    }
  }

  for (const target of targets) {
    if (!isScoreInRange(target.taskScore, gradingRule.minScore, gradingRule.maxScore)) {
      return {
        ok: false,
        status: 400,
        code: 'SCORE_OUT_OF_RANGE',
        message: `Nilai tugas ${target.studentName} (${target.taskScore}) berada di luar rentang nilai sekolah (${gradingRule.minScore}–${gradingRule.maxScore}).`,
      }
    }
  }

  const existingScores = await db
    .select({
      id: studentScores.id,
      studentId: studentScores.studentId,
      initialScore: studentScores.initialScore,
      remedialScore: studentScores.remedialScore,
      notes: studentScores.notes,
    })
    .from(studentScores)
    .where(
      and(
        eq(studentScores.assessmentId, linkedAssessment.id),
        inArray(
          studentScores.studentId,
          targets.map((t) => t.studentId),
        ),
      ),
    )

  const existingByStudentId = new Map(existingScores.map((s) => [s.studentId, s]))

  // Cek nilai manual yang sudah ada di halaman Nilai — wajib minta konfirmasi sebelum menimpa
  const conflicts: SyncAssessmentScoreConflictDto[] = []
  for (const target of targets) {
    const existing = existingByStudentId.get(target.studentId)
    if (!existing) continue
    const existingInitial = Number(existing.initialScore)
    if (Math.abs(existingInitial - target.taskScore) >= 0.01) {
      conflicts.push({
        studentId: target.studentId,
        studentName: target.studentName,
        existingInitialScore: existingInitial,
        taskScore: target.taskScore,
      })
    }
  }

  if (conflicts.length > 0 && !payload.overwriteExisting) {
    return {
      ok: false,
      status: 409,
      code: 'EXISTING_SCORES_CONFLICT',
      message: `Terdapat ${conflicts.length} siswa yang sudah memiliki nilai berbeda pada asesmen "${linkedAssessment.title}". Konfirmasi terlebih dahulu jika ingin menimpa nilai awal yang sudah ada.`,
      conflicts,
    }
  }

  const now = new Date()
  let syncedCount = 0
  let skippedCount = 0
  let overwrittenCount = 0

  await db.transaction(async (tx) => {
    for (const target of targets) {
      const existing = existingByStudentId.get(target.studentId)

      if (!existing) {
        const finalScore = calculateRemedialFinalScore({
          initialScore: target.taskScore,
          remedialScore: null,
          remedialRule: gradingRule.remedialRule!,
          remedialMaxScore: gradingRule.remedialMaxScore,
        })

        await tx.insert(studentScores).values({
          assessmentId: linkedAssessment.id,
          studentId: target.studentId,
          initialScore: formatDecimal(target.taskScore),
          remedialScore: null,
          finalScore: formatDecimal(finalScore),
          notes: null,
          createdAt: now,
          updatedAt: now,
        })
        syncedCount += 1
        continue
      }

      const existingInitial = Number(existing.initialScore)
      if (Math.abs(existingInitial - target.taskScore) < 0.01) {
        skippedCount += 1
        continue
      }

      // Saat menimpa atas konfirmasi guru, nilai remedial & catatan yang sudah ada tetap dipertahankan
      const existingRemedial = toNumberOrNull(existing.remedialScore)
      const recalculatedFinal = calculateRemedialFinalScore({
        initialScore: target.taskScore,
        remedialScore: existingRemedial,
        remedialRule: gradingRule.remedialRule!,
        remedialMaxScore: gradingRule.remedialMaxScore,
      })

      await tx
        .update(studentScores)
        .set({
          initialScore: formatDecimal(target.taskScore),
          finalScore: formatDecimal(recalculatedFinal),
          updatedAt: now,
        })
        .where(eq(studentScores.id, existing.id))

      syncedCount += 1
      overwrittenCount += 1
    }
  })

  return {
    ok: true,
    data: {
      assessmentId: linkedAssessment.id,
      assessmentTitle: linkedAssessment.title,
      syncedCount,
      skippedCount,
      overwrittenCount,
    },
  }
}

// POST /api/tugas/:id/terbitkan-hasil — Terbitkan nilai dan kunci jawaban agar dapat dilihat siswa
export async function publishAssignmentResults(
  assignmentId: string,
  user: AuthUser,
): Promise<GradingServiceResult<OnlineAssignmentDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru pengampu yang dapat menerbitkan hasil penilaian tugas.',
    }
  }

  const auth = await loadAuthorizedGradingAssignment(assignmentId, user)
  if (!auth.ok) return auth
  if (!auth.data.canManage) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menerbitkan hasil untuk tugas yang Anda ampu sendiri.',
    }
  }

  if (auth.data.row.status !== ONLINE_ASSIGNMENT_STATUS.PUBLISHED) {
    return {
      ok: false,
      status: 409,
      code: 'TASK_NOT_PUBLISHED',
      message: 'Tugas masih berstatus Draft sehingga hasilnya belum dapat diterbitkan.',
    }
  }

  const gradingRule = await getAssignmentGradingRule()
  if (!gradingRule.configured) {
    return {
      ok: false,
      status: 400,
      code: 'GRADING_NOT_CONFIGURED',
      message:
        'Pengaturan rentang nilai sekolah belum dilengkapi oleh Admin. Lengkapi dulu sebelum menerbitkan hasil.',
    }
  }

  // Pastikan seluruh pengerjaan PG sudah dinilai otomatis sebelum hasil diterbitkan ke siswa
  await ensureSubmittedAttemptsAutoGraded(auth.data.row.id, gradingRule)

  const db = getDb()
  const now = new Date()
  await db
    .update(onlineAssignments)
    .set({
      resultPublishedAt: now,
      updatedAt: now,
    })
    .where(eq(onlineAssignments.id, auth.data.row.id))

  return getOnlineAssignmentDetail(auth.data.row.id, user)
}

// POST /api/tugas/:id/tarik-hasil — Sembunyikan kembali hasil penilaian & kunci jawaban dari siswa
export async function unpublishAssignmentResults(
  assignmentId: string,
  user: AuthUser,
): Promise<GradingServiceResult<OnlineAssignmentDetailDto>> {
  await ensureDatabaseBootstrapped()

  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya guru pengampu yang dapat menyembunyikan kembali hasil penilaian.',
    }
  }

  const auth = await loadAuthorizedGradingAssignment(assignmentId, user)
  if (!auth.ok) return auth
  if (!auth.data.canManage) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengubah status terbit hasil untuk tugas yang Anda ampu sendiri.',
    }
  }

  const db = getDb()
  const now = new Date()
  await db
    .update(onlineAssignments)
    .set({
      resultPublishedAt: null,
      updatedAt: now,
    })
    .where(eq(onlineAssignments.id, auth.data.row.id))

  return getOnlineAssignmentDetail(auth.data.row.id, user)
}
