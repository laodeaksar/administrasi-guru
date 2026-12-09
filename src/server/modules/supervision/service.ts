import { and, asc, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  assessmentCategories,
  assessments,
  classes,
  studentAttendances,
  studentScores,
  subjectAssignments,
  subjects,
  supervisionNotes,
  teachingDocuments,
  teachingJournals,
  users,
} from '@/server/db/schema'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import {
  getTeachingDocumentDetail,
  reviewTeachingDocument,
} from '@/server/modules/teaching-document/service'
import { USER_ROLES } from '@/shared/constants/roles'
import type { SupervisionDocumentAggregateStatus } from '@/shared/constants/supervision'
import type { TeachingDocumentStatus } from '@/shared/constants/teaching-document'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import type {
  SupervisionReviewPayload,
  SupervisionSearchParams,
} from '@/shared/schemas/supervision'
import type { AuthUser } from '@/shared/types/auth'
import type {
  SupervisionDocumentQueueItemDto,
  SupervisionOverviewResponse,
  SupervisionSummaryDto,
  SupervisionTeacherRowDto,
} from '@/shared/types/supervision'
import type { TeachingDocumentDetailDto } from '@/shared/types/teaching-document'

// Layanan bisnis Supervisi Digital (Tahap 3 — Tahap E).
// Hak akses wajib di server:
// - Kepala Sekolah: baca kelengkapan, buka detail perangkat ajar, setujui/kembalikan dengan catatan, ekspor laporan
// - Admin: hanya membaca ringkasan kelengkapan & status perangkat ajar serta ekspor laporan (review ditolak 403)
// - Guru & Siswa: ditolak 403 di seluruh endpoint supervisi (Guru melihat catatan supervisi lewat /perangkat-ajar)
// - Tidak ada skor atau nilai penilaian kinerja guru.

export type SupervisionServiceResult<T> =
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

// Menentukan status agregat perangkat ajar & kelengkapan administrasi seorang guru (tanpa skor kinerja)
export function evaluateSupervisionTeacherRow(input: {
  teacherId: string
  teacherName: string
  teacherEmail: string
  teacherNip: string | null
  assignmentCount: number
  draftDocuments: number
  waitingReviewDocuments: number
  approvedDocuments: number
  journalCount: number
  attendanceEntryCount: number
  assessmentCount: number
  scoreEntryCount: number
}): SupervisionTeacherRowDto {
  const totalDocuments =
    input.draftDocuments + input.waitingReviewDocuments + input.approvedDocuments

  let documentStatus: SupervisionDocumentAggregateStatus = 'belum_ada'
  if (totalDocuments === 0) {
    documentStatus = 'belum_ada'
  } else if (input.waitingReviewDocuments > 0) {
    documentStatus = 'menunggu_review'
  } else if (input.approvedDocuments > 0) {
    documentStatus = 'disetujui'
  } else {
    documentStatus = 'draft'
  }

  const hasJournal = input.journalCount > 0
  const hasAttendance = input.attendanceEntryCount > 0
  const hasGrades = input.assessmentCount > 0 && input.scoreEntryCount > 0
  const hasApprovedDocument = input.approvedDocuments > 0
  const isComplete =
    input.assignmentCount > 0 && hasApprovedDocument && hasJournal && hasAttendance && hasGrades

  return {
    teacherId: input.teacherId,
    teacherName: input.teacherName,
    teacherEmail: input.teacherEmail,
    teacherNip: input.teacherNip,
    assignmentCount: input.assignmentCount,
    totalDocuments,
    draftDocuments: input.draftDocuments,
    waitingReviewDocuments: input.waitingReviewDocuments,
    approvedDocuments: input.approvedDocuments,
    documentStatus,
    journalCount: input.journalCount,
    attendanceEntryCount: input.attendanceEntryCount,
    assessmentCount: input.assessmentCount,
    scoreEntryCount: input.scoreEntryCount,
    hasJournal,
    hasAttendance,
    hasGrades,
    hasApprovedDocument,
    isComplete,
  }
}

function ensureSupervisionViewerRole(user: AuthUser): { ok: true } | {
  ok: false
  status: 403
  code: string
  message: string
} {
  if (user.role === USER_ROLES.HEADMASTER || user.role === USER_ROLES.ADMIN) {
    return { ok: true }
  }
  return {
    ok: false,
    status: 403,
    code: 'FORBIDDEN',
    message: 'Halaman Supervisi Digital hanya dapat diakses oleh Kepala Sekolah dan Admin.',
  }
}

function ensureHeadmasterOnlyRole(user: AuthUser): { ok: true } | {
  ok: false
  status: 403
  code: string
  message: string
} {
  if (user.role === USER_ROLES.HEADMASTER) {
    return { ok: true }
  }
  return {
    ok: false,
    status: 403,
    code: 'FORBIDDEN',
    message: 'Hanya Kepala Sekolah yang berwenang meninjau, menyetujui, atau mengembalikan perangkat ajar.',
  }
}

// Mengambil ringkasan supervisi lengkap: kelengkapan per guru + daftar perangkat ajar pada periode terpilih
export async function getSupervisionOverview(
  searchState: SupervisionSearchParams,
  user: AuthUser,
  options?: { skipPagination?: boolean },
): Promise<SupervisionServiceResult<SupervisionOverviewResponse>> {
  const roleCheck = ensureSupervisionViewerRole(user)
  if (!roleCheck.ok) return roleCheck

  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  const period = searchState.period
  const activeMonth = period === 'month' ? searchState.month || getCurrentYearMonth() : ''
  const canReview = user.role === USER_ROLES.HEADMASTER
  const isReadOnly = user.role === USER_ROLES.ADMIN

  const emptySummary: SupervisionSummaryDto = {
    totalTeachers: 0,
    completeTeacherCount: 0,
    incompleteTeacherCount: 0,
    teachersWithoutDocumentsCount: 0,
    totalDocumentsCount: 0,
    draftDocumentsCount: 0,
    waitingReviewDocumentsCount: 0,
    approvedDocumentsCount: 0,
  }

  if (!activeAcademicYear) {
    return {
      ok: true,
      data: {
        activeAcademicYear: null,
        period,
        month: activeMonth,
        canReview,
        isReadOnly,
        summary: emptySummary,
        teachers: { items: [], total: 0 },
        documents: { items: [], total: 0 },
        teacherOptions: [],
      },
    }
  }

  const dateRange = period === 'month' && activeMonth ? getMonthDateRange(activeMonth) : null
  const reviewerUsers = alias(users, 'supervision_reviewer_users')

  const journalConditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]
  if (dateRange) {
    journalConditions.push(
      gte(teachingJournals.date, dateRange.startDate),
      lte(teachingJournals.date, dateRange.endDate),
    )
  }

  const assessmentConditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]
  if (dateRange) {
    assessmentConditions.push(
      gte(assessments.date, dateRange.startDate),
      lte(assessments.date, dateRange.endDate),
    )
  }

  const [
    teacherUsers,
    assignmentCountRows,
    journalCountRows,
    attendanceCountRows,
    assessmentCountRows,
    scoreCountRows,
    documentRows,
  ] = await Promise.all([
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
        teacherId: subjectAssignments.teacherId,
        count: sql<number>`count(*)::int`,
      })
      .from(subjectAssignments)
      .where(eq(subjectAssignments.academicYearId, activeAcademicYear.id))
      .groupBy(subjectAssignments.teacherId),
    db
      .select({
        teacherId: subjectAssignments.teacherId,
        count: sql<number>`count(*)::int`,
      })
      .from(teachingJournals)
      .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
      .where(and(...journalConditions))
      .groupBy(subjectAssignments.teacherId),
    db
      .select({
        teacherId: subjectAssignments.teacherId,
        count: sql<number>`count(*)::int`,
      })
      .from(studentAttendances)
      .innerJoin(teachingJournals, eq(studentAttendances.teachingJournalId, teachingJournals.id))
      .innerJoin(subjectAssignments, eq(teachingJournals.subjectAssignmentId, subjectAssignments.id))
      .where(and(...journalConditions))
      .groupBy(subjectAssignments.teacherId),
    db
      .select({
        teacherId: subjectAssignments.teacherId,
        count: sql<number>`count(*)::int`,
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
        count: sql<number>`count(*)::int`,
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
    db
      .select({
        id: teachingDocuments.id,
        subjectAssignmentId: teachingDocuments.subjectAssignmentId,
        teacherId: subjectAssignments.teacherId,
        teacherName: users.name,
        teacherNip: users.nip,
        classId: classes.id,
        className: classes.name,
        subjectCode: subjects.code,
        subjectName: subjects.name,
        type: teachingDocuments.type,
        title: teachingDocuments.title,
        status: teachingDocuments.status,
        submittedAt: teachingDocuments.submittedAt,
        reviewedAt: teachingDocuments.reviewedAt,
        reviewedByName: reviewerUsers.name,
        reviewNotes: teachingDocuments.reviewNotes,
        storageKey: teachingDocuments.storageKey,
        updatedAt: teachingDocuments.updatedAt,
      })
      .from(teachingDocuments)
      .innerJoin(
        subjectAssignments,
        eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id),
      )
      .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
      .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
      .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
      .leftJoin(reviewerUsers, eq(teachingDocuments.reviewedById, reviewerUsers.id))
      .where(eq(subjectAssignments.academicYearId, activeAcademicYear.id))
      .orderBy(desc(teachingDocuments.submittedAt), desc(teachingDocuments.updatedAt)),
  ])

  // Hitung jumlah riwayat catatan supervisi per dokumen
  const docIds = documentRows.map((d) => d.id)
  const historyCountByDoc = new Map<string, number>()
  if (docIds.length > 0) {
    const historyCountRows = await db
      .select({
        teachingDocumentId: supervisionNotes.teachingDocumentId,
        count: sql<number>`count(*)::int`,
      })
      .from(supervisionNotes)
      .where(inArray(supervisionNotes.teachingDocumentId, docIds))
      .groupBy(supervisionNotes.teachingDocumentId)

    for (const row of historyCountRows) {
      historyCountByDoc.set(row.teachingDocumentId, Number(row.count ?? 0))
    }
  }

  // Indeks hitungan per guru
  const assignmentByTeacher = new Map(assignmentCountRows.map((r) => [r.teacherId, Number(r.count ?? 0)]))
  const journalByTeacher = new Map(journalCountRows.map((r) => [r.teacherId, Number(r.count ?? 0)]))
  const attendanceByTeacher = new Map(attendanceCountRows.map((r) => [r.teacherId, Number(r.count ?? 0)]))
  const assessmentByTeacher = new Map(assessmentCountRows.map((r) => [r.teacherId, Number(r.count ?? 0)]))
  const scoreByTeacher = new Map(scoreCountRows.map((r) => [r.teacherId, Number(r.count ?? 0)]))

  const docCountsByTeacher = new Map<
    string,
    { draft: number; waitingReview: number; approved: number }
  >()
  let draftDocumentsCount = 0
  let waitingReviewDocumentsCount = 0
  let approvedDocumentsCount = 0

  for (const doc of documentRows) {
    const bucket = docCountsByTeacher.get(doc.teacherId) ?? {
      draft: 0,
      waitingReview: 0,
      approved: 0,
    }
    if (doc.status === 'draft') {
      bucket.draft += 1
      draftDocumentsCount += 1
    } else if (doc.status === 'menunggu_review') {
      bucket.waitingReview += 1
      waitingReviewDocumentsCount += 1
    } else if (doc.status === 'disetujui') {
      bucket.approved += 1
      approvedDocumentsCount += 1
    }
    docCountsByTeacher.set(doc.teacherId, bucket)
  }

  const allTeacherRows: SupervisionTeacherRowDto[] = teacherUsers.map((teacher) => {
    const docCounts = docCountsByTeacher.get(teacher.id) ?? {
      draft: 0,
      waitingReview: 0,
      approved: 0,
    }
    return evaluateSupervisionTeacherRow({
      teacherId: teacher.id,
      teacherName: teacher.name,
      teacherEmail: teacher.email,
      teacherNip: teacher.nip ?? null,
      assignmentCount: assignmentByTeacher.get(teacher.id) ?? 0,
      draftDocuments: docCounts.draft,
      waitingReviewDocuments: docCounts.waitingReview,
      approvedDocuments: docCounts.approved,
      journalCount: journalByTeacher.get(teacher.id) ?? 0,
      attendanceEntryCount: attendanceByTeacher.get(teacher.id) ?? 0,
      assessmentCount: assessmentByTeacher.get(teacher.id) ?? 0,
      scoreEntryCount: scoreByTeacher.get(teacher.id) ?? 0,
    })
  })

  const summary: SupervisionSummaryDto = {
    totalTeachers: allTeacherRows.length,
    completeTeacherCount: allTeacherRows.filter((row) => row.isComplete).length,
    incompleteTeacherCount: allTeacherRows.filter((row) => !row.isComplete).length,
    teachersWithoutDocumentsCount: allTeacherRows.filter((row) => row.totalDocuments === 0).length,
    totalDocumentsCount: documentRows.length,
    draftDocumentsCount,
    waitingReviewDocumentsCount,
    approvedDocumentsCount,
  }

  // Filter, urutkan, & bagi halaman tabel kelengkapan guru
  const normalizedSearch = searchState.search.trim().toLowerCase()
  let filteredTeachers = allTeacherRows
  if (searchState.teacherId && searchState.teacherId !== 'all') {
    filteredTeachers = filteredTeachers.filter((row) => row.teacherId === searchState.teacherId)
  }
  if (searchState.completenessStatus === 'complete') {
    filteredTeachers = filteredTeachers.filter((row) => row.isComplete)
  } else if (searchState.completenessStatus === 'incomplete') {
    filteredTeachers = filteredTeachers.filter((row) => !row.isComplete)
  }
  if (normalizedSearch && searchState.tab === 'kelengkapan') {
    filteredTeachers = filteredTeachers.filter(
      (row) =>
        row.teacherName.toLowerCase().includes(normalizedSearch) ||
        row.teacherEmail.toLowerCase().includes(normalizedSearch) ||
        (row.teacherNip ?? '').toLowerCase().includes(normalizedSearch),
    )
  }

  const sortDirection = searchState.sortDir === 'desc' ? -1 : 1
  filteredTeachers = [...filteredTeachers].sort((a, b) => {
    switch (searchState.sortBy) {
      case 'assignmentCount':
        return (a.assignmentCount - b.assignmentCount) * sortDirection
      case 'journalCount':
        return (a.journalCount - b.journalCount) * sortDirection
      case 'attendanceEntryCount':
        return (a.attendanceEntryCount - b.attendanceEntryCount) * sortDirection
      case 'assessmentCount':
        return (a.assessmentCount - b.assessmentCount) * sortDirection
      default:
        return a.teacherName.localeCompare(b.teacherName) * sortDirection
    }
  })

  const pagedTeachers = options?.skipPagination
    ? filteredTeachers
    : filteredTeachers.slice(
        (searchState.page - 1) * searchState.pageSize,
        searchState.page * searchState.pageSize,
      )

  // Filter, urutkan, & bagi halaman tabel antrean review perangkat ajar
  let filteredDocs: SupervisionDocumentQueueItemDto[] = documentRows.map((doc) => ({
    id: doc.id,
    subjectAssignmentId: doc.subjectAssignmentId,
    teacherId: doc.teacherId,
    teacherName: doc.teacherName,
    teacherNip: doc.teacherNip ?? null,
    classId: doc.classId,
    className: doc.className,
    subjectCode: doc.subjectCode,
    subjectName: doc.subjectName,
    type: doc.type,
    title: doc.title,
    status: doc.status,
    submittedAt: doc.submittedAt ? doc.submittedAt.toISOString() : null,
    reviewedAt: doc.reviewedAt ? doc.reviewedAt.toISOString() : null,
    reviewedByName: doc.reviewedByName ?? null,
    reviewNotes: doc.reviewNotes ?? null,
    reviewHistoryCount: historyCountByDoc.get(doc.id) ?? 0,
    hasAttachment: Boolean(doc.storageKey),
    canReview:
      canReview && (doc.status === 'menunggu_review' || doc.status === 'disetujui'),
    updatedAt: doc.updatedAt.toISOString(),
  }))

  if (searchState.documentStatus !== 'all') {
    filteredDocs = filteredDocs.filter((doc) => doc.status === searchState.documentStatus)
  }
  if (searchState.documentType !== 'all') {
    filteredDocs = filteredDocs.filter((doc) => doc.type === searchState.documentType)
  }
  if (searchState.teacherId && searchState.teacherId !== 'all') {
    filteredDocs = filteredDocs.filter((doc) => doc.teacherId === searchState.teacherId)
  }
  if (normalizedSearch && searchState.tab === 'antrean') {
    filteredDocs = filteredDocs.filter(
      (doc) =>
        doc.title.toLowerCase().includes(normalizedSearch) ||
        doc.teacherName.toLowerCase().includes(normalizedSearch) ||
        doc.className.toLowerCase().includes(normalizedSearch) ||
        doc.subjectName.toLowerCase().includes(normalizedSearch) ||
        doc.subjectCode.toLowerCase().includes(normalizedSearch),
    )
  }

  filteredDocs = [...filteredDocs].sort((a, b) => {
    if (searchState.sortBy === 'teacherName') {
      return a.teacherName.localeCompare(b.teacherName) * sortDirection
    }
    if (searchState.sortBy === 'updatedAt') {
      return (Date.parse(a.updatedAt) - Date.parse(b.updatedAt)) * sortDirection
    }
    const timeA = Date.parse(a.submittedAt ?? a.updatedAt)
    const timeB = Date.parse(b.submittedAt ?? b.updatedAt)
    return (timeB - timeA) * (searchState.sortBy === 'submittedAt' ? -sortDirection : 1)
  })

  const pagedDocs = options?.skipPagination
    ? filteredDocs
    : filteredDocs.slice(
        (searchState.page - 1) * searchState.pageSize,
        searchState.page * searchState.pageSize,
      )

  return {
    ok: true,
    data: {
      activeAcademicYear,
      period,
      month: activeMonth,
      canReview,
      isReadOnly,
      summary,
      teachers: {
        items: pagedTeachers,
        total: filteredTeachers.length,
      },
      documents: {
        items: pagedDocs,
        total: filteredDocs.length,
      },
      teacherOptions: teacherUsers.map((t) => ({
        id: t.id,
        name: t.name,
        email: t.email,
        nip: t.nip ?? null,
      })),
    },
  }
}

// Membuka detail perangkat ajar untuk ditinjau dari halaman Supervisi — khusus Kepala Sekolah
export async function getSupervisionDocumentDetail(
  documentId: string,
  user: AuthUser,
): Promise<SupervisionServiceResult<TeachingDocumentDetailDto>> {
  const roleCheck = ensureHeadmasterOnlyRole(user)
  if (!roleCheck.ok) return roleCheck

  const result = await getTeachingDocumentDetail(documentId, user)
  if (!result.ok) {
    return {
      ok: false,
      status: result.status === 502 ? 400 : result.status,
      code: result.code,
      message: result.message,
    }
  }
  return result
}

// Menyetujui atau mengembalikan perangkat ajar dari halaman Supervisi — khusus Kepala Sekolah (dicek di server)
export async function reviewSupervisionDocument(
  documentId: string,
  payload: SupervisionReviewPayload,
  user: AuthUser,
): Promise<
  SupervisionServiceResult<{ id: string; status: TeachingDocumentStatus; message: string }>
> {
  const roleCheck = ensureHeadmasterOnlyRole(user)
  if (!roleCheck.ok) return roleCheck

  const result = await reviewTeachingDocument(documentId, payload, user)
  if (!result.ok) {
    return {
      ok: false,
      status: result.status === 502 ? 400 : result.status,
      code: result.code,
      message: result.message,
    }
  }
  return result
}
