import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import {
  academicCalendar,
  academicYears,
  classes,
  schoolSettings,
  subjectAssignments,
  subjects,
  supervisionNotes,
  teachingDocuments,
  teachingSchedules,
  users,
} from '@/server/db/schema'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import {
  deleteMaterialObjectBestEffort,
  downloadMaterialObject,
  getMaterialStorageInfo,
  uploadMaterialObject,
  validateUploadedMaterialFile,
} from '@/server/modules/material/storage'
import {
  buildSemesterCalendarBreakdown,
  computeAssignmentScheduleHint,
} from '@/server/modules/teaching-document/calendar-helper'
import { normalizeSchoolDaysPerWeek } from '@/shared/constants/calendar'
import { USER_ROLES } from '@/shared/constants/roles'
import {
  ACTIVE_TEACHING_DOCUMENT_TYPES,
  type ActiveTeachingDocumentType,
  getDefaultJpMinutesByEducationLevel,
  TEACHING_DOCUMENT_STATUSES,
  TEACHING_DOCUMENT_TYPES,
  type TeachingDocumentStatus,
  type TeachingDocumentType,
} from '@/shared/constants/teaching-document'
import type {
  CpAtpContent,
  ModulAjarContent,
  ProsemContent,
  ProtaContent,
  ReviewTeachingDocumentPayload,
  TeachingDocumentPayload,
  TeachingDocumentSearchParams,
} from '@/shared/schemas/teaching-document'
import type { AuthUser } from '@/shared/types/auth'
import type {
  JournalTeachingDocumentOptionDto,
  TeachingDocumentAssignmentOptionDto,
  TeachingDocumentAttachmentDto,
  TeachingDocumentCalendarContextDto,
  TeachingDocumentDetailDto,
  TeachingDocumentListItemDto,
  TeachingDocumentListResponse,
  TeachingDocumentOptionsResponse,
} from '@/shared/types/teaching-document'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

export type TeachingDocumentServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: 400 | 403 | 404 | 409 | 502; code: string; message: string }

export type TeachingDocumentTransitionAction =
  | 'edit'
  | 'delete'
  | 'submit'
  | 'recall'
  | 'approve'
  | 'return_to_draft'

// Aturan mesin status Perangkat Ajar di sisi server (satu sumber kebenaran):
// - Guru: ubah/hapus/ajukan hanya saat `draft`; tarik kembali hanya saat `menunggu_review`; `disetujui` terkunci
// - Kepala Sekolah: setujui saat `menunggu_review`; kembalikan ke draft saat `menunggu_review` atau `disetujui`
export function evaluateTeachingDocumentTransition(params: {
  currentStatus: TeachingDocumentStatus
  action: TeachingDocumentTransitionAction
  role: AuthUser['role']
  isOwner: boolean
}): { allowed: true; nextStatus?: TeachingDocumentStatus } | { allowed: false; status: 403 | 409; code: string; message: string } {
  const { currentStatus, action, role, isOwner } = params

  if (action === 'approve' || action === 'return_to_draft') {
    if (role !== USER_ROLES.HEADMASTER) {
      return {
        allowed: false,
        status: 403,
        code: 'FORBIDDEN',
        message: 'Hanya Kepala Sekolah yang berwenang melakukan review perangkat ajar.',
      }
    }

    if (action === 'approve') {
      if (currentStatus !== TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW) {
        return {
          allowed: false,
          status: 409,
          code: 'INVALID_STATUS_TRANSITION',
          message:
            currentStatus === TEACHING_DOCUMENT_STATUSES.APPROVED
              ? 'Perangkat ajar ini sudah disetujui.'
              : 'Hanya perangkat ajar berstatus Menunggu Review yang dapat disetujui.',
        }
      }
      return { allowed: true, nextStatus: TEACHING_DOCUMENT_STATUSES.APPROVED }
    }

    if (
      currentStatus !== TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW &&
      currentStatus !== TEACHING_DOCUMENT_STATUSES.APPROVED
    ) {
      return {
        allowed: false,
        status: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Perangkat ajar ini sudah berstatus Draft.',
      }
    }
    return { allowed: true, nextStatus: TEACHING_DOCUMENT_STATUSES.DRAFT }
  }

  // Aksi Guru (edit, delete, submit, recall)
  if (role !== USER_ROLES.TEACHER || !isOwner) {
    return {
      allowed: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat mengelola perangkat ajar milik penugasan mengajar Anda sendiri.',
    }
  }

  if (action === 'recall') {
    if (currentStatus === TEACHING_DOCUMENT_STATUSES.APPROVED) {
      return {
        allowed: false,
        status: 409,
        code: 'DOCUMENT_LOCKED',
        message:
          'Dokumen yang sudah disetujui terkunci dan hanya dapat dikembalikan ke draft oleh Kepala Sekolah.',
      }
    }
    if (currentStatus !== TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW) {
      return {
        allowed: false,
        status: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Dokumen ini sudah berada pada status Draft.',
      }
    }
    return { allowed: true, nextStatus: TEACHING_DOCUMENT_STATUSES.DRAFT }
  }

  if (currentStatus === TEACHING_DOCUMENT_STATUSES.APPROVED) {
    return {
      allowed: false,
      status: 409,
      code: 'DOCUMENT_LOCKED',
      message:
        'Dokumen yang sudah disetujui terkunci dan tidak dapat diubah atau dihapus, kecuali dikembalikan ke draft oleh Kepala Sekolah.',
    }
  }

  if (currentStatus === TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW) {
    return {
      allowed: false,
      status: 409,
      code: 'DOCUMENT_IN_REVIEW',
      message:
        'Dokumen sedang menunggu review Kepala Sekolah. Tarik kembali ke draft terlebih dahulu jika ingin mengubah atau menghapusnya.',
    }
  }

  if (action === 'submit') {
    return { allowed: true, nextStatus: TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW }
  }

  return { allowed: true }
}

function buildAttachmentDto(row: {
  id: string
  storageKey: string | null
  fileName: string | null
  fileMimeType: string | null
  fileSizeBytes: number | null
}): TeachingDocumentAttachmentDto | null {
  if (!row.storageKey || !row.fileName) {
    return null
  }
  return {
    fileName: row.fileName,
    fileMimeType: row.fileMimeType,
    fileSizeBytes: row.fileSizeBytes,
    downloadUrl: `/api/perangkat-ajar/${row.id}/unduh`,
  }
}

function buildRowPermissions(
  status: TeachingDocumentStatus,
  teacherId: string,
  user: AuthUser,
): {
  canEdit: boolean
  canDelete: boolean
  canSubmit: boolean
  canRecall: boolean
  canReview: boolean
} {
  const isOwnerTeacher = user.role === USER_ROLES.TEACHER && teacherId === user.id
  const isHeadmaster = user.role === USER_ROLES.HEADMASTER

  return {
    canEdit: isOwnerTeacher && status === TEACHING_DOCUMENT_STATUSES.DRAFT,
    canDelete: isOwnerTeacher && status === TEACHING_DOCUMENT_STATUSES.DRAFT,
    canSubmit: isOwnerTeacher && status === TEACHING_DOCUMENT_STATUSES.DRAFT,
    canRecall: isOwnerTeacher && status === TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW,
    canReview:
      isHeadmaster &&
      (status === TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW ||
        status === TEACHING_DOCUMENT_STATUSES.APPROVED),
  }
}

// Mengambil opsi penugasan mengajar, bantuan jadwal, hari efektif kalender akademik, daftar guru, dan status penyimpanan file
export async function getTeachingDocumentOptions(
  user: AuthUser,
): Promise<TeachingDocumentOptionsResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const [activeAcademicYear, storageInfo, schoolRows] = await Promise.all([
    getActiveAcademicYear(),
    getMaterialStorageInfo(),
    db
      .select({
        educationLevel: schoolSettings.educationLevel,
        schoolDaysPerWeek: schoolSettings.schoolDaysPerWeek,
      })
      .from(schoolSettings)
      .where(eq(schoolSettings.id, 1))
      .limit(1),
  ])

  const educationLevel = schoolRows[0]?.educationLevel ?? null
  const schoolDaysPerWeek = normalizeSchoolDaysPerWeek(schoolRows[0]?.schoolDaysPerWeek)
  const defaultJpDurationMinutes = getDefaultJpMinutesByEducationLevel(educationLevel)

  const emptyCalendarContext: TeachingDocumentCalendarContextDto = {
    schoolDaysPerWeek,
    activeSemester: null,
    schoolYearSemesters: [],
    defaultJpDurationMinutes,
    educationLevel,
  }

  if (!activeAcademicYear) {
    return {
      activeAcademicYear: null,
      canManage: user.role === USER_ROLES.TEACHER,
      canReview: user.role === USER_ROLES.HEADMASTER,
      assignments: [],
      teachers: [],
      storageInfo,
      calendarContext: emptyCalendarContext,
    }
  }

  const isTeacher = user.role === USER_ROLES.TEACHER
  const assignmentConditions = [eq(subjectAssignments.academicYearId, activeAcademicYear.id)]
  if (isTeacher) {
    assignmentConditions.push(eq(subjectAssignments.teacherId, user.id))
  }

  // Ambil seluruh semester pada nama tahun ajaran yang sama (mis. 2025/2026 Ganjil & Genap) untuk acuan Prota & Prosem
  const [rows, sameNameAcademicYears] = await Promise.all([
    db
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
      .orderBy(asc(classes.name), asc(subjects.name), asc(users.name)),
    db
      .select({
        id: academicYears.id,
        name: academicYears.name,
        semester: academicYears.semester,
        startDate: academicYears.startDate,
        endDate: academicYears.endDate,
        isActive: academicYears.isActive,
      })
      .from(academicYears)
      .where(eq(academicYears.name, activeAcademicYear.name))
      .orderBy(asc(academicYears.semester)),
  ])

  const academicYearIds = sameNameAcademicYears.map((y) => y.id)
  const assignmentIds = rows.map((r) => r.id)

  const [calendarEventRows, scheduleRows] = await Promise.all([
    academicYearIds.length > 0
      ? db
          .select({
            academicYearId: academicCalendar.academicYearId,
            startDate: academicCalendar.startDate,
            endDate: academicCalendar.endDate,
            type: academicCalendar.type,
          })
          .from(academicCalendar)
          .where(inArray(academicCalendar.academicYearId, academicYearIds))
      : Promise.resolve([]),
    assignmentIds.length > 0
      ? db
          .select({
            subjectAssignmentId: teachingSchedules.subjectAssignmentId,
            dayOfWeek: teachingSchedules.dayOfWeek,
            startTime: teachingSchedules.startTime,
            endTime: teachingSchedules.endTime,
          })
          .from(teachingSchedules)
          .where(inArray(teachingSchedules.subjectAssignmentId, assignmentIds))
          .orderBy(asc(teachingSchedules.dayOfWeek), asc(teachingSchedules.startTime))
      : Promise.resolve([]),
  ])

  const eventsByYearId = new Map<
    string,
    Array<{ startDate: string; endDate: string; type: (typeof calendarEventRows)[number]['type'] }>
  >()
  for (const ev of calendarEventRows) {
    const list = eventsByYearId.get(ev.academicYearId) ?? []
    list.push({ startDate: ev.startDate, endDate: ev.endDate, type: ev.type })
    eventsByYearId.set(ev.academicYearId, list)
  }

  const schoolYearSemesters = sameNameAcademicYears
    .sort((a, b) => (a.semester === b.semester ? 0 : a.semester === 'ganjil' ? -1 : 1))
    .map((year) =>
      buildSemesterCalendarBreakdown({
        academicYear: year,
        events: eventsByYearId.get(year.id) ?? [],
        schoolDaysPerWeek,
      }),
    )

  const activeSemester =
    schoolYearSemesters.find((s) => s.academicYearId === activeAcademicYear.id) ?? null
  const activeSemesterEvents = eventsByYearId.get(activeAcademicYear.id) ?? []

  const scheduleByAssignmentId = new Map<
    string,
    Array<{ dayOfWeek: number; startTime: string; endTime: string }>
  >()
  for (const slot of scheduleRows) {
    const list = scheduleByAssignmentId.get(slot.subjectAssignmentId) ?? []
    list.push({
      dayOfWeek: slot.dayOfWeek,
      startTime: slot.startTime,
      endTime: slot.endTime,
    })
    scheduleByAssignmentId.set(slot.subjectAssignmentId, list)
  }

  const activeSemesterRange = activeSemester
    ? {
        startDate: activeSemester.startDate,
        endDate: activeSemester.endDate,
        events: activeSemesterEvents,
      }
    : null

  const assignments: TeachingDocumentAssignmentOptionDto[] = rows.map((row) => ({
    id: row.id,
    classId: row.classId,
    className: row.className,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    label: isTeacher
      ? `${row.className} · ${row.subjectName} (${row.subjectCode})`
      : `${row.className} · ${row.subjectName} — ${row.teacherName}`,
    scheduleHint: computeAssignmentScheduleHint({
      slots: scheduleByAssignmentId.get(row.id) ?? [],
      jpDurationMinutes: defaultJpDurationMinutes,
      activeSemesterRange,
      schoolDaysPerWeek,
    }),
  }))

  const teacherMap = new Map<
    string,
    { id: string; name: string; email: string; nip: string | null }
  >()
  if (user.role === USER_ROLES.HEADMASTER) {
    for (const row of rows) {
      if (!teacherMap.has(row.teacherId)) {
        teacherMap.set(row.teacherId, {
          id: row.teacherId,
          name: row.teacherName,
          email: row.teacherEmail,
          nip: row.teacherNip,
        })
      }
    }
  }

  return {
    activeAcademicYear,
    canManage: isTeacher,
    canReview: user.role === USER_ROLES.HEADMASTER,
    assignments,
    teachers: Array.from(teacherMap.values()).sort((a, b) => a.name.localeCompare(b.name)),
    storageInfo,
    calendarContext: {
      schoolDaysPerWeek,
      activeSemester,
      schoolYearSemesters,
      defaultJpDurationMinutes,
      educationLevel,
    },
  }
}

// Mengambil daftar Perangkat Ajar aktif (CP/ATP, Modul Ajar, Prota, Prosem) dengan isolasi kepemilikan ketat di server
export async function listTeachingDocuments(
  params: TeachingDocumentSearchParams,
  user: AuthUser,
): Promise<TeachingDocumentListResponse> {
  await ensureDatabaseBootstrapped()
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      activeAcademicYear: null,
      items: [],
      total: 0,
      summary: { draftCount: 0, waitingReviewCount: 0, approvedCount: 0 },
    }
  }

  const baseScopeConditions = [
    eq(subjectAssignments.academicYearId, activeAcademicYear.id),
    inArray(teachingDocuments.type, [...ACTIVE_TEACHING_DOCUMENT_TYPES]),
  ]

  // Guru hanya melihat perangkat ajar milik penugasan mengajarnya sendiri (mengabaikan parameter teacherId)
  if (user.role === USER_ROLES.TEACHER) {
    baseScopeConditions.push(eq(subjectAssignments.teacherId, user.id))
  } else if (user.role === USER_ROLES.HEADMASTER && params.teacherId !== 'all') {
    baseScopeConditions.push(eq(subjectAssignments.teacherId, params.teacherId))
  }

  // Ringkasan jumlah status dalam cakupan aktif pengguna
  const summaryRows = await db
    .select({
      status: teachingDocuments.status,
      total: sql<number>`count(*)::int`,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .where(and(...baseScopeConditions))
    .groupBy(teachingDocuments.status)

  const summary = {
    draftCount: 0,
    waitingReviewCount: 0,
    approvedCount: 0,
  }
  for (const row of summaryRows) {
    if (row.status === TEACHING_DOCUMENT_STATUSES.DRAFT) summary.draftCount = Number(row.total)
    if (row.status === TEACHING_DOCUMENT_STATUSES.WAITING_REVIEW) {
      summary.waitingReviewCount = Number(row.total)
    }
    if (row.status === TEACHING_DOCUMENT_STATUSES.APPROVED) summary.approvedCount = Number(row.total)
  }

  const filterConditions = [...baseScopeConditions]

  if (params.type !== 'all') {
    filterConditions.push(eq(teachingDocuments.type, params.type))
  }
  if (params.status !== 'all') {
    filterConditions.push(eq(teachingDocuments.status, params.status))
  }
  if (params.subjectAssignmentId !== 'all' && isUuid(params.subjectAssignmentId)) {
    filterConditions.push(eq(teachingDocuments.subjectAssignmentId, params.subjectAssignmentId))
  }

  const trimmedSearch = params.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    const searchCond = or(
      ilike(teachingDocuments.title, pattern),
      ilike(classes.name, pattern),
      ilike(subjects.name, pattern),
      ilike(users.name, pattern),
    )
    if (searchCond) {
      filterConditions.push(searchCond)
    }
  }

  const whereClause = and(...filterConditions)

  const countRows = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .where(whereClause)

  const total = Number(countRows[0]?.total ?? 0)
  const offset = (params.page - 1) * params.pageSize

  const sortOrder = (() => {
    const dir = params.sortDir === 'asc' ? asc : desc
    switch (params.sortBy) {
      case 'title':
        return [dir(teachingDocuments.title), desc(teachingDocuments.updatedAt)]
      case 'type':
        return [dir(teachingDocuments.type), desc(teachingDocuments.updatedAt)]
      case 'status':
        return [dir(teachingDocuments.status), desc(teachingDocuments.updatedAt)]
      case 'teacherName':
        return [dir(users.name), desc(teachingDocuments.updatedAt)]
      default:
        return [dir(teachingDocuments.updatedAt), desc(teachingDocuments.createdAt)]
    }
  })()

  const reviewerUsers = alias(users, 'reviewer_users')

  const rows = await db
    .select({
      id: teachingDocuments.id,
      subjectAssignmentId: teachingDocuments.subjectAssignmentId,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      type: teachingDocuments.type,
      title: teachingDocuments.title,
      status: teachingDocuments.status,
      reviewNotes: teachingDocuments.reviewNotes,
      reviewedByName: reviewerUsers.name,
      reviewedAt: teachingDocuments.reviewedAt,
      submittedAt: teachingDocuments.submittedAt,
      storageKey: teachingDocuments.storageKey,
      fileName: teachingDocuments.fileName,
      fileMimeType: teachingDocuments.fileMimeType,
      fileSizeBytes: teachingDocuments.fileSizeBytes,
      createdAt: teachingDocuments.createdAt,
      updatedAt: teachingDocuments.updatedAt,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(reviewerUsers, eq(teachingDocuments.reviewedById, reviewerUsers.id))
    .where(whereClause)
    .orderBy(...sortOrder)
    .limit(params.pageSize)
    .offset(offset)

  const items: TeachingDocumentListItemDto[] = rows.map((row) => ({
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    classId: row.classId,
    className: row.className,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    type: row.type,
    title: row.title,
    status: row.status,
    reviewNotes: row.reviewNotes ?? null,
    reviewedByName: row.reviewedByName ?? null,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    attachment: buildAttachmentDto(row),
    ...buildRowPermissions(row.status, row.teacherId, user),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }))

  return {
    activeAcademicYear,
    items,
    total,
    summary,
  }
}

// Mengambil detail lengkap satu Perangkat Ajar (Guru hanya milik sendiri; Kepala Sekolah semua)
export async function getTeachingDocumentDetail(
  documentId: string,
  user: AuthUser,
): Promise<TeachingDocumentServiceResult<TeachingDocumentDetailDto>> {
  if (user.role !== USER_ROLES.TEACHER && user.role !== USER_ROLES.HEADMASTER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru dan Kepala Sekolah yang dapat membuka detail perangkat ajar.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()
  const reviewerUsers = alias(users, 'reviewer_users')

  const rows = await db
    .select({
      id: teachingDocuments.id,
      subjectAssignmentId: teachingDocuments.subjectAssignmentId,
      classId: classes.id,
      className: classes.name,
      subjectId: subjects.id,
      subjectCode: subjects.code,
      subjectName: subjects.name,
      teacherId: users.id,
      teacherName: users.name,
      type: teachingDocuments.type,
      title: teachingDocuments.title,
      content: teachingDocuments.content,
      status: teachingDocuments.status,
      reviewNotes: teachingDocuments.reviewNotes,
      reviewedByName: reviewerUsers.name,
      reviewedAt: teachingDocuments.reviewedAt,
      submittedAt: teachingDocuments.submittedAt,
      storageKey: teachingDocuments.storageKey,
      fileName: teachingDocuments.fileName,
      fileMimeType: teachingDocuments.fileMimeType,
      fileSizeBytes: teachingDocuments.fileSizeBytes,
      createdAt: teachingDocuments.createdAt,
      updatedAt: teachingDocuments.updatedAt,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .innerJoin(classes, eq(subjectAssignments.classId, classes.id))
    .innerJoin(subjects, eq(subjectAssignments.subjectId, subjects.id))
    .innerJoin(users, eq(subjectAssignments.teacherId, users.id))
    .leftJoin(reviewerUsers, eq(teachingDocuments.reviewedById, reviewerUsers.id))
    .where(eq(teachingDocuments.id, documentId))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Perangkat ajar tidak ditemukan.',
    }
  }

  if (user.role !== USER_ROLES.TEACHER && user.role !== USER_ROLES.HEADMASTER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru pengampu dan Kepala Sekolah yang dapat membuka rincian perangkat ajar.',
    }
  }

  if (user.role === USER_ROLES.TEACHER && row.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak memiliki izin untuk melihat perangkat ajar milik guru lain.',
    }
  }

  // Ambil riwayat catatan supervisi / review terbaru lebih dulu (tabel catatan_supervisi)
  const historyRows = await db
    .select({
      id: supervisionNotes.id,
      action: supervisionNotes.action,
      notes: supervisionNotes.notes,
      reviewerName: reviewerUsers.name,
      createdAt: supervisionNotes.createdAt,
    })
    .from(supervisionNotes)
    .leftJoin(reviewerUsers, eq(supervisionNotes.reviewerId, reviewerUsers.id))
    .where(eq(supervisionNotes.teachingDocumentId, documentId))
    .orderBy(desc(supervisionNotes.createdAt))

  const reviewHistory = historyRows.map((entry) => ({
    id: entry.id,
    action: entry.action,
    notes: entry.notes ?? null,
    reviewerName: entry.reviewerName ?? null,
    createdAt: entry.createdAt.toISOString(),
  }))

  const baseDto = {
    id: row.id,
    subjectAssignmentId: row.subjectAssignmentId,
    classId: row.classId,
    className: row.className,
    subjectId: row.subjectId,
    subjectCode: row.subjectCode,
    subjectName: row.subjectName,
    teacherId: row.teacherId,
    teacherName: row.teacherName,
    type: row.type,
    title: row.title,
    status: row.status,
    reviewNotes: row.reviewNotes ?? null,
    reviewedByName: row.reviewedByName ?? null,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    submittedAt: row.submittedAt ? row.submittedAt.toISOString() : null,
    attachment: buildAttachmentDto(row),
    ...buildRowPermissions(row.status, row.teacherId, user),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    reviewHistory,
  }

  if (row.type === TEACHING_DOCUMENT_TYPES.CP_ATP) {
    return {
      ok: true,
      data: {
        ...baseDto,
        type: 'cp_atp',
        content: row.content as unknown as CpAtpContent,
      },
    }
  }

  if (row.type === TEACHING_DOCUMENT_TYPES.MODUL_AJAR) {
    return {
      ok: true,
      data: {
        ...baseDto,
        type: 'modul_ajar',
        content: row.content as unknown as ModulAjarContent,
      },
    }
  }

  if (row.type === TEACHING_DOCUMENT_TYPES.PROTA) {
    return {
      ok: true,
      data: {
        ...baseDto,
        type: 'prota',
        content: row.content as unknown as ProtaContent,
      },
    }
  }

  if (row.type === TEACHING_DOCUMENT_TYPES.PROSEM) {
    return {
      ok: true,
      data: {
        ...baseDto,
        type: 'prosem',
        content: row.content as unknown as ProsemContent,
      },
    }
  }

  return {
    ok: true,
    data: {
      ...baseDto,
      type: row.type as Exclude<TeachingDocumentType, ActiveTeachingDocumentType>,
      content: row.content,
    },
  }
}

// Memastikan penugasan mengajar ada pada tahun ajaran aktif dan dimiliki oleh guru yang login
async function verifyTeacherOwnsActiveAssignment(
  subjectAssignmentId: string,
  teacherId: string,
): Promise<TeachingDocumentServiceResult<{ id: string }>> {
  const db = getDb()
  const activeAcademicYear = await getActiveAcademicYear()

  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif. Hubungi Admin sekolah untuk mengaktifkannya.',
    }
  }

  const rows = await db
    .select({
      id: subjectAssignments.id,
      teacherId: subjectAssignments.teacherId,
      academicYearId: subjectAssignments.academicYearId,
    })
    .from(subjectAssignments)
    .where(eq(subjectAssignments.id, subjectAssignmentId))
    .limit(1)

  const assignment = rows[0]
  if (!assignment) {
    return {
      ok: false,
      status: 404,
      code: 'ASSIGNMENT_NOT_FOUND',
      message: 'Penugasan mengajar tidak ditemukan.',
    }
  }

  if (assignment.academicYearId !== activeAcademicYear.id) {
    return {
      ok: false,
      status: 400,
      code: 'INACTIVE_ACADEMIC_YEAR',
      message: 'Penugasan mengajar tidak termasuk pada tahun ajaran aktif.',
    }
  }

  if (assignment.teacherId !== teacherId) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda hanya dapat membuat perangkat ajar untuk penugasan mengajar Anda sendiri.',
    }
  }

  return { ok: true, data: { id: assignment.id } }
}

// Membuat Perangkat Ajar baru (selalu mulai dengan status `draft`, mendukung lampiran file opsional)
export async function createTeachingDocument(
  params: {
    payload: TeachingDocumentPayload
    file?: File | null
  },
  user: AuthUser,
): Promise<TeachingDocumentServiceResult<{ id: string; message: string }>> {
  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru yang dapat membuat perangkat ajar.',
    }
  }

  await ensureDatabaseBootstrapped()
  const ownership = await verifyTeacherOwnsActiveAssignment(
    params.payload.subjectAssignmentId,
    user.id,
  )
  if (!ownership.ok) {
    return ownership
  }

  let uploadedAttachment: {
    storageProvider: 'supabase' | 'r2'
    storageKey: string
    fileName: string
    fileMimeType: string
    fileSizeBytes: number
  } | null = null

  if (params.file) {
    const storageInfo = await getMaterialStorageInfo()
    if (!storageInfo.fileUploadEnabled) {
      return {
        ok: false,
        status: 400,
        code: storageInfo.disabledByAdmin ? 'UPLOAD_DISABLED' : 'STORAGE_NOT_CONFIGURED',
        message: storageInfo.disabledByAdmin
          ? 'Fitur unggah lampiran sedang dinonaktifkan oleh Admin sekolah. Anda tetap dapat menyimpan perangkat ajar tanpa lampiran file.'
          : 'Penyimpanan file belum diaktifkan di pengaturan server. Anda tetap dapat menyimpan perangkat ajar tanpa lampiran file.',
      }
    }

    const validation = await validateUploadedMaterialFile(params.file, storageInfo)
    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        code: validation.code,
        message: validation.message,
      }
    }

    try {
      const uploaded = await uploadMaterialObject({
        teacherId: user.id,
        file: validation.file,
        folderPrefix: 'perangkat-ajar',
        targetProvider: storageInfo.activeProvider,
      })
      uploadedAttachment = {
        storageProvider: uploaded.storageProvider,
        storageKey: uploaded.storageKey,
        fileName: validation.file.safeFileName,
        fileMimeType: validation.file.mimeType,
        fileSizeBytes: validation.file.sizeBytes,
      }
    } catch {
      return {
        ok: false,
        status: 502,
        code: 'STORAGE_UPLOAD_FAILED',
        message: 'Gagal mengunggah file lampiran. Silakan coba lagi beberapa saat.',
      }
    }
  }

  const db = getDb()
  try {
    const inserted = await db
      .insert(teachingDocuments)
      .values({
        subjectAssignmentId: params.payload.subjectAssignmentId,
        type: params.payload.type,
        title: params.payload.title,
        content: params.payload.content as unknown as Record<string, unknown>,
        status: TEACHING_DOCUMENT_STATUSES.DRAFT,
        storageProvider: uploadedAttachment?.storageProvider ?? null,
        storageKey: uploadedAttachment?.storageKey ?? null,
        fileName: uploadedAttachment?.fileName ?? null,
        fileMimeType: uploadedAttachment?.fileMimeType ?? null,
        fileSizeBytes: uploadedAttachment?.fileSizeBytes ?? null,
      })
      .returning({ id: teachingDocuments.id })

    const created = inserted[0]
    if (!created) {
      if (uploadedAttachment) {
        await deleteMaterialObjectBestEffort(uploadedAttachment)
      }
      return {
        ok: false,
        status: 400,
        code: 'CREATE_FAILED',
        message: 'Gagal menyimpan perangkat ajar.',
      }
    }

    return {
      ok: true,
      data: {
        id: created.id,
        message: 'Perangkat ajar berhasil disimpan sebagai draft.',
      },
    }
  } catch (error) {
    if (uploadedAttachment) {
      await deleteMaterialObjectBestEffort(uploadedAttachment)
    }
    throw error
  }
}

// Memperbarui Perangkat Ajar milik guru (hanya diizinkan saat berstatus `draft`)
export async function updateTeachingDocument(
  documentId: string,
  params: {
    payload: TeachingDocumentPayload
    file?: File | null
  },
  user: AuthUser,
): Promise<TeachingDocumentServiceResult<{ id: string; message: string }>> {
  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru yang dapat mengubah perangkat ajar.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const existingRows = await db
    .select({
      id: teachingDocuments.id,
      status: teachingDocuments.status,
      teacherId: subjectAssignments.teacherId,
      storageProvider: teachingDocuments.storageProvider,
      storageKey: teachingDocuments.storageKey,
      fileName: teachingDocuments.fileName,
      fileMimeType: teachingDocuments.fileMimeType,
      fileSizeBytes: teachingDocuments.fileSizeBytes,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .where(eq(teachingDocuments.id, documentId))
    .limit(1)

  const existing = existingRows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Perangkat ajar tidak ditemukan.',
    }
  }

  const transition = evaluateTeachingDocumentTransition({
    currentStatus: existing.status,
    action: 'edit',
    role: user.role,
    isOwner: existing.teacherId === user.id,
  })
  if (!transition.allowed) {
    return {
      ok: false,
      status: transition.status,
      code: transition.code,
      message: transition.message,
    }
  }

  const ownership = await verifyTeacherOwnsActiveAssignment(
    params.payload.subjectAssignmentId,
    user.id,
  )
  if (!ownership.ok) {
    return ownership
  }

  let nextAttachment: {
    storageProvider: string | null
    storageKey: string | null
    fileName: string | null
    fileMimeType: string | null
    fileSizeBytes: number | null
  } = {
    storageProvider: existing.storageProvider,
    storageKey: existing.storageKey,
    fileName: existing.fileName,
    fileMimeType: existing.fileMimeType,
    fileSizeBytes: existing.fileSizeBytes,
  }

  let newlyUploaded: { storageProvider: 'supabase' | 'r2'; storageKey: string } | null = null
  let shouldDeleteOldAttachment = false

  if (params.file) {
    const storageInfo = await getMaterialStorageInfo()
    if (!storageInfo.fileUploadEnabled) {
      return {
        ok: false,
        status: 400,
        code: storageInfo.disabledByAdmin ? 'UPLOAD_DISABLED' : 'STORAGE_NOT_CONFIGURED',
        message: storageInfo.disabledByAdmin
          ? 'Fitur unggah lampiran sedang dinonaktifkan oleh Admin sekolah. Anda tetap dapat memperbarui isi teks tanpa lampiran baru.'
          : 'Penyimpanan file belum diaktifkan di pengaturan server. Anda tetap dapat memperbarui isi teks tanpa lampiran baru.',
      }
    }

    const validation = await validateUploadedMaterialFile(params.file, storageInfo)
    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        code: validation.code,
        message: validation.message,
      }
    }

    try {
      const uploaded = await uploadMaterialObject({
        teacherId: user.id,
        file: validation.file,
        folderPrefix: 'perangkat-ajar',
        targetProvider: storageInfo.activeProvider,
      })
      newlyUploaded = uploaded
      shouldDeleteOldAttachment = Boolean(existing.storageKey)
      nextAttachment = {
        storageProvider: uploaded.storageProvider,
        storageKey: uploaded.storageKey,
        fileName: validation.file.safeFileName,
        fileMimeType: validation.file.mimeType,
        fileSizeBytes: validation.file.sizeBytes,
      }
    } catch {
      return {
        ok: false,
        status: 502,
        code: 'STORAGE_UPLOAD_FAILED',
        message: 'Gagal mengunggah file lampiran baru. Perubahan belum disimpan.',
      }
    }
  } else if (params.payload.removeAttachment && existing.storageKey) {
    shouldDeleteOldAttachment = true
    nextAttachment = {
      storageProvider: null,
      storageKey: null,
      fileName: null,
      fileMimeType: null,
      fileSizeBytes: null,
    }
  }

  try {
    await db
      .update(teachingDocuments)
      .set({
        subjectAssignmentId: params.payload.subjectAssignmentId,
        type: params.payload.type,
        title: params.payload.title,
        content: params.payload.content as unknown as Record<string, unknown>,
        storageProvider: nextAttachment.storageProvider,
        storageKey: nextAttachment.storageKey,
        fileName: nextAttachment.fileName,
        fileMimeType: nextAttachment.fileMimeType,
        fileSizeBytes: nextAttachment.fileSizeBytes,
        updatedAt: new Date(),
      })
      .where(eq(teachingDocuments.id, documentId))
  } catch (error) {
    if (newlyUploaded) {
      await deleteMaterialObjectBestEffort(newlyUploaded)
    }
    throw error
  }

  if (shouldDeleteOldAttachment) {
    await deleteMaterialObjectBestEffort({
      storageProvider: existing.storageProvider,
      storageKey: existing.storageKey,
    })
  }

  return {
    ok: true,
    data: {
      id: documentId,
      message: 'Perubahan perangkat ajar berhasil disimpan.',
    },
  }
}

// Menghapus Perangkat Ajar milik guru (hanya saat berstatus `draft`; jurnal lama aman berkat ON DELETE SET NULL)
export async function deleteTeachingDocument(
  documentId: string,
  user: AuthUser,
): Promise<TeachingDocumentServiceResult<{ id: string; message: string }>> {
  if (user.role !== USER_ROLES.TEACHER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Guru yang dapat menghapus perangkat ajar.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: teachingDocuments.id,
      status: teachingDocuments.status,
      teacherId: subjectAssignments.teacherId,
      storageProvider: teachingDocuments.storageProvider,
      storageKey: teachingDocuments.storageKey,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .where(eq(teachingDocuments.id, documentId))
    .limit(1)

  const existing = rows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Perangkat ajar tidak ditemukan.',
    }
  }

  const transition = evaluateTeachingDocumentTransition({
    currentStatus: existing.status,
    action: 'delete',
    role: user.role,
    isOwner: existing.teacherId === user.id,
  })
  if (!transition.allowed) {
    return {
      ok: false,
      status: transition.status,
      code: transition.code,
      message: transition.message,
    }
  }

  await db.delete(teachingDocuments).where(eq(teachingDocuments.id, documentId))

  if (existing.storageKey) {
    await deleteMaterialObjectBestEffort({
      storageProvider: existing.storageProvider,
      storageKey: existing.storageKey,
    })
  }

  return {
    ok: true,
    data: {
      id: documentId,
      message: 'Perangkat ajar berhasil dihapus.',
    },
  }
}

// Mengajukan Perangkat Ajar berstatus `draft` ke `menunggu_review` (khusus Guru pemilik)
export async function submitTeachingDocumentForReview(
  documentId: string,
  user: AuthUser,
): Promise<TeachingDocumentServiceResult<{ id: string; status: TeachingDocumentStatus; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: teachingDocuments.id,
      status: teachingDocuments.status,
      teacherId: subjectAssignments.teacherId,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .where(eq(teachingDocuments.id, documentId))
    .limit(1)

  const existing = rows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Perangkat ajar tidak ditemukan.',
    }
  }

  const transition = evaluateTeachingDocumentTransition({
    currentStatus: existing.status,
    action: 'submit',
    role: user.role,
    isOwner: existing.teacherId === user.id,
  })
  if (!transition.allowed || !transition.nextStatus) {
    return {
      ok: false,
      status: transition.allowed ? 409 : transition.status,
      code: transition.allowed ? 'INVALID_STATUS_TRANSITION' : transition.code,
      message: transition.allowed ? 'Status tidak dapat diubah.' : transition.message,
    }
  }

  const now = new Date()
  await db
    .update(teachingDocuments)
    .set({
      status: transition.nextStatus,
      submittedAt: now,
      updatedAt: now,
    })
    .where(eq(teachingDocuments.id, documentId))

  return {
    ok: true,
    data: {
      id: documentId,
      status: transition.nextStatus,
      message: 'Perangkat ajar berhasil dikirim untuk direview Kepala Sekolah.',
    },
  }
}

// Menarik kembali Perangkat Ajar dari `menunggu_review` ke `draft` (khusus Guru pemilik; tidak berlaku jika sudah disetujui)
export async function recallTeachingDocumentToDraft(
  documentId: string,
  user: AuthUser,
): Promise<TeachingDocumentServiceResult<{ id: string; status: TeachingDocumentStatus; message: string }>> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: teachingDocuments.id,
      status: teachingDocuments.status,
      teacherId: subjectAssignments.teacherId,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .where(eq(teachingDocuments.id, documentId))
    .limit(1)

  const existing = rows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Perangkat ajar tidak ditemukan.',
    }
  }

  const transition = evaluateTeachingDocumentTransition({
    currentStatus: existing.status,
    action: 'recall',
    role: user.role,
    isOwner: existing.teacherId === user.id,
  })
  if (!transition.allowed || !transition.nextStatus) {
    return {
      ok: false,
      status: transition.allowed ? 409 : transition.status,
      code: transition.allowed ? 'INVALID_STATUS_TRANSITION' : transition.code,
      message: transition.allowed ? 'Status tidak dapat diubah.' : transition.message,
    }
  }

  await db
    .update(teachingDocuments)
    .set({
      status: transition.nextStatus,
      updatedAt: new Date(),
    })
    .where(eq(teachingDocuments.id, documentId))

  return {
    ok: true,
    data: {
      id: documentId,
      status: transition.nextStatus,
      message: 'Perangkat ajar dikembalikan ke draft dan dapat diubah kembali.',
    },
  }
}

// Review oleh Kepala Sekolah saja: menyetujui (`disetujui`) atau mengembalikan ke `draft` beserta catatan review
export async function reviewTeachingDocument(
  documentId: string,
  payload: ReviewTeachingDocumentPayload,
  user: AuthUser,
): Promise<TeachingDocumentServiceResult<{ id: string; status: TeachingDocumentStatus; message: string }>> {
  if (user.role !== USER_ROLES.HEADMASTER) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Hanya Kepala Sekolah yang berwenang menyetujui atau mengembalikan perangkat ajar.',
    }
  }

  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: teachingDocuments.id,
      status: teachingDocuments.status,
      teacherId: subjectAssignments.teacherId,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .where(eq(teachingDocuments.id, documentId))
    .limit(1)

  const existing = rows[0]
  if (!existing) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Perangkat ajar tidak ditemukan.',
    }
  }

  const transition = evaluateTeachingDocumentTransition({
    currentStatus: existing.status,
    action: payload.decision === 'approve' ? 'approve' : 'return_to_draft',
    role: user.role,
    isOwner: false,
  })
  if (!transition.allowed || !transition.nextStatus) {
    return {
      ok: false,
      status: transition.allowed ? 409 : transition.status,
      code: transition.allowed ? 'INVALID_STATUS_TRANSITION' : transition.code,
      message: transition.allowed ? 'Status tidak dapat diubah.' : transition.message,
    }
  }

  const now = new Date()
  const cleanedNotes = payload.reviewNotes.trim() || null
  const logAction = payload.decision === 'approve' ? 'disetujui' : 'dikembalikan'

  // Simpan status terbaru di perangkat_ajar sekaligus catat riwayatnya ke catatan_supervisi secara atomik
  await db.transaction(async (tx) => {
    await tx
      .update(teachingDocuments)
      .set({
        status: transition.nextStatus,
        reviewNotes: cleanedNotes,
        reviewedById: user.id,
        reviewedAt: now,
        updatedAt: now,
      })
      .where(eq(teachingDocuments.id, documentId))

    await tx.insert(supervisionNotes).values({
      teachingDocumentId: documentId,
      reviewerId: user.id,
      action: logAction,
      notes: cleanedNotes,
      createdAt: now,
    })
  })

  return {
    ok: true,
    data: {
      id: documentId,
      status: transition.nextStatus,
      message:
        transition.nextStatus === TEACHING_DOCUMENT_STATUSES.APPROVED
          ? 'Perangkat ajar telah disetujui dan dikunci.'
          : 'Perangkat ajar dikembalikan ke draft untuk diperbaiki guru.',
    },
  }
}

// Mengunduh file lampiran Perangkat Ajar secara aman (Guru hanya milik sendiri; Kepala Sekolah semua)
export async function downloadTeachingDocumentAttachment(
  documentId: string,
  user: AuthUser,
): Promise<
  TeachingDocumentServiceResult<{
    bytes: Uint8Array
    fileName: string
    mimeType: string
  }>
> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: teachingDocuments.id,
      teacherId: subjectAssignments.teacherId,
      storageProvider: teachingDocuments.storageProvider,
      storageKey: teachingDocuments.storageKey,
      fileName: teachingDocuments.fileName,
      fileMimeType: teachingDocuments.fileMimeType,
    })
    .from(teachingDocuments)
    .innerJoin(subjectAssignments, eq(teachingDocuments.subjectAssignmentId, subjectAssignments.id))
    .where(eq(teachingDocuments.id, documentId))
    .limit(1)

  const row = rows[0]
  if (!row) {
    return {
      ok: false,
      status: 404,
      code: 'NOT_FOUND',
      message: 'Perangkat ajar tidak ditemukan.',
    }
  }

  if (user.role === USER_ROLES.TEACHER && row.teacherId !== user.id) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Anda tidak berhak mengunduh lampiran perangkat ajar milik guru lain.',
    }
  }

  if (!row.storageProvider || !row.storageKey) {
    return {
      ok: false,
      status: 404,
      code: 'NO_ATTACHMENT',
      message: 'Perangkat ajar ini tidak memiliki lampiran file.',
    }
  }

  const downloaded = await downloadMaterialObject({
    storageProvider: row.storageProvider,
    storageKey: row.storageKey,
  })
  if (!downloaded) {
    return {
      ok: false,
      status: 404,
      code: 'FILE_NOT_AVAILABLE',
      message: 'File lampiran tidak ditemukan atau konfigurasi penyimpanan belum aktif.',
    }
  }

  return {
    ok: true,
    data: {
      bytes: downloaded.bytes,
      fileName: row.fileName ?? 'lampiran-perangkat-ajar',
      mimeType: row.fileMimeType ?? downloaded.contentType ?? 'application/octet-stream',
    },
  }
}

// Helper lintas-server: mengambil daftar Modul Ajar pada satu penugasan mengajar untuk pilihan opsional di form Jurnal Mengajar
export async function listModulAjarOptionsForAssignment(
  subjectAssignmentId: string,
): Promise<JournalTeachingDocumentOptionDto[]> {
  await ensureDatabaseBootstrapped()
  const db = getDb()

  const rows = await db
    .select({
      id: teachingDocuments.id,
      title: teachingDocuments.title,
      status: teachingDocuments.status,
      content: teachingDocuments.content,
    })
    .from(teachingDocuments)
    .where(
      and(
        eq(teachingDocuments.subjectAssignmentId, subjectAssignmentId),
        eq(teachingDocuments.type, TEACHING_DOCUMENT_TYPES.MODUL_AJAR),
      ),
    )
    .orderBy(desc(teachingDocuments.updatedAt))

  // Prioritaskan Modul Ajar yang sudah disetujui di urutan atas
  const statusRank: Record<TeachingDocumentStatus, number> = {
    disetujui: 0,
    menunggu_review: 1,
    draft: 2,
  }

  return rows
    .sort((a, b) => statusRank[a.status] - statusRank[b.status])
    .map((row) => {
      const rawPhase = typeof row.content?.phase === 'string' ? row.content.phase : null
      return {
        id: row.id,
        title: row.title,
        status: row.status,
        phase: rawPhase,
      }
    })
}
