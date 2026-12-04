import { and, asc, eq, gte, inArray, lte, or } from 'drizzle-orm'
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
  users,
} from '@/server/db/schema'
import { calculateAttendanceMetrics } from '@/server/modules/attendance/service'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  calculateCategoryWeightTotal,
  type GradePageSearchParams,
  type HomeroomClassSearchParams,
  isTotalWeightExact100,
  type SaveAssessmentCategoriesPayload,
  type SaveAssessmentPayload,
  type SaveAssessmentScoresPayload,
} from '@/shared/schemas/assessment'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import type {
  AssessmentAssignmentOptionDto,
  AssessmentCategoriesResponse,
  AssessmentCategoryDto,
  AssessmentDetailResponse,
  AssessmentListItemDto,
  GradeOverviewResponse,
  GradeRecapCategoryScoreDto,
  GradeRecapRowDto,
  GradingRuleSummaryDto,
  HomeroomClassResponse,
  HomeroomClassSummaryDto,
  StudentScoreRowDto,
} from '@/shared/types/assessment'
import type {
  AttendanceRecapRowDto,
  AttendanceRecapTotalsDto,
  AttendanceRuleSummaryDto,
} from '@/shared/types/attendance'
import type { AuthUser } from '@/shared/types/auth'
import type { ClassOptionDto } from '@/shared/types/master-data'
import type { RemedialRule } from '@/shared/types/settings'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

function toNumberOrNull(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function toFixedDecimalString(value: number): string {
  return roundScore(value).toFixed(2)
}

export function roundScore(value: number): number {
  return Math.round(value * 100) / 100
}

// ============================================================================
// ATURAN BISNIS PENILAIAN (wajib di sisi server, bukan di komponen layar)
// ============================================================================

// Memeriksa apakah nilai berada dalam rentang yang diatur Admin di /pengaturan/penilaian
export function isScoreInRange(score: number, minScore: number, maxScore: number): boolean {
  return Number.isFinite(score) && score >= minScore && score <= maxScore
}

// Menghitung nilai akhir satu asesmen sesuai aturan remedial di /pengaturan/penilaian
export function calculateRemedialFinalScore(params: {
  initialScore: number
  remedialScore: number | null | undefined
  remedialRule: RemedialRule
  remedialMaxScore: number | null
}): number {
  if (params.remedialScore === null || params.remedialScore === undefined) {
    return roundScore(params.initialScore)
  }

  if (params.remedialRule === 'ganti_nilai_awal') {
    return roundScore(params.remedialScore)
  }

  // Aturan 'batas_maksimal': nilai akhir setelah remedial tidak melebihi batas maksimal remedial
  const cap = params.remedialMaxScore ?? params.remedialScore
  return roundScore(Math.min(params.remedialScore, cap))
}

// Rumus pembobotan nilai akhir sesuai PRD bagian 5:
// Nilai akhir = jumlah (rata-rata nilai tiap kategori * bobot% / 100)
export function calculateWeightedFinalScore(
  components: ReadonlyArray<{ averageScore: number | null; weight: number }>,
): number | null {
  let hasAnyScore = false
  let weightedSum = 0

  for (const component of components) {
    if (component.averageScore !== null && Number.isFinite(component.averageScore)) {
      hasAnyScore = true
      weightedSum += component.averageScore * (component.weight / 100)
    }
  }

  if (!hasAnyScore) {
    return null
  }

  return roundScore(weightedSum)
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404 | 409; code: string; message: string }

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

function emptyAttendanceTotals(): AttendanceRecapTotalsDto {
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

// Membaca pengaturan penilaian & presensi dari satu baris pengaturan_sekolah (tanpa nilai bawaan)
async function getSchoolRuleSummaries(): Promise<{
  gradingRule: GradingRuleSummaryDto
  attendanceRule: AttendanceRuleSummaryDto
}> {
  const db = getDb()
  const rows = await db
    .select({
      minScore: schoolSettings.minScore,
      maxScore: schoolSettings.maxScore,
      passingGrade: schoolSettings.passingGrade,
      remedialRule: schoolSettings.remedialRule,
      remedialMaxScore: schoolSettings.remedialMaxScore,
      sickCountsAsPresent: schoolSettings.sickCountsAsPresent,
      excusedCountsAsPresent: schoolSettings.excusedCountsAsPresent,
    })
    .from(schoolSettings)
    .where(eq(schoolSettings.id, 1))
    .limit(1)

  const row = rows[0]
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

  const attendanceConfigured = Boolean(
    row &&
      row.sickCountsAsPresent !== null &&
      row.sickCountsAsPresent !== undefined &&
      row.excusedCountsAsPresent !== null &&
      row.excusedCountsAsPresent !== undefined,
  )

  return {
    gradingRule: {
      configured: gradingConfigured,
      minScore,
      maxScore,
      passingGrade,
      remedialRule,
      remedialMaxScore,
    },
    attendanceRule: {
      configured: attendanceConfigured,
      sickCountsAsPresent: row?.sickCountsAsPresent ?? null,
      excusedCountsAsPresent: row?.excusedCountsAsPresent ?? null,
    },
  }
}

async function getGradingRuleSettings(): Promise<GradingRuleSummaryDto> {
  const { gradingRule } = await getSchoolRuleSummaries()
  return gradingRule
}

// Memuat daftar penugasan mengajar beserta ringkasan bobot kategori penilaiannya
async function loadAssignmentOptionsWithWeights(
  academicYearId: string,
  filter: { teacherId?: string; classIds?: string[] },
): Promise<AssessmentAssignmentOptionDto[]> {
  const db = getDb()
  const conditions = [eq(subjectAssignments.academicYearId, academicYearId)]

  if (filter.teacherId) {
    conditions.push(eq(subjectAssignments.teacherId, filter.teacherId))
  }
  if (filter.classIds) {
    if (filter.classIds.length === 0) return []
    conditions.push(inArray(subjectAssignments.classId, filter.classIds))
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
    .where(and(...conditions))
    .orderBy(asc(classes.name), asc(subjects.name))

  if (assignmentRows.length === 0) return []

  const assignmentIds = assignmentRows.map((row) => row.id)
  const categoryRows = await db
    .select({
      subjectAssignmentId: assessmentCategories.subjectAssignmentId,
      weight: assessmentCategories.weight,
    })
    .from(assessmentCategories)
    .where(inArray(assessmentCategories.subjectAssignmentId, assignmentIds))

  const weightMap = new Map<string, number[]>()
  for (const cat of categoryRows) {
    const list = weightMap.get(cat.subjectAssignmentId) ?? []
    list.push(Number(cat.weight))
    weightMap.set(cat.subjectAssignmentId, list)
  }

  return assignmentRows.map((row) => {
    const weights = weightMap.get(row.id) ?? []
    const totalWeight = calculateCategoryWeightTotal(weights)
    return {
      ...row,
      label: `${row.className} · ${row.subjectName} (${row.subjectCode})`,
      categoryCount: weights.length,
      totalWeight,
      isWeightComplete: weights.length > 0 && isTotalWeightExact100(weights),
    }
  })
}

async function loadCategoriesForAssignments(
  assignmentIds: string[],
): Promise<AssessmentCategoryDto[]> {
  if (assignmentIds.length === 0) return []
  const db = getDb()

  const categoryRows = await db
    .select({
      id: assessmentCategories.id,
      subjectAssignmentId: assessmentCategories.subjectAssignmentId,
      name: assessmentCategories.name,
      type: assessmentCategories.type,
      weight: assessmentCategories.weight,
    })
    .from(assessmentCategories)
    .where(inArray(assessmentCategories.subjectAssignmentId, assignmentIds))
    .orderBy(asc(assessmentCategories.type), asc(assessmentCategories.name))

  if (categoryRows.length === 0) return []

  const categoryIds = categoryRows.map((row) => row.id)
  const assessmentRows = await db
    .select({
      categoryId: assessments.categoryId,
    })
    .from(assessments)
    .where(inArray(assessments.categoryId, categoryIds))

  const countMap = new Map<string, number>()
  for (const row of assessmentRows) {
    countMap.set(row.categoryId, (countMap.get(row.categoryId) ?? 0) + 1)
  }

  return categoryRows.map((row) => ({
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    name: row.name,
    type: row.type,
    weight: Number(row.weight),
    assessmentCount: countMap.get(row.id) ?? 0,
  }))
}

// ============================================================================
// 1. KATEGORI PENILAIAN (/pengaturan/kategori-penilaian) — Guru & Wali Kelas
// ============================================================================

export async function getTeacherAssessmentCategories(
  requestedAssignmentId: string | undefined,
  user: AuthUser,
): Promise<AssessmentCategoriesResponse> {
  await ensureDatabaseBootstrapped()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      activeAcademicYear: null,
      assignments: [],
      selectedAssignment: null,
      categories: [],
      totalWeight: 0,
    }
  }

  const assignments = await loadAssignmentOptionsWithWeights(activeAcademicYear.id, {
    teacherId: user.id,
  })

  if (assignments.length === 0) {
    return {
      activeAcademicYear,
      assignments: [],
      selectedAssignment: null,
      categories: [],
      totalWeight: 0,
    }
  }

  const selectedAssignment =
    (requestedAssignmentId && isUuid(requestedAssignmentId)
      ? assignments.find((item) => item.id === requestedAssignmentId)
      : undefined) ?? assignments[0]

  const categories = await loadCategoriesForAssignments([selectedAssignment.id])
  const totalWeight = calculateCategoryWeightTotal(categories.map((cat) => cat.weight))

  return {
    activeAcademicYear,
    assignments,
    selectedAssignment,
    categories,
    totalWeight,
  }
}

export async function saveTeacherAssessmentCategories(
  payload: SaveAssessmentCategoriesPayload,
  user: AuthUser,
): Promise<ServiceResult<{ subjectAssignmentId: string; totalWeight: number; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const activeAcademicYear = await getActiveAcademicYear()
  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Hubungi Admin sekolah terlebih dahulu.',
    }
  }

  // Pemeriksaan kepemilikan penugasan mengajar wajib di sisi server
  const assignmentRows = await db
    .select({
      id: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.id, payload.subjectAssignmentId))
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

  if (assignment.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengatur kategori penilaian untuk mata pelajaran yang Anda ampu.',
    }
  }

  // Pemeriksaan ulang total bobot tepat 100% di sisi server
  const weights = payload.categories.map((item) => item.weight)
  if (!isTotalWeightExact100(weights)) {
    const total = calculateCategoryWeightTotal(weights)
    return {
      ok: false,
      status: 400,
      code: 'INVALID_TOTAL_WEIGHT',
      message: `Total bobot seluruh kategori wajib tepat 100% (saat ini ${total}%).`,
    }
  }

  const existingCategories = await loadCategoriesForAssignments([assignment.id])
  const existingMap = new Map(existingCategories.map((cat) => [cat.id, cat]))

  // Pastikan setiap ID kategori yang dikirim memang milik penugasan ini
  const keptExistingIds = new Set<string>()
  for (const item of payload.categories) {
    if (item.id) {
      if (!existingMap.has(item.id)) {
        return {
          ok: false,
          status: 400,
          code: 'INVALID_CATEGORY_ID',
          message: 'Salah satu kategori penilaian tidak cocok dengan penugasan mengajar ini.',
        }
      }
      keptExistingIds.add(item.id)
    }
  }

  // Cegah penghapusan kategori yang sudah memiliki asesmen agar nilai siswa tidak hilang tak sengaja
  const categoriesToDelete = existingCategories.filter((cat) => !keptExistingIds.has(cat.id))
  const blockedCategory = categoriesToDelete.find((cat) => cat.assessmentCount > 0)
  if (blockedCategory) {
    return {
      ok: false,
      status: 409,
      code: 'CATEGORY_HAS_ASSESSMENTS',
      message: `Kategori "${blockedCategory.name}" tidak dapat dihapus karena masih memiliki ${blockedCategory.assessmentCount} asesmen. Hapus asesmen terkait terlebih dahulu.`,
    }
  }

  const now = new Date()

  // Simpan seluruh perubahan kategori dalam satu transaksi atomik
  await db.transaction(async (tx) => {
    if (categoriesToDelete.length > 0) {
      await tx
        .delete(assessmentCategories)
        .where(inArray(assessmentCategories.id, categoriesToDelete.map((cat) => cat.id)))
    }

    for (const item of payload.categories) {
      if (item.id) {
        await tx
          .update(assessmentCategories)
          .set({
            name: item.name.trim(),
            type: item.type,
            weight: toFixedDecimalString(item.weight),
            updatedAt: now,
          })
          .where(eq(assessmentCategories.id, item.id))
      } else {
        await tx.insert(assessmentCategories).values({
          subjectAssignmentId: assignment.id,
          name: item.name.trim(),
          type: item.type,
          weight: toFixedDecimalString(item.weight),
          createdAt: now,
          updatedAt: now,
        })
      }
    }
  })

  return {
    ok: true,
    data: {
      subjectAssignmentId: assignment.id,
      totalWeight: 100,
      message: 'Kategori dan bobot penilaian (total 100%) berhasil disimpan.',
    },
  }
}

// ============================================================================
// 2. PEMBANTU PERHITUNGAN REKAP NILAI BERBOBOT (dipakai /nilai & /kelas-perwalian)
// ============================================================================

async function computeGradeRecapRows(params: {
  academicYearId: string
  assignments: AssessmentAssignmentOptionDto[]
  gradingRule: GradingRuleSummaryDto
  onlyStudentId?: string
}): Promise<GradeRecapRowDto[]> {
  if (params.assignments.length === 0) return []
  const db = getDb()

  const assignmentIds = params.assignments.map((item) => item.id)
  const classIds = Array.from(new Set(params.assignments.map((item) => item.classId)))

  const [allCategories, allAssessments, memberRows] = await Promise.all([
    loadCategoriesForAssignments(assignmentIds),
    db
      .select({
        id: assessments.id,
        categoryId: assessments.categoryId,
      })
      .from(assessments)
      .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
      .where(inArray(assessmentCategories.subjectAssignmentId, assignmentIds)),
    db
      .select({
        classId: classMembers.classId,
        studentId: students.id,
        nisn: students.nisn,
        studentName: students.name,
      })
      .from(classMembers)
      .innerJoin(students, eq(classMembers.studentId, students.id))
      .where(
        and(
          eq(classMembers.academicYearId, params.academicYearId),
          inArray(classMembers.classId, classIds),
          ...(params.onlyStudentId ? [eq(students.id, params.onlyStudentId)] : []),
        ),
      )
      .orderBy(asc(students.name)),
  ])

  const assessmentIds = allAssessments.map((item) => item.id)
  const scoreRows =
    assessmentIds.length > 0
      ? await db
          .select({
            assessmentId: studentScores.assessmentId,
            studentId: studentScores.studentId,
            finalScore: studentScores.finalScore,
          })
          .from(studentScores)
          .where(
            and(
              inArray(studentScores.assessmentId, assessmentIds),
              ...(params.onlyStudentId ? [eq(studentScores.studentId, params.onlyStudentId)] : []),
            ),
          )
      : []

  // Indeks kategori per penugasan mengajar
  const categoriesByAssignment = new Map<string, AssessmentCategoryDto[]>()
  for (const cat of allCategories) {
    const list = categoriesByAssignment.get(cat.subjectAssignmentId) ?? []
    list.push(cat)
    categoriesByAssignment.set(cat.subjectAssignmentId, list)
  }

  // Indeks kategori untuk tiap asesmen
  const assessmentToCategory = new Map<string, string>()
  for (const a of allAssessments) {
    assessmentToCategory.set(a.id, a.categoryId)
  }

  // Kumpulkan nilai akhir siswa per (studentId + categoryId)
  const scoresByStudentCategory = new Map<string, number[]>()
  for (const score of scoreRows) {
    const categoryId = assessmentToCategory.get(score.assessmentId)
    if (!categoryId) continue
    const key = `${score.studentId}:${categoryId}`
    const list = scoresByStudentCategory.get(key) ?? []
    list.push(Number(score.finalScore))
    scoresByStudentCategory.set(key, list)
  }

  // Indeks siswa per kelas
  const studentsByClass = new Map<
    string,
    Array<{ studentId: string; nisn: string; studentName: string }>
  >()
  for (const member of memberRows) {
    const list = studentsByClass.get(member.classId) ?? []
    list.push({
      studentId: member.studentId,
      nisn: member.nisn,
      studentName: member.studentName,
    })
    studentsByClass.set(member.classId, list)
  }

  const passingGrade = params.gradingRule.passingGrade
  const rows: GradeRecapRowDto[] = []

  for (const assignment of params.assignments) {
    const classStudents = studentsByClass.get(assignment.classId) ?? []
    const cats = categoriesByAssignment.get(assignment.id) ?? []

    for (const student of classStudents) {
      const categoryScores: GradeRecapCategoryScoreDto[] = cats.map((cat) => {
        const list = scoresByStudentCategory.get(`${student.studentId}:${cat.id}`) ?? []
        const avg =
          list.length > 0
            ? roundScore(list.reduce((acc, value) => acc + value, 0) / list.length)
            : null
        return {
          categoryId: cat.id,
          categoryName: cat.name,
          categoryType: cat.type,
          weight: cat.weight,
          averageScore: avg,
          gradedAssessments: list.length,
        }
      })

      const finalScore = calculateWeightedFinalScore(categoryScores)
      const gradedCategoryCount = categoryScores.filter((item) => item.averageScore !== null).length

      rows.push({
        rowKey: `${student.studentId}:${assignment.id}`,
        studentId: student.studentId,
        nisn: student.nisn,
        studentName: student.studentName,
        classId: assignment.classId,
        className: assignment.className,
        subjectAssignmentId: assignment.id,
        subjectCode: assignment.subjectCode,
        subjectName: assignment.subjectName,
        teacherName: assignment.teacherName,
        categoryScores,
        finalScore,
        isPassed:
          finalScore !== null && passingGrade !== null ? finalScore >= passingGrade : null,
        gradedCategoryCount,
        totalCategoryCount: cats.length,
        totalWeight: assignment.totalWeight,
        isWeightComplete: assignment.isWeightComplete,
      })
    }
  }

  return rows
}

function sortGradeRecapRows(
  rows: GradeRecapRowDto[],
  sortBy: string,
  sortDir: 'asc' | 'desc',
): GradeRecapRowDto[] {
  const factor = sortDir === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => {
    switch (sortBy) {
      case 'className':
        return (
          (a.className.localeCompare(b.className) || a.studentName.localeCompare(b.studentName)) *
          factor
        )
      case 'subjectName':
        return (
          (a.subjectName.localeCompare(b.subjectName) ||
            a.studentName.localeCompare(b.studentName)) * factor
        )
      case 'finalScore': {
        const aVal = a.finalScore ?? -1
        const bVal = b.finalScore ?? -1
        return (aVal - bVal || a.studentName.localeCompare(b.studentName)) * factor
      }
      case 'studentName':
      default:
        return (
          (a.studentName.localeCompare(b.studentName) ||
            a.subjectName.localeCompare(b.subjectName)) * factor
        )
    }
  })
}

function sortAssessmentRows(
  rows: AssessmentListItemDto[],
  sortBy: string,
  sortDir: 'asc' | 'desc',
): AssessmentListItemDto[] {
  const factor = sortDir === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => {
    switch (sortBy) {
      case 'title':
        return a.title.localeCompare(b.title) * factor
      case 'className':
        return (a.className.localeCompare(b.className) || a.date.localeCompare(b.date)) * factor
      case 'subjectName':
        return (a.subjectName.localeCompare(b.subjectName) || a.date.localeCompare(b.date)) * factor
      case 'categoryName':
        return (
          (a.categoryName.localeCompare(b.categoryName) || a.date.localeCompare(b.date)) * factor
        )
      case 'date':
      default:
        return (a.date.localeCompare(b.date) || a.title.localeCompare(b.title)) * factor
    }
  })
}

// ============================================================================
// 3. HALAMAN UTAMA NILAI (/nilai) — Daftar Asesmen & Rekap Nilai
// ============================================================================

export async function getGradesOverview(
  params: GradePageSearchParams,
  user: AuthUser,
): Promise<GradeOverviewResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const isStudentView = user.role === USER_ROLES.STUDENT
  const [activeAcademicYear, gradingRule] = await Promise.all([
    getActiveAcademicYear(),
    getGradingRuleSettings(),
  ])

  if (!activeAcademicYear || !gradingRule.configured) {
    return {
      activeAcademicYear,
      gradingRule,
      tab: params.tab,
      isStudentView,
      studentProfile: null,
      classes: [],
      assignments: [],
      categories: [],
      assessments: { items: [], total: 0 },
      recap: { items: [], total: 0 },
    }
  }

  // --------------------------------------------------------------------------
  // ALUR SISWA: dikunci mutlak hanya untuk data siswa milik akun ini di server
  // --------------------------------------------------------------------------
  let onlyStudentId: string | undefined
  let studentProfile: GradeOverviewResponse['studentProfile'] = null
  let allowedAssignments: AssessmentAssignmentOptionDto[] = []

  if (isStudentView) {
    const lookupConditions = [eq(students.userId, user.id)]
    if (user.nisn) {
      lookupConditions.push(eq(students.nisn, user.nisn))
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
      return {
        activeAcademicYear,
        gradingRule,
        tab: params.tab,
        isStudentView: true,
        studentProfile: null,
        classes: [],
        assignments: [],
        categories: [],
        assessments: { items: [], total: 0 },
        recap: { items: [], total: 0 },
      }
    }

    onlyStudentId = student.id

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
    studentProfile = {
      id: student.id,
      nisn: student.nisn,
      name: student.name,
      className: membership?.className ?? null,
    }

    allowedAssignments = membership
      ? await loadAssignmentOptionsWithWeights(activeAcademicYear.id, {
          classIds: [membership.classId],
        })
      : []
  } else if (user.role === USER_ROLES.TEACHER) {
    allowedAssignments = await loadAssignmentOptionsWithWeights(activeAcademicYear.id, {
      teacherId: user.id,
    })
  } else {
    // Admin dan Kepala Sekolah melihat semua penugasan mengajar (hanya membaca)
    allowedAssignments = await loadAssignmentOptionsWithWeights(activeAcademicYear.id, {})
  }

  // Opsi kelas dari penugasan yang boleh dilihat
  const classOptionMap = new Map<string, ClassOptionDto>()
  for (const item of allowedAssignments) {
    if (!classOptionMap.has(item.classId)) {
      classOptionMap.set(item.classId, {
        id: item.classId,
        name: item.className,
        gradeLevel: '',
        academicYearId: activeAcademicYear.id,
      })
    }
  }
  const classOptions = Array.from(classOptionMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name),
  )

  // Terapkan filter kelas & penugasan terhadap penugasan yang memang boleh diakses pengguna
  let filteredAssignments = allowedAssignments
  if (!isStudentView && params.classId !== 'all' && isUuid(params.classId)) {
    filteredAssignments = filteredAssignments.filter((item) => item.classId === params.classId)
  }
  if (params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)) {
    filteredAssignments = filteredAssignments.filter(
      (item) => item.id === params.subjectAssignmentId,
    )
  }

  const allAllowedCategories = await loadCategoriesForAssignments(
    allowedAssignments.map((item) => item.id),
  )

  if (filteredAssignments.length === 0) {
    return {
      activeAcademicYear,
      gradingRule,
      tab: params.tab,
      isStudentView,
      studentProfile,
      classes: classOptions,
      assignments: allowedAssignments,
      categories: allAllowedCategories,
      assessments: { items: [], total: 0 },
      recap: { items: [], total: 0 },
    }
  }

  const targetAssignmentIds = filteredAssignments.map((item) => item.id)
  const assignmentMap = new Map(filteredAssignments.map((item) => [item.id, item]))
  const trimmedSearch = params.search.trim().toLowerCase()
  const offset = (params.page - 1) * params.pageSize

  // Tab Daftar Asesmen
  if (params.tab === 'assessments') {
    const assessmentConditions = [inArray(assessmentCategories.subjectAssignmentId, targetAssignmentIds)]
    if (params.categoryId !== 'all' && isUuid(params.categoryId)) {
      assessmentConditions.push(eq(assessments.categoryId, params.categoryId))
    }

    const rawAssessments = await db
      .select({
        id: assessments.id,
        categoryId: assessmentCategories.id,
        categoryName: assessmentCategories.name,
        categoryType: assessmentCategories.type,
        categoryWeight: assessmentCategories.weight,
        subjectAssignmentId: assessmentCategories.subjectAssignmentId,
        title: assessments.title,
        date: assessments.date,
        passingThreshold: assessments.passingThreshold,
      })
      .from(assessments)
      .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
      .where(and(...assessmentConditions))

    const assessmentIds = rawAssessments.map((row) => row.id)
    const targetClassIds = Array.from(new Set(filteredAssignments.map((item) => item.classId)))

    const [scoreRows, memberCountRows] = await Promise.all([
      assessmentIds.length > 0
        ? db
            .select({
              assessmentId: studentScores.assessmentId,
              studentId: studentScores.studentId,
              initialScore: studentScores.initialScore,
              remedialScore: studentScores.remedialScore,
              finalScore: studentScores.finalScore,
              notes: studentScores.notes,
            })
            .from(studentScores)
            .where(
              and(
                inArray(studentScores.assessmentId, assessmentIds),
                ...(onlyStudentId ? [eq(studentScores.studentId, onlyStudentId)] : []),
              ),
            )
        : Promise.resolve([]),
      !isStudentView && targetClassIds.length > 0
        ? db
            .select({
              classId: classMembers.classId,
              studentId: classMembers.studentId,
            })
            .from(classMembers)
            .innerJoin(students, eq(classMembers.studentId, students.id))
            .where(
              and(
                eq(classMembers.academicYearId, activeAcademicYear.id),
                inArray(classMembers.classId, targetClassIds),
                eq(students.isActive, true),
              ),
            )
        : Promise.resolve([]),
    ])

    const studentCountByClass = new Map<string, number>()
    for (const row of memberCountRows) {
      studentCountByClass.set(row.classId, (studentCountByClass.get(row.classId) ?? 0) + 1)
    }

    const scoresByAssessment = new Map<string, typeof scoreRows>()
    for (const row of scoreRows) {
      const list = scoresByAssessment.get(row.assessmentId) ?? []
      list.push(row)
      scoresByAssessment.set(row.assessmentId, list)
    }

    let items: AssessmentListItemDto[] = rawAssessments
      .map((row) => {
        const assignment = assignmentMap.get(row.subjectAssignmentId)
        if (!assignment) return null
        const scores = scoresByAssessment.get(row.id) ?? []
        const threshold = toNumberOrNull(row.passingThreshold) ?? gradingRule.passingGrade

        if (isStudentView) {
          const ownScore = scores[0] ?? null
          const finalScore = ownScore ? Number(ownScore.finalScore) : null
          return {
            id: row.id,
            subjectAssignmentId: row.subjectAssignmentId,
            categoryId: row.categoryId,
            categoryName: row.categoryName,
            categoryType: row.categoryType,
            categoryWeight: Number(row.categoryWeight),
            classId: assignment.classId,
            className: assignment.className,
            subjectCode: assignment.subjectCode,
            subjectName: assignment.subjectName,
            teacherId: assignment.teacherId,
            teacherName: assignment.teacherName,
            title: row.title,
            date: row.date,
            passingThreshold: threshold,
            scoredCount: ownScore ? 1 : 0,
            totalStudents: 1,
            averageScore: finalScore,
            studentInitialScore: ownScore ? Number(ownScore.initialScore) : null,
            studentRemedialScore: ownScore ? toNumberOrNull(ownScore.remedialScore) : null,
            studentFinalScore: finalScore,
            studentIsPassed:
              finalScore !== null && threshold !== null ? finalScore >= threshold : null,
            studentNotes: ownScore?.notes ?? null,
          } satisfies AssessmentListItemDto
        }

        const avg =
          scores.length > 0
            ? roundScore(
                scores.reduce((acc, s) => acc + Number(s.finalScore), 0) / scores.length,
              )
            : null

        return {
          id: row.id,
          subjectAssignmentId: row.subjectAssignmentId,
          categoryId: row.categoryId,
          categoryName: row.categoryName,
          categoryType: row.categoryType,
          categoryWeight: Number(row.categoryWeight),
          classId: assignment.classId,
          className: assignment.className,
          subjectCode: assignment.subjectCode,
          subjectName: assignment.subjectName,
          teacherId: assignment.teacherId,
          teacherName: assignment.teacherName,
          title: row.title,
          date: row.date,
          passingThreshold: threshold,
          scoredCount: scores.length,
          totalStudents: studentCountByClass.get(assignment.classId) ?? 0,
          averageScore: avg,
          studentInitialScore: null,
          studentRemedialScore: null,
          studentFinalScore: null,
          studentIsPassed: null,
          studentNotes: null,
        } satisfies AssessmentListItemDto
      })
      .filter((item): item is AssessmentListItemDto => item !== null)

    if (trimmedSearch) {
      items = items.filter(
        (item) =>
          item.title.toLowerCase().includes(trimmedSearch) ||
          item.categoryName.toLowerCase().includes(trimmedSearch) ||
          item.className.toLowerCase().includes(trimmedSearch) ||
          item.subjectName.toLowerCase().includes(trimmedSearch) ||
          item.teacherName.toLowerCase().includes(trimmedSearch),
      )
    }

    items = sortAssessmentRows(items, params.sortBy || 'date', params.sortDir)
    const pagedItems = items.slice(offset, offset + params.pageSize)

    return {
      activeAcademicYear,
      gradingRule,
      tab: 'assessments',
      isStudentView,
      studentProfile,
      classes: classOptions,
      assignments: allowedAssignments,
      categories: allAllowedCategories,
      assessments: {
        items: pagedItems,
        total: items.length,
      },
      recap: { items: [], total: 0 },
    }
  }

  // Tab Rekap Nilai Akhir (dengan pembobotan di server)
  let recapRows = await computeGradeRecapRows({
    academicYearId: activeAcademicYear.id,
    assignments: filteredAssignments,
    gradingRule,
    onlyStudentId,
  })

  if (trimmedSearch) {
    recapRows = recapRows.filter(
      (item) =>
        item.studentName.toLowerCase().includes(trimmedSearch) ||
        item.nisn.toLowerCase().includes(trimmedSearch) ||
        item.className.toLowerCase().includes(trimmedSearch) ||
        item.subjectName.toLowerCase().includes(trimmedSearch) ||
        item.subjectCode.toLowerCase().includes(trimmedSearch) ||
        item.teacherName.toLowerCase().includes(trimmedSearch),
    )
  }

  recapRows = sortGradeRecapRows(
    recapRows,
    params.sortBy || (isStudentView ? 'subjectName' : 'studentName'),
    params.sortDir,
  )
  const pagedRecap = recapRows.slice(offset, offset + params.pageSize)

  return {
    activeAcademicYear,
    gradingRule,
    tab: 'recap',
    isStudentView,
    studentProfile,
    classes: classOptions,
    assignments: allowedAssignments,
    categories: allAllowedCategories,
    assessments: { items: [], total: 0 },
    recap: {
      items: pagedRecap,
      total: recapRows.length,
    },
  }
}

// ============================================================================
// 4. CRUD ASESMEN & INPUT NILAI SISWA (khusus Guru pemilik penugasan)
// ============================================================================

export async function createAssessment(
  payload: SaveAssessmentPayload,
  user: AuthUser,
): Promise<ServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const [activeAcademicYear, gradingRule] = await Promise.all([
    getActiveAcademicYear(),
    getGradingRuleSettings(),
  ])

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Tahun ajaran aktif belum diatur oleh Admin sekolah.',
    }
  }

  if (!gradingRule.configured || gradingRule.minScore === null || gradingRule.maxScore === null) {
    return {
      ok: false,
      status: 400,
      code: 'GRADING_SETTINGS_UNCONFIGURED',
      message: 'Pengaturan penilaian sekolah belum diisi oleh Admin.',
    }
  }

  // Pastikan penugasan mengajar & kategori penilaian milik Guru ini
  const categoryRows = await db
    .select({
      categoryId: assessmentCategories.id,
      assignmentId: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(assessmentCategories)
    .innerJoin(subjectAssignments, eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id))
    .where(
      and(
        eq(assessmentCategories.id, payload.categoryId),
        eq(subjectAssignments.id, payload.subjectAssignmentId),
      ),
    )
    .limit(1)

  const match = categoryRows[0]
  if (!match || match.academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 404,
      code: 'CATEGORY_NOT_FOUND',
      message: 'Kategori penilaian tidak ditemukan untuk penugasan mengajar tersebut.',
    }
  }

  if (match.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat membuat asesmen untuk mata pelajaran yang Anda ampu.',
    }
  }

  // Validasi batas ketercapaian berada dalam rentang nilai yang diatur Admin
  if (
    payload.passingThreshold !== null &&
    !isScoreInRange(payload.passingThreshold, gradingRule.minScore, gradingRule.maxScore)
  ) {
    return {
      ok: false,
      status: 400,
      code: 'THRESHOLD_OUT_OF_RANGE',
      message: `Batas ketercapaian harus berada di antara ${gradingRule.minScore} dan ${gradingRule.maxScore}.`,
    }
  }

  const now = new Date()
  const inserted = await db
    .insert(assessments)
    .values({
      categoryId: payload.categoryId,
      title: payload.title.trim(),
      date: payload.date,
      passingThreshold:
        payload.passingThreshold !== null ? toFixedDecimalString(payload.passingThreshold) : null,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: assessments.id })

  return {
    ok: true,
    data: {
      id: inserted[0].id,
      message: 'Asesmen berhasil dibuat. Silakan lanjutkan mengisi nilai siswa.',
    },
  }
}

export async function updateAssessment(
  assessmentId: string,
  payload: SaveAssessmentPayload,
  user: AuthUser,
): Promise<ServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const gradingRule = await getGradingRuleSettings()
  if (!gradingRule.configured || gradingRule.minScore === null || gradingRule.maxScore === null) {
    return {
      ok: false,
      status: 400,
      code: 'GRADING_SETTINGS_UNCONFIGURED',
      message: 'Pengaturan penilaian sekolah belum diisi oleh Admin.',
    }
  }

  const existingRows = await db
    .select({
      id: assessments.id,
      subjectAssignmentId: assessmentCategories.subjectAssignmentId,
      teacherId: subjectAssignments.teacherId,
    })
    .from(assessments)
    .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
    .innerJoin(subjectAssignments, eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id))
    .where(eq(assessments.id, assessmentId))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'ASSESSMENT_NOT_FOUND',
      message: 'Data asesmen tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak mengubah asesmen milik guru lain.',
    }
  }

  // Pastikan kategori baru masih berada pada penugasan yang sama milik Guru ini
  const targetCatRows = await db
    .select({ id: assessmentCategories.id })
    .from(assessmentCategories)
    .where(
      and(
        eq(assessmentCategories.id, payload.categoryId),
        eq(assessmentCategories.subjectAssignmentId, existing.subjectAssignmentId),
      ),
    )
    .limit(1)

  if (!targetCatRows[0]) {
    return {
      ok: false,
      status: 400,
      code: 'CATEGORY_MISMATCH',
      message: 'Kategori penilaian harus berasal dari kelas dan mata pelajaran yang sama.',
    }
  }

  if (
    payload.passingThreshold !== null &&
    !isScoreInRange(payload.passingThreshold, gradingRule.minScore, gradingRule.maxScore)
  ) {
    return {
      ok: false,
      status: 400,
      code: 'THRESHOLD_OUT_OF_RANGE',
      message: `Batas ketercapaian harus berada di antara ${gradingRule.minScore} dan ${gradingRule.maxScore}.`,
    }
  }

  await db
    .update(assessments)
    .set({
      categoryId: payload.categoryId,
      title: payload.title.trim(),
      date: payload.date,
      passingThreshold:
        payload.passingThreshold !== null ? toFixedDecimalString(payload.passingThreshold) : null,
      updatedAt: new Date(),
    })
    .where(eq(assessments.id, assessmentId))

  return {
    ok: true,
    data: {
      id: assessmentId,
      message: 'Data asesmen berhasil diperbarui.',
    },
  }
}

export async function deleteAssessment(
  assessmentId: string,
  user: AuthUser,
): Promise<ServiceResult<{ id: string; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      teacherId: subjectAssignments.teacherId,
    })
    .from(assessments)
    .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
    .innerJoin(subjectAssignments, eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id))
    .where(eq(assessments.id, assessmentId))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'ASSESSMENT_NOT_FOUND',
      message: 'Data asesmen tidak ditemukan.',
    }
  }

  if (existing.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menghapus asesmen yang Anda buat sendiri.',
    }
  }

  await db.delete(assessments).where(eq(assessments.id, assessmentId))

  return {
    ok: true,
    data: {
      id: assessmentId,
      message: `Asesmen "${existing.title}" beserta seluruh nilai siswanya berhasil dihapus.`,
    },
  }
}

export async function getAssessmentDetail(
  assessmentId: string,
  user: AuthUser,
): Promise<ServiceResult<AssessmentDetailResponse>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const [activeAcademicYear, gradingRule] = await Promise.all([
    getActiveAcademicYear(),
    getGradingRuleSettings(),
  ])

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Tahun ajaran aktif belum diatur.',
    }
  }

  const rows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      date: assessments.date,
      passingThreshold: assessments.passingThreshold,
      categoryId: assessmentCategories.id,
      categoryName: assessmentCategories.name,
      categoryType: assessmentCategories.type,
      categoryWeight: assessmentCategories.weight,
      subjectAssignmentId: subjectAssignments.id,
      academicYearId: subjectAssignments.academicYearId,
      classId: classes.id,
      className: classes.name,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
    })
    .from(assessments)
    .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
    .innerJoin(subjectAssignments, eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(eq(assessments.id, assessmentId))
    .limit(1)

  const item = rows[0]
  if (!item) {
    return {
      ok: false,
      status: 404,
      code: 'ASSESSMENT_NOT_FOUND',
      message: 'Asesmen tidak ditemukan.',
    }
  }

  // Hak akses di server: Guru hanya miliknya (kecuali Admin & Kepala Sekolah baca saja)
  if (user.role === USER_ROLES.TEACHER && item.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengakses asesmen pada mata pelajaran yang Anda ampu.',
    }
  }

  if (user.role === USER_ROLES.STUDENT) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Siswa tidak dapat melihat daftar nilai siswa lain.',
    }
  }

  const [classStudents, existingScores] = await Promise.all([
    db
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
          eq(classMembers.classId, item.classId),
          eq(classMembers.academicYearId, item.academicYearId),
          eq(students.isActive, true),
        ),
      )
      .orderBy(asc(students.name)),
    db
      .select({
        studentId: studentScores.studentId,
        initialScore: studentScores.initialScore,
        remedialScore: studentScores.remedialScore,
        finalScore: studentScores.finalScore,
        notes: studentScores.notes,
      })
      .from(studentScores)
      .where(eq(studentScores.assessmentId, item.id)),
  ])

  const scoreMap = new Map(existingScores.map((s) => [s.studentId, s]))
  const effectiveThreshold = toNumberOrNull(item.passingThreshold) ?? gradingRule.passingGrade

  const scores: StudentScoreRowDto[] = classStudents.map((student) => {
    const existing = scoreMap.get(student.studentId)
    const initialScore = existing ? Number(existing.initialScore) : null
    const remedialScore = existing ? toNumberOrNull(existing.remedialScore) : null
    const finalScore = existing ? Number(existing.finalScore) : null

    return {
      studentId: student.studentId,
      nisn: student.nisn,
      studentName: student.studentName,
      gender: student.gender,
      initialScore,
      remedialScore,
      finalScore,
      isPassed:
        finalScore !== null && effectiveThreshold !== null
          ? finalScore >= effectiveThreshold
          : null,
      notes: existing?.notes ?? '',
    }
  })

  const scoredValues = scores
    .map((s) => s.finalScore)
    .filter((v): v is number => v !== null)

  const averageScore =
    scoredValues.length > 0
      ? roundScore(scoredValues.reduce((acc, v) => acc + v, 0) / scoredValues.length)
      : null

  return {
    ok: true,
    data: {
      activeAcademicYear,
      gradingRule,
      canEdit: user.role === USER_ROLES.TEACHER && item.teacherId === user.id,
      assessment: {
        id: item.id,
        subjectAssignmentId: item.subjectAssignmentId,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        categoryType: item.categoryType,
        categoryWeight: Number(item.categoryWeight),
        classId: item.classId,
        className: item.className,
        subjectCode: item.subjectCode,
        subjectName: item.subjectName,
        teacherId: item.teacherId,
        teacherName: item.teacherName,
        title: item.title,
        date: item.date,
        passingThreshold: effectiveThreshold,
        scoredCount: scoredValues.length,
        totalStudents: classStudents.length,
        averageScore,
        studentInitialScore: null,
        studentRemedialScore: null,
        studentFinalScore: null,
        studentIsPassed: null,
        studentNotes: null,
      },
      scores,
    },
  }
}

export async function saveAssessmentScores(
  assessmentId: string,
  payload: SaveAssessmentScoresPayload,
  user: AuthUser,
): Promise<ServiceResult<{ assessmentId: string; savedCount: number; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const gradingRule = await getGradingRuleSettings()
  if (
    !gradingRule.configured ||
    gradingRule.minScore === null ||
    gradingRule.maxScore === null ||
    gradingRule.remedialRule === null
  ) {
    return {
      ok: false,
      status: 400,
      code: 'GRADING_SETTINGS_UNCONFIGURED',
      message: 'Pengaturan penilaian (rentang nilai & aturan remedial) belum diisi oleh Admin.',
    }
  }

  const assessmentRows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      classId: subjectAssignments.classId,
      academicYearId: subjectAssignments.academicYearId,
      teacherId: subjectAssignments.teacherId,
    })
    .from(assessments)
    .innerJoin(assessmentCategories, eq(assessments.categoryId, assessmentCategories.id))
    .innerJoin(subjectAssignments, eq(assessmentCategories.subjectAssignmentId, subjectAssignments.id))
    .where(eq(assessments.id, assessmentId))
    .limit(1)

  const target = assessmentRows[0]
  if (!target) {
    return {
      ok: false,
      status: 404,
      code: 'ASSESSMENT_NOT_FOUND',
      message: 'Data asesmen tidak ditemukan.',
    }
  }

  if (target.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat menginput nilai untuk asesmen pada kelas yang Anda ampu.',
    }
  }

  // Ambil seluruh siswa aktif pada kelas tersebut untuk verifikasi keanggotaan
  const classStudentRows = await db
    .select({
      studentId: students.id,
      studentName: students.name,
    })
    .from(classMembers)
    .innerJoin(students, eq(classMembers.studentId, students.id))
    .where(
      and(
        eq(classMembers.classId, target.classId),
        eq(classMembers.academicYearId, target.academicYearId),
        eq(students.isActive, true),
      ),
    )

  const studentNameMap = new Map(classStudentRows.map((row) => [row.studentId, row.studentName]))
  const minScore = gradingRule.minScore
  const maxScore = gradingRule.maxScore
  const remedialRule = gradingRule.remedialRule
  const remedialMaxScore = gradingRule.remedialMaxScore

  // Validasi semua baris nilai sebelum masuk transaksi database
  const seenStudentIds = new Set<string>()
  const preparedRows: Array<{
    studentId: string
    initialScore: string
    remedialScore: string | null
    finalScore: string
    notes: string | null
  }> = []

  for (const entry of payload.scores) {
    if (seenStudentIds.has(entry.studentId)) {
      return {
        ok: false,
        status: 400,
        code: 'DUPLICATE_STUDENT_SCORE',
        message: 'Terdapat data siswa ganda dalam pengiriman nilai.',
      }
    }
    seenStudentIds.add(entry.studentId)

    const studentName = studentNameMap.get(entry.studentId)
    if (!studentName) {
      return {
        ok: false,
        status: 400,
        code: 'INVALID_STUDENT_MEMBER',
        message: 'Salah satu siswa bukan anggota aktif kelas ini.',
      }
    }

    if (!isScoreInRange(entry.initialScore, minScore, maxScore)) {
      return {
        ok: false,
        status: 400,
        code: 'SCORE_OUT_OF_RANGE',
        message: `Nilai awal untuk ${studentName} (${entry.initialScore}) di luar rentang yang ditetapkan (${minScore}–${maxScore}).`,
      }
    }

    if (
      entry.remedialScore !== null &&
      !isScoreInRange(entry.remedialScore, minScore, maxScore)
    ) {
      return {
        ok: false,
        status: 400,
        code: 'REMEDIAL_SCORE_OUT_OF_RANGE',
        message: `Nilai remedial untuk ${studentName} (${entry.remedialScore}) di luar rentang yang ditetapkan (${minScore}–${maxScore}).`,
      }
    }

    const computedFinal = calculateRemedialFinalScore({
      initialScore: entry.initialScore,
      remedialScore: entry.remedialScore,
      remedialRule,
      remedialMaxScore,
    })

    preparedRows.push({
      studentId: entry.studentId,
      initialScore: toFixedDecimalString(entry.initialScore),
      remedialScore:
        entry.remedialScore !== null ? toFixedDecimalString(entry.remedialScore) : null,
      finalScore: toFixedDecimalString(computedFinal),
      notes: entry.notes,
    })
  }

  // Pastikan seluruh siswa aktif di kelas sudah memiliki nilai (tolak nilai kosong)
  if (classStudentRows.length > 0 && preparedRows.length < classStudentRows.length) {
    const missingCount = classStudentRows.length - preparedRows.length
    return {
      ok: false,
      status: 400,
      code: 'INCOMPLETE_SCORES',
      message: `Masih ada ${missingCount} siswa yang nilainya kosong. Lengkapi nilai seluruh siswa terlebih dahulu.`,
    }
  }

  const now = new Date()

  // Simpan seluruh nilai siswa secara atomik dalam satu transaksi database
  await db.transaction(async (tx) => {
    for (const row of preparedRows) {
      await tx
        .insert(studentScores)
        .values({
          assessmentId: target.id,
          studentId: row.studentId,
          initialScore: row.initialScore,
          remedialScore: row.remedialScore,
          finalScore: row.finalScore,
          notes: row.notes,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [studentScores.assessmentId, studentScores.studentId],
          set: {
            initialScore: row.initialScore,
            remedialScore: row.remedialScore,
            finalScore: row.finalScore,
            notes: row.notes,
            updatedAt: now,
          },
        })
    }
  })

  return {
    ok: true,
    data: {
      assessmentId: target.id,
      savedCount: preparedRows.length,
      message: `Nilai ${preparedRows.length} siswa untuk "${target.title}" berhasil disimpan.`,
    },
  }
}

// ============================================================================
// 5. KELAS PERWALIAN (/kelas-perwalian) — Hanya Wali Kelas (Baca Saja)
// ============================================================================

export async function getHomeroomClassRecap(
  params: HomeroomClassSearchParams,
  user: AuthUser,
): Promise<ServiceResult<HomeroomClassResponse>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const activeMonth = params.month || getCurrentYearMonth()
  const [activeAcademicYear, ruleSummaries] = await Promise.all([
    getActiveAcademicYear(),
    getSchoolRuleSummaries(),
  ])

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        activeAcademicYear: null,
        homeroomClasses: [],
        selectedClass: null,
        tab: params.tab,
        period: params.period,
        month: activeMonth,
        gradingRule: ruleSummaries.gradingRule,
        attendanceRule: ruleSummaries.attendanceRule,
        assignments: [],
        gradeRecap: { items: [], total: 0 },
        attendanceRecap: { items: [], total: 0, totals: emptyAttendanceTotals() },
      },
    }
  }

  // Penentuan status Wali Kelas wajib langsung dari kolom wali_kelas_id di tabel kelas pada server
  const homeroomRows = await db
    .select({
      id: classes.id,
      name: classes.name,
      gradeLevel: classes.gradeLevel,
    })
    .from(classes)
    .where(
      and(
        eq(classes.homeroomTeacherId, user.id),
        eq(classes.academicYearId, activeAcademicYear.id),
      ),
    )
    .orderBy(asc(classes.name))

  if (homeroomRows.length === 0) {
    return {
      ok: false,
      status: 403,
      code: 'NOT_HOMEROOM_TEACHER',
      message: 'Halaman Kelas Perwalian hanya dapat diakses oleh guru yang ditugaskan sebagai Wali Kelas.',
    }
  }

  const homeroomClassIds = homeroomRows.map((row) => row.id)

  // Jika pengguna mencoba meminta classId milik kelas lain, tolak di server
  if (params.classId && isUuid(params.classId) && !homeroomClassIds.includes(params.classId)) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_HOMEROOM_CLASS',
      message: 'Anda hanya dapat melihat data untuk kelas perwalian Anda sendiri.',
    }
  }

  const [allAssignments, memberRows] = await Promise.all([
    loadAssignmentOptionsWithWeights(activeAcademicYear.id, { classIds: homeroomClassIds }),
    db
      .select({
        classId: classMembers.classId,
        studentId: classMembers.studentId,
      })
      .from(classMembers)
      .innerJoin(students, eq(classMembers.studentId, students.id))
      .where(
        and(
          eq(classMembers.academicYearId, activeAcademicYear.id),
          inArray(classMembers.classId, homeroomClassIds),
          eq(students.isActive, true),
        ),
      ),
  ])

  const studentCountMap = new Map<string, number>()
  for (const m of memberRows) {
    studentCountMap.set(m.classId, (studentCountMap.get(m.classId) ?? 0) + 1)
  }

  const subjectCountMap = new Map<string, number>()
  for (const a of allAssignments) {
    subjectCountMap.set(a.classId, (subjectCountMap.get(a.classId) ?? 0) + 1)
  }

  const homeroomClasses: HomeroomClassSummaryDto[] = homeroomRows.map((row) => ({
    id: row.id,
    name: row.name,
    gradeLevel: row.gradeLevel,
    studentCount: studentCountMap.get(row.id) ?? 0,
    subjectCount: subjectCountMap.get(row.id) ?? 0,
  }))

  const selectedClass =
    (params.classId && isUuid(params.classId)
      ? homeroomClasses.find((item) => item.id === params.classId)
      : undefined) ?? homeroomClasses[0]

  const classAssignments = allAssignments.filter((item) => item.classId === selectedClass.id)
  const targetAssignments =
    params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)
      ? classAssignments.filter((item) => item.id === params.subjectAssignmentId)
      : classAssignments

  const trimmedSearch = params.search.trim().toLowerCase()
  const offset = (params.page - 1) * params.pageSize

  // Tab Rekap Nilai lintas mata pelajaran kelas perwalian (baca saja)
  if (params.tab === 'grades') {
    let gradeItems: GradeRecapRowDto[] = ruleSummaries.gradingRule.configured
      ? await computeGradeRecapRows({
          academicYearId: activeAcademicYear.id,
          assignments: targetAssignments,
          gradingRule: ruleSummaries.gradingRule,
        })
      : []

    if (trimmedSearch) {
      gradeItems = gradeItems.filter(
        (item) =>
          item.studentName.toLowerCase().includes(trimmedSearch) ||
          item.nisn.toLowerCase().includes(trimmedSearch) ||
          item.subjectName.toLowerCase().includes(trimmedSearch) ||
          item.teacherName.toLowerCase().includes(trimmedSearch),
      )
    }

    gradeItems = sortGradeRecapRows(gradeItems, params.sortBy || 'studentName', params.sortDir)
    const pagedGrades = gradeItems.slice(offset, offset + params.pageSize)

    return {
      ok: true,
      data: {
        activeAcademicYear,
        homeroomClasses,
        selectedClass,
        tab: 'grades',
        period: params.period,
        month: activeMonth,
        gradingRule: ruleSummaries.gradingRule,
        attendanceRule: ruleSummaries.attendanceRule,
        assignments: classAssignments,
        gradeRecap: {
          items: pagedGrades,
          total: gradeItems.length,
        },
        attendanceRecap: { items: [], total: 0, totals: emptyAttendanceTotals() },
      },
    }
  }

  // Tab Rekap Presensi lintas mata pelajaran kelas perwalian (baca saja)
  if (!ruleSummaries.attendanceRule.configured || targetAssignments.length === 0) {
    return {
      ok: true,
      data: {
        activeAcademicYear,
        homeroomClasses,
        selectedClass,
        tab: 'attendance',
        period: params.period,
        month: activeMonth,
        gradingRule: ruleSummaries.gradingRule,
        attendanceRule: ruleSummaries.attendanceRule,
        assignments: classAssignments,
        gradeRecap: { items: [], total: 0 },
        attendanceRecap: { items: [], total: 0, totals: emptyAttendanceTotals() },
      },
    }
  }

  const targetAssignmentIds = targetAssignments.map((item) => item.id)
  const attendanceConditions = [inArray(teachingJournals.subjectAssignmentId, targetAssignmentIds)]
  if (params.period === 'month') {
    const { startDate, endDate } = getMonthDateRange(activeMonth)
    attendanceConditions.push(gte(teachingJournals.date, startDate))
    attendanceConditions.push(lte(teachingJournals.date, endDate))
  }

  const rawAttendance = await db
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

  const sickCountsAsPresent = Boolean(ruleSummaries.attendanceRule.sickCountsAsPresent)
  const excusedCountsAsPresent = Boolean(ruleSummaries.attendanceRule.excusedCountsAsPresent)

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

  for (const row of rawAttendance) {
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

  let attendanceItems: AttendanceRecapRowDto[] = Array.from(grouped.entries()).map(
    ([rowKey, entry]) => ({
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
      ...calculateAttendanceMetrics({
        presentCount: entry.presentCount,
        sickCount: entry.sickCount,
        excusedCount: entry.excusedCount,
        absentCount: entry.absentCount,
        sickCountsAsPresent,
        excusedCountsAsPresent,
      }),
    }),
  )

  if (trimmedSearch) {
    attendanceItems = attendanceItems.filter(
      (item) =>
        item.studentName.toLowerCase().includes(trimmedSearch) ||
        item.nisn.toLowerCase().includes(trimmedSearch) ||
        item.subjectName.toLowerCase().includes(trimmedSearch) ||
        (item.teacherName ?? '').toLowerCase().includes(trimmedSearch),
    )
  }

  const factor = params.sortDir === 'desc' ? -1 : 1
  attendanceItems.sort((a, b) => {
    switch (params.sortBy) {
      case 'subjectName':
        return (
          (a.subjectName.localeCompare(b.subjectName) ||
            a.studentName.localeCompare(b.studentName)) * factor
        )
      case 'totalMeetings':
        return (
          (a.totalMeetings - b.totalMeetings || a.studentName.localeCompare(b.studentName)) * factor
        )
      case 'attendancePercentage':
        return (
          (a.attendancePercentage - b.attendancePercentage ||
            a.studentName.localeCompare(b.studentName)) * factor
        )
      case 'studentName':
      default:
        return (
          (a.studentName.localeCompare(b.studentName) ||
            a.subjectName.localeCompare(b.subjectName)) * factor
        )
    }
  })

  const pagedAttendance = attendanceItems.slice(offset, offset + params.pageSize)

  return {
    ok: true,
    data: {
      activeAcademicYear,
      homeroomClasses,
      selectedClass,
      tab: 'attendance',
      period: params.period,
      month: activeMonth,
      gradingRule: ruleSummaries.gradingRule,
      attendanceRule: ruleSummaries.attendanceRule,
      assignments: classAssignments,
      gradeRecap: { items: [], total: 0 },
      attendanceRecap: {
        items: pagedAttendance,
        total: attendanceItems.length,
        totals: calculateAttendanceMetrics({
          presentCount: totalPresent,
          sickCount: totalSick,
          excusedCount: totalExcused,
          absentCount: totalAbsent,
          sickCountsAsPresent,
          excusedCountsAsPresent,
        }),
      },
    },
  }
}
