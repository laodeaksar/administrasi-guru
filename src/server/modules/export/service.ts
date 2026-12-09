import { and, eq } from 'drizzle-orm'
import ExcelJS from 'exceljs'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import { ensureDatabaseBootstrapped } from '@/server/db/bootstrap'
import { getDb } from '@/server/db/client'
import { classes, schoolSettings, subjectAssignments } from '@/server/db/schema'
import { getGradesOverview } from '@/server/modules/assessment/service'
import { getAttendanceRecap } from '@/server/modules/attendance/service'
import { listTeachingJournals } from '@/server/modules/journal/service'
import { getActiveAcademicYear } from '@/server/modules/master-data/service'
import { getQuestionBlueprintDetail } from '@/server/modules/question-bank/service'
import { getSupervisionOverview } from '@/server/modules/supervision/service'
import { ASSESSMENT_TYPE_LABELS } from '@/shared/constants/academic'
import {
  QUESTION_DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
} from '@/shared/constants/question-bank'
import { USER_ROLES } from '@/shared/constants/roles'
import { SUPERVISION_DOCUMENT_AGGREGATE_LABELS } from '@/shared/constants/supervision'
import {
  TEACHING_DOCUMENT_STATUS_LABELS,
  TEACHING_DOCUMENT_TYPE_LABELS,
} from '@/shared/constants/teaching-document'
import type {
  AttendanceExportQueryParams,
  BlueprintExportQueryParams,
  ExportFormat,
  GradeExportQueryParams,
  JournalExportQueryParams,
  SupervisionExportQueryParams,
} from '@/shared/schemas/export'
import type { AuthUser } from '@/shared/types/auth'

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const MAX_EXPORT_ROWS = 5000

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/

export interface ExportBinaryPayload {
  buffer: Buffer
  contentType: string
  filename: string
}

export type ExportServiceResult =
  | { ok: true; data: ExportBinaryPayload }
  | { ok: false; status: 400 | 403 | 404; code: string; message: string }

export interface ExportTableColumn {
  header: string
  width?: number
  align?: 'left' | 'center' | 'right'
}

export interface ExportDocumentSpec {
  sheetName: string
  schoolHeader: string
  title: string
  metadataLines: string[]
  columns: ExportTableColumn[]
  rows: Array<Array<string | number>>
  orientation?: 'portrait' | 'landscape'
  summaryLine?: string
}

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}

// Mencegah injeksi rumus spreadsheet (CSV/Excel formula injection) pada sel bertipe teks
export function sanitizeSpreadsheetCell(value: string | number): string | number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : ''
  }
  const normalized = value.replace(/\r\n/g, '\n')
  if (FORMULA_PREFIX_REGEX.test(normalized)) {
    return `'${normalized}`
  }
  return normalized
}

// Membentuk nama berkas ASCII aman tanpa karakter berbahaya untuk header Content-Disposition
export function buildSafeExportFilename(prefix: string, format: ExportFormat): string {
  const safePrefix = prefix
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  const stamp = new Date().toISOString().slice(0, 10)
  const extension = format === 'pdf' ? 'pdf' : 'xlsx'
  return `${safePrefix || 'laporan'}-${stamp}.${extension}`
}

function formatIndonesianDateShort(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function formatMonthLabel(yearMonth: string): string {
  const parts = yearMonth.split('-')
  if (parts.length !== 2) return yearMonth
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1)
  if (Number.isNaN(date.getTime())) return yearMonth
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date)
}

function formatScoreText(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-'
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '')
}

function formatPrintedTimestamp(): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date())
}

// Membaca nama & jenjang sekolah untuk kop dokumen laporan
async function getSchoolHeaderLabel(): Promise<string> {
  const db = getDb()
  const rows = await db
    .select({
      schoolName: schoolSettings.schoolName,
      educationLevel: schoolSettings.educationLevel,
    })
    .from(schoolSettings)
    .where(eq(schoolSettings.id, 1))
    .limit(1)

  const row = rows[0]
  if (row?.schoolName && row.educationLevel) {
    return `${row.schoolName} (${row.educationLevel})`
  }
  if (row?.schoolName) {
    return row.schoolName
  }
  return 'Kasiaar — Administrasi Guru'
}

// Menghasilkan berkas PDF siap cetak dengan kop sekolah, info filter, dan tabel terformat
export function buildPdfTableBuffer(spec: ExportDocumentSpec): Buffer {
  const doc = new jsPDF({
    orientation: spec.orientation ?? 'landscape',
    unit: 'pt',
    format: 'a4',
  })

  const pageWidth = doc.internal.pageSize.getWidth()
  const marginX = 36
  let cursorY = 38

  // Kop Sekolah
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(30, 41, 59)
  doc.text(spec.schoolHeader, marginX, cursorY)
  cursorY += 16

  // Judul Laporan
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(15, 23, 42)
  doc.text(spec.title, marginX, cursorY)
  cursorY += 14

  // Garis pemisah tipis
  doc.setDrawColor(203, 213, 225)
  doc.setLineWidth(0.75)
  doc.line(marginX, cursorY, pageWidth - marginX, cursorY)
  cursorY += 14

  // Baris keterangan filter & tahun ajaran
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(71, 85, 105)
  for (const line of spec.metadataLines) {
    doc.text(line, marginX, cursorY)
    cursorY += 12
  }

  cursorY += 4

  const columnStyles: Record<number, { halign?: 'left' | 'center' | 'right' }> = {}
  spec.columns.forEach((col, index) => {
    if (col.align) {
      columnStyles[index] = { halign: col.align }
    }
  })

  const bodyRows =
    spec.rows.length > 0
      ? spec.rows.map((row) => row.map((cell) => String(cell)))
      : [[`Belum ada data yang sesuai dengan filter saat ini.`, ...Array(Math.max(0, spec.columns.length - 1)).fill('')]]

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, bottom: 36 },
    head: [spec.columns.map((col) => col.header)],
    body: bodyRows,
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.4,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [37, 99, 235],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didDrawPage: (hookData) => {
      const pageCount = doc.getNumberOfPages()
      const pageHeight = doc.internal.pageSize.getHeight()
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      doc.setTextColor(100, 116, 139)
      doc.text(
        `Dicetak melalui Kasiaar · Halaman ${hookData.pageNumber} dari ${pageCount}`,
        marginX,
        pageHeight - 18,
      )
    },
  })

  if (spec.summaryLine) {
    const finalY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ??
      cursorY + 24
    const pageHeight = doc.internal.pageSize.getHeight()
    const summaryY = finalY + 18
    if (summaryY < pageHeight - 30) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(30, 41, 59)
      doc.text(spec.summaryLine, marginX, summaryY)
    }
  }

  const arrayBuffer = doc.output('arraybuffer')
  return Buffer.from(arrayBuffer)
}

// Menghasilkan berkas Excel (.xlsx) rapi dengan header, lebar kolom proporsional, dan proteksi formula
export async function buildExcelWorkbookBuffer(spec: ExportDocumentSpec): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Kasiaar'
  workbook.created = new Date()

  const safeSheetName = spec.sheetName.replace(/[\\/*?:[\]]/g, '').slice(0, 31) || 'Laporan'
  const sheet = workbook.addWorksheet(safeSheetName)

  const colCount = Math.max(spec.columns.length, 1)

  // Baris kop sekolah & judul
  const schoolRow = sheet.addRow([sanitizeSpreadsheetCell(spec.schoolHeader)])
  schoolRow.font = { bold: true, size: 11, color: { argb: 'FF1E293B' } }
  if (colCount > 1) {
    sheet.mergeCells(1, 1, 1, colCount)
  }

  const titleRow = sheet.addRow([sanitizeSpreadsheetCell(spec.title)])
  titleRow.font = { bold: true, size: 13, color: { argb: 'FF0F172A' } }
  if (colCount > 1) {
    sheet.mergeCells(2, 1, 2, colCount)
  }

  for (const line of spec.metadataLines) {
    const metaRow = sheet.addRow([sanitizeSpreadsheetCell(line)])
    metaRow.font = { size: 9, color: { argb: 'FF475569' } }
    if (colCount > 1) {
      sheet.mergeCells(metaRow.number, 1, metaRow.number, colCount)
    }
  }

  // Baris pemisah kosong
  sheet.addRow([])

  // Baris header tabel
  const headerRow = sheet.addRow(spec.columns.map((col) => sanitizeSpreadsheetCell(col.header)))
  headerRow.font = { bold: true, size: 10, color: { argb: 'FFFFFFFF' } }
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF2563EB' },
  }
  headerRow.alignment = { vertical: 'middle', wrapText: true }
  headerRow.height = 24

  headerRow.eachCell((cell, colNumber) => {
    const colDef = spec.columns[colNumber - 1]
    cell.alignment = {
      vertical: 'middle',
      horizontal: colDef?.align ?? 'left',
      wrapText: true,
    }
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    }
  })

  // Baris isi tabel
  if (spec.rows.length === 0) {
    const emptyRow = sheet.addRow(['Belum ada data yang sesuai dengan filter saat ini.'])
    emptyRow.font = { italic: true, color: { argb: 'FF64748B' } }
    if (colCount > 1) {
      sheet.mergeCells(emptyRow.number, 1, emptyRow.number, colCount)
    }
  } else {
    spec.rows.forEach((rawRow, rowIdx) => {
      const dataRow = sheet.addRow(rawRow.map((val) => sanitizeSpreadsheetCell(val)))
      dataRow.font = { size: 10, color: { argb: 'FF1E293B' } }
      dataRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
        const colDef = spec.columns[colNumber - 1]
        cell.alignment = {
          vertical: 'top',
          horizontal: colDef?.align ?? 'left',
          wrapText: true,
        }
        if (rowIdx % 2 === 1) {
          cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFF8FAFC' },
          }
        }
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
          right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        }
      })
    })
  }

  if (spec.summaryLine) {
    sheet.addRow([])
    const summaryRow = sheet.addRow([sanitizeSpreadsheetCell(spec.summaryLine)])
    summaryRow.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } }
    if (colCount > 1) {
      sheet.mergeCells(summaryRow.number, 1, summaryRow.number, colCount)
    }
  }

  // Atur lebar kolom proporsional
  spec.columns.forEach((col, index) => {
    const worksheetCol = sheet.getColumn(index + 1)
    worksheetCol.width = col.width ?? Math.max(col.header.length + 6, 14)
  })

  const rawBuffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(rawBuffer)
}

async function generateExportPayload(
  spec: ExportDocumentSpec,
  filenamePrefix: string,
  format: ExportFormat,
): Promise<ExportBinaryPayload> {
  if (format === 'pdf') {
    return {
      buffer: buildPdfTableBuffer(spec),
      contentType: 'application/pdf',
      filename: buildSafeExportFilename(filenamePrefix, 'pdf'),
    }
  }

  return {
    buffer: await buildExcelWorkbookBuffer(spec),
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: buildSafeExportFilename(filenamePrefix, 'excel'),
  }
}

// Pemeriksaan otorisasi ketat di server: memastikan Guru tidak pernah dapat mengekspor data milik guru lain
async function verifyTeacherScopeAccess(params: {
  user: AuthUser
  academicYearId: string
  teacherIdParam?: string
  subjectAssignmentId?: string
  classId?: string
  allowHomeroomClasses?: boolean
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (params.user.role !== USER_ROLES.TEACHER) {
    return { ok: true }
  }

  // Tolak eksplisit bila guru mencoba meminta teacherId milik guru lain
  if (
    params.teacherIdParam &&
    params.teacherIdParam !== 'all' &&
    params.teacherIdParam !== params.user.id
  ) {
    return {
      ok: false,
      message: 'Anda tidak memiliki akses untuk mengekspor data milik guru lain.',
    }
  }

  const db = getDb()

  // Ambil daftar kelas perwalian bila fitur tersebut mengizinkan Wali Kelas melihat kelasnya
  let homeroomClassIds: string[] = []
  if (params.allowHomeroomClasses) {
    const homeroomRows = await db
      .select({ id: classes.id })
      .from(classes)
      .where(
        and(
          eq(classes.homeroomTeacherId, params.user.id),
          eq(classes.academicYearId, params.academicYearId),
        ),
      )
    homeroomClassIds = homeroomRows.map((row) => row.id)
  }

  if (params.subjectAssignmentId && params.subjectAssignmentId !== 'all') {
    if (!isUuid(params.subjectAssignmentId)) {
      return {
        ok: false,
        message: 'Penugasan mengajar tidak valid.',
      }
    }

    const assignmentRows = await db
      .select({
        id: subjectAssignments.id,
        teacherId: subjectAssignments.teacherId,
        classId: subjectAssignments.classId,
      })
      .from(subjectAssignments)
      .where(
        and(
          eq(subjectAssignments.id, params.subjectAssignmentId),
          eq(subjectAssignments.academicYearId, params.academicYearId),
        ),
      )
      .limit(1)

    const assignment = assignmentRows[0]
    const allowedByOwner = assignment?.teacherId === params.user.id
    const allowedByHomeroom = Boolean(
      assignment && params.allowHomeroomClasses && homeroomClassIds.includes(assignment.classId),
    )

    if (!assignment || (!allowedByOwner && !allowedByHomeroom)) {
      return {
        ok: false,
        message: 'Anda tidak memiliki akses untuk mengekspor data penugasan mengajar guru lain.',
      }
    }
  }

  if (params.classId && params.classId !== 'all') {
    if (!isUuid(params.classId)) {
      return {
        ok: false,
        message: 'Filter kelas tidak valid.',
      }
    }

    const isOwnHomeroom = Boolean(
      params.allowHomeroomClasses && homeroomClassIds.includes(params.classId),
    )

    if (!isOwnHomeroom) {
      const taughtClassRows = await db
        .select({ id: subjectAssignments.id })
        .from(subjectAssignments)
        .where(
          and(
            eq(subjectAssignments.academicYearId, params.academicYearId),
            eq(subjectAssignments.teacherId, params.user.id),
            eq(subjectAssignments.classId, params.classId),
          ),
        )
        .limit(1)

      if (taughtClassRows.length === 0) {
        return {
          ok: false,
          message: 'Anda tidak memiliki akses untuk mengekspor data kelas yang tidak Anda ampu.',
        }
      }
    }
  }

  return { ok: true }
}

// ============================================================================
// 1. EKSPOR JURNAL MENGAJAR (PDF & Excel)
// ============================================================================
export async function exportJournals(
  params: JournalExportQueryParams,
  user: AuthUser,
): Promise<ExportServiceResult> {
  await ensureDatabaseBootstrapped()

  // Siswa tidak diperbolehkan mengekspor jurnal mengajar
  if (user.role === USER_ROLES.STUDENT) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Siswa tidak memiliki akses untuk mengekspor jurnal mengajar.',
    }
  }

  const activeAcademicYear = await getActiveAcademicYear()
  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif untuk diekspor.',
    }
  }

  const scopeCheck = await verifyTeacherScopeAccess({
    user,
    academicYearId: activeAcademicYear.id,
    teacherIdParam: params.teacherId,
    subjectAssignmentId: params.subjectAssignmentId,
    classId: params.classId,
    allowHomeroomClasses: false,
  })
  if (!scopeCheck.ok) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: scopeCheck.message,
    }
  }

  const [schoolHeader, listResult] = await Promise.all([
    getSchoolHeaderLabel(),
    listTeachingJournals(
      {
        search: params.search,
        sortBy: params.sortBy,
        sortDir: params.sortDir,
        subjectAssignmentId: params.subjectAssignmentId,
        classId: params.classId,
        teacherId: user.role === USER_ROLES.TEACHER ? 'all' : params.teacherId,
        dateFrom: params.dateFrom,
        dateTo: params.dateTo,
        page: 1,
        pageSize: MAX_EXPORT_ROWS,
      },
      user,
    ),
  ])

  const periodRangeLabel =
    params.dateFrom || params.dateTo
      ? `Rentang Tanggal: ${params.dateFrom ? formatIndonesianDateShort(params.dateFrom) : 'Awal'} s.d. ${params.dateTo ? formatIndonesianDateShort(params.dateTo) : 'Terbaru'}`
      : 'Rentang Tanggal: Semua pertemuan pada tahun ajaran aktif'

  const metadataLines = [
    `Tahun Ajaran: ${activeAcademicYear.name} (Semester ${activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}) · ${periodRangeLabel}`,
    `Diunduh oleh: ${user.name} · Waktu cetak: ${formatPrintedTimestamp()}`,
  ]
  if (params.search.trim()) {
    metadataLines.push(`Filter pencarian: "${params.search.trim()}"`)
  }

  const includeTeacherColumn = user.role !== USER_ROLES.TEACHER

  const columns: ExportTableColumn[] = [
    { header: 'No', width: 6, align: 'center' },
    { header: 'Tanggal', width: 13, align: 'center' },
    { header: 'Pert.', width: 8, align: 'center' },
    { header: 'Kelas', width: 12 },
    { header: 'Mata Pelajaran', width: 22 },
    ...(includeTeacherColumn ? [{ header: 'Guru', width: 20 }] : []),
    { header: 'Materi', width: 32 },
    { header: 'Catatan Kejadian', width: 24 },
    { header: 'Refleksi', width: 24 },
    { header: 'Presensi (H/S/I/A)', width: 18, align: 'center' },
  ]

  const rows: Array<Array<string | number>> = listResult.items.map((item, idx) => {
    const att = item.attendanceSummary
    const attText = `${att.present}/${att.sick}/${att.excused}/${att.absent}`
    return [
      idx + 1,
      formatIndonesianDateShort(item.date),
      item.meetingNumber,
      item.className,
      `${item.subjectName} (${item.subjectCode})`,
      ...(includeTeacherColumn ? [item.teacherName] : []),
      item.topic,
      item.incidentNotes ?? '-',
      item.reflection ?? '-',
      attText,
    ]
  })

  const payload = await generateExportPayload(
    {
      sheetName: 'Jurnal Mengajar',
      schoolHeader,
      title: 'LAPORAN JURNAL MENGAJAR',
      metadataLines,
      columns,
      rows,
      orientation: 'landscape',
      summaryLine: `Total Jurnal Ditampilkan: ${listResult.items.length} pertemuan`,
    },
    'jurnal-mengajar',
    params.format,
  )

  return { ok: true, data: payload }
}

// ============================================================================
// 2. EKSPOR REKAP PRESENSI (PDF & Excel)
// ============================================================================
export async function exportAttendanceRecap(
  params: AttendanceExportQueryParams,
  user: AuthUser,
): Promise<ExportServiceResult> {
  await ensureDatabaseBootstrapped()

  const activeAcademicYear = await getActiveAcademicYear()
  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif untuk diekspor.',
    }
  }

  // Untuk Guru & Wali Kelas: boleh mengekspor kelas/penugasan yang diampu atau kelas perwaliannya
  const scopeCheck = await verifyTeacherScopeAccess({
    user,
    academicYearId: activeAcademicYear.id,
    subjectAssignmentId: params.subjectAssignmentId,
    classId: params.classId,
    allowHomeroomClasses: true,
  })
  if (!scopeCheck.ok) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: scopeCheck.message,
    }
  }

  const [schoolHeader, recap] = await Promise.all([
    getSchoolHeaderLabel(),
    getAttendanceRecap(
      {
        search: params.search,
        sortBy: params.sortBy,
        sortDir: params.sortDir,
        period: params.period,
        month: params.month,
        classId: params.classId,
        subjectAssignmentId: params.subjectAssignmentId,
        page: 1,
        pageSize: MAX_EXPORT_ROWS,
      },
      user,
    ),
  ])

  if (!recap.attendanceRule.configured) {
    return {
      ok: false,
      status: 400,
      code: 'ATTENDANCE_SETTINGS_UNCONFIGURED',
      message: 'Pengaturan presensi belum diisi oleh Admin sekolah sehingga laporan belum dapat diekspor.',
    }
  }

  const periodText =
    recap.period === 'month'
      ? `Periode: Bulan ${formatMonthLabel(recap.month)}`
      : `Periode: Semester ${activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'} (${activeAcademicYear.name})`

  const ruleText = `Aturan kehadiran: Sakit ${recap.attendanceRule.sickCountsAsPresent ? 'dihitung hadir' : 'tidak dihitung hadir'}, Izin ${recap.attendanceRule.excusedCountsAsPresent ? 'dihitung hadir' : 'tidak dihitung hadir'}`

  const metadataLines = [
    `Tahun Ajaran: ${activeAcademicYear.name} · ${periodText}`,
    `${ruleText} · Waktu cetak: ${formatPrintedTimestamp()}`,
  ]
  if (recap.isStudentView && recap.studentProfile) {
    metadataLines.push(
      `Siswa: ${recap.studentProfile.name} (NISN: ${recap.studentProfile.nisn})${recap.studentProfile.className ? ` · Kelas ${recap.studentProfile.className}` : ''}`,
    )
  } else {
    metadataLines.push(`Diunduh oleh: ${user.name}`)
  }

  const columns: ExportTableColumn[] = recap.isStudentView
    ? [
        { header: 'No', width: 6, align: 'center' },
        { header: 'Mata Pelajaran', width: 28 },
        { header: 'Guru Pengampu', width: 22 },
        { header: 'Hadir', width: 9, align: 'right' },
        { header: 'Sakit', width: 9, align: 'right' },
        { header: 'Izin', width: 9, align: 'right' },
        { header: 'Alpa', width: 9, align: 'right' },
        { header: 'Total', width: 9, align: 'right' },
        { header: 'Kehadiran (%)', width: 14, align: 'right' },
      ]
    : [
        { header: 'No', width: 6, align: 'center' },
        { header: 'NISN', width: 14 },
        { header: 'Nama Siswa', width: 24 },
        { header: 'Kelas', width: 12 },
        { header: 'Mata Pelajaran', width: 24 },
        { header: 'Hadir', width: 8, align: 'right' },
        { header: 'Sakit', width: 8, align: 'right' },
        { header: 'Izin', width: 8, align: 'right' },
        { header: 'Alpa', width: 8, align: 'right' },
        { header: 'Total', width: 8, align: 'right' },
        { header: 'Kehadiran (%)', width: 14, align: 'right' },
      ]

  const rows: Array<Array<string | number>> = recap.items.map((row, idx) =>
    recap.isStudentView
      ? [
          idx + 1,
          `${row.subjectName} (${row.subjectCode})`,
          row.teacherName ?? '-',
          row.presentCount,
          row.sickCount,
          row.excusedCount,
          row.absentCount,
          row.totalMeetings,
          row.totalMeetings > 0 ? `${row.attendancePercentage.toFixed(1)}%` : '-',
        ]
      : [
          idx + 1,
          row.nisn,
          row.studentName,
          row.className,
          `${row.subjectName} (${row.subjectCode})`,
          row.presentCount,
          row.sickCount,
          row.excusedCount,
          row.absentCount,
          row.totalMeetings,
          row.totalMeetings > 0 ? `${row.attendancePercentage.toFixed(1)}%` : '-',
        ],
  )

  const summaryLine =
    recap.totals.totalMeetings > 0
      ? `Ringkasan Total — Hadir: ${recap.totals.presentCount}, Sakit: ${recap.totals.sickCount}, Izin: ${recap.totals.excusedCount}, Alpa: ${recap.totals.absentCount} | Rata-rata Kehadiran: ${recap.totals.attendancePercentage.toFixed(1)}%`
      : 'Belum ada catatan presensi pada periode ini.'

  const payload = await generateExportPayload(
    {
      sheetName: 'Rekap Presensi',
      schoolHeader,
      title: 'LAPORAN REKAP PRESENSI SISWA',
      metadataLines,
      columns,
      rows,
      orientation: 'landscape',
      summaryLine,
    },
    'rekap-presensi',
    params.format,
  )

  return { ok: true, data: payload }
}

// ============================================================================
// 3. EKSPOR DAFTAR ASESMEN & REKAP NILAI (PDF & Excel)
// ============================================================================
export async function exportGrades(
  params: GradeExportQueryParams,
  user: AuthUser,
): Promise<ExportServiceResult> {
  await ensureDatabaseBootstrapped()

  const activeAcademicYear = await getActiveAcademicYear()
  if (!activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif untuk diekspor.',
    }
  }

  // Untuk Guru: hanya penugasan yang diampu oleh guru tersebut
  const scopeCheck = await verifyTeacherScopeAccess({
    user,
    academicYearId: activeAcademicYear.id,
    subjectAssignmentId: params.subjectAssignmentId,
    classId: params.classId,
    allowHomeroomClasses: false,
  })
  if (!scopeCheck.ok) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: scopeCheck.message,
    }
  }

  const [schoolHeader, overview] = await Promise.all([
    getSchoolHeaderLabel(),
    getGradesOverview(
      {
        search: params.search,
        sortBy: params.sortBy,
        sortDir: params.sortDir,
        tab: params.tab,
        classId: params.classId,
        subjectAssignmentId: params.subjectAssignmentId,
        categoryId: params.categoryId,
        page: 1,
        pageSize: MAX_EXPORT_ROWS,
      },
      user,
    ),
  ])

  if (!overview.gradingRule.configured) {
    return {
      ok: false,
      status: 400,
      code: 'GRADING_SETTINGS_UNCONFIGURED',
      message: 'Pengaturan penilaian belum diisi oleh Admin sekolah sehingga data nilai belum dapat diekspor.',
    }
  }

  const ruleLine = `Rentang Nilai: ${overview.gradingRule.minScore ?? 0}–${overview.gradingRule.maxScore ?? 100} · Batas Ketercapaian: ${overview.gradingRule.passingGrade ?? '-'}`
  const metadataLines = [
    `Tahun Ajaran: ${activeAcademicYear.name} (Semester ${activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}) · ${ruleLine}`,
    `Waktu cetak: ${formatPrintedTimestamp()}`,
  ]
  if (overview.isStudentView && overview.studentProfile) {
    metadataLines.push(
      `Siswa: ${overview.studentProfile.name} (NISN: ${overview.studentProfile.nisn})${overview.studentProfile.className ? ` · Kelas ${overview.studentProfile.className}` : ''}`,
    )
  } else {
    metadataLines.push(`Diunduh oleh: ${user.name}`)
  }

  // Tab 1: Daftar Asesmen
  if (params.tab === 'assessments') {
    const items = overview.assessments.items
    const columns: ExportTableColumn[] = overview.isStudentView
      ? [
          { header: 'No', width: 6, align: 'center' },
          { header: 'Tanggal', width: 13, align: 'center' },
          { header: 'Mata Pelajaran', width: 24 },
          { header: 'Judul Asesmen', width: 26 },
          { header: 'Kategori', width: 20 },
          { header: 'Nilai Awal', width: 11, align: 'right' },
          { header: 'Remedial', width: 11, align: 'right' },
          { header: 'Nilai Akhir', width: 12, align: 'right' },
          { header: 'Status', width: 15, align: 'center' },
        ]
      : [
          { header: 'No', width: 6, align: 'center' },
          { header: 'Tanggal', width: 13, align: 'center' },
          { header: 'Kelas', width: 12 },
          { header: 'Mata Pelajaran', width: 24 },
          { header: 'Judul Asesmen', width: 26 },
          { header: 'Kategori (Bobot)', width: 22 },
          { header: 'Batas', width: 10, align: 'right' },
          { header: 'Terisi', width: 12, align: 'center' },
          { header: 'Rata-rata', width: 11, align: 'right' },
        ]

    const rows: Array<Array<string | number>> = items.map((item, idx) =>
      overview.isStudentView
        ? [
            idx + 1,
            formatIndonesianDateShort(item.date),
            item.subjectName,
            item.title,
            `${item.categoryName} (${ASSESSMENT_TYPE_LABELS[item.categoryType]} · ${item.categoryWeight}%)`,
            formatScoreText(item.studentInitialScore),
            formatScoreText(item.studentRemedialScore),
            formatScoreText(item.studentFinalScore),
            item.studentIsPassed === null
              ? 'Belum dinilai'
              : item.studentIsPassed
                ? 'Tercapai'
                : 'Perlu Bimbingan',
          ]
        : [
            idx + 1,
            formatIndonesianDateShort(item.date),
            item.className,
            `${item.subjectName} (${item.subjectCode})`,
            item.title,
            `${item.categoryName} (${item.categoryWeight}%)`,
            formatScoreText(item.passingThreshold),
            `${item.scoredCount}/${item.totalStudents}`,
            formatScoreText(item.averageScore),
          ],
    )

    const payload = await generateExportPayload(
      {
        sheetName: 'Daftar Asesmen',
        schoolHeader,
        title: 'LAPORAN DAFTAR ASESMEN SISWA',
        metadataLines,
        columns,
        rows,
        orientation: 'landscape',
        summaryLine: `Total Asesmen Ditampilkan: ${items.length}`,
      },
      'daftar-asesmen',
      params.format,
    )

    return { ok: true, data: payload }
  }

  // Tab 2: Rekap Nilai Akhir Berbobot
  const recapItems = overview.recap.items
  const columns: ExportTableColumn[] = overview.isStudentView
    ? [
        { header: 'No', width: 6, align: 'center' },
        { header: 'Mata Pelajaran', width: 26 },
        { header: 'Guru Pengampu', width: 22 },
        { header: 'Rincian Nilai per Kategori', width: 38 },
        { header: 'Nilai Akhir', width: 12, align: 'right' },
        { header: 'Status', width: 16, align: 'center' },
      ]
    : [
        { header: 'No', width: 6, align: 'center' },
        { header: 'NISN', width: 14 },
        { header: 'Nama Siswa', width: 24 },
        { header: 'Kelas', width: 12 },
        { header: 'Mata Pelajaran', width: 22 },
        { header: 'Rincian Nilai per Kategori', width: 38 },
        { header: 'Nilai Akhir', width: 12, align: 'right' },
        { header: 'Status', width: 16, align: 'center' },
      ]

  const rows: Array<Array<string | number>> = recapItems.map((row, idx) => {
    const breakdown =
      row.categoryScores.length > 0
        ? row.categoryScores
            .map(
              (cat) =>
                `${cat.categoryName} (${cat.weight}%): ${formatScoreText(cat.averageScore)}`,
            )
            .join('; ')
        : 'Kategori belum diatur'

    const statusLabel =
      row.isPassed === null
        ? 'Belum lengkap'
        : row.isPassed
          ? 'Tercapai'
          : 'Perlu Bimbingan'

    return overview.isStudentView
      ? [
          idx + 1,
          `${row.subjectName} (${row.subjectCode})`,
          row.teacherName,
          breakdown,
          formatScoreText(row.finalScore),
          statusLabel,
        ]
      : [
          idx + 1,
          row.nisn,
          row.studentName,
          row.className,
          `${row.subjectName} (${row.subjectCode})`,
          breakdown,
          formatScoreText(row.finalScore),
          statusLabel,
        ]
  })

  const scoredValues = recapItems
    .map((item) => item.finalScore)
    .filter((value): value is number => value !== null && Number.isFinite(value))
  const overallAvg =
    scoredValues.length > 0
      ? (scoredValues.reduce((sum, val) => sum + val, 0) / scoredValues.length).toFixed(2)
      : null

  const payload = await generateExportPayload(
    {
      sheetName: 'Rekap Nilai',
      schoolHeader,
      title: 'LAPORAN REKAP NILAI AKHIR BERBOBOT',
      metadataLines,
      columns,
      rows,
      orientation: 'landscape',
      summaryLine: overallAvg
        ? `Total Baris: ${recapItems.length} · Rata-rata Nilai Akhir: ${overallAvg}`
        : `Total Baris: ${recapItems.length}`,
    },
    'rekap-nilai',
    params.format,
  )

  return { ok: true, data: payload }
}

// ============================================================================
// 4. EKSPOR KISI-KISI PENILAIAN (PDF & EXCEL) — Guru (milik sendiri) & Kepala Sekolah
// ============================================================================
export async function exportQuestionBlueprint(
  params: BlueprintExportQueryParams,
  user: AuthUser,
): Promise<ExportServiceResult> {
  await ensureDatabaseBootstrapped()

  const detailResult = await getQuestionBlueprintDetail(params.blueprintId, user)
  if (!detailResult.ok) {
    return {
      ok: false,
      status: detailResult.status === 409 ? 400 : detailResult.status,
      code: detailResult.code,
      message: detailResult.message,
    }
  }

  const blueprint = detailResult.data
  const [activeAcademicYear, schoolHeader] = await Promise.all([
    getActiveAcademicYear(),
    getSchoolHeaderLabel(),
  ])

  const difficultyText = blueprint.summary.byDifficulty
    .map((entry) => `${QUESTION_DIFFICULTY_LABELS[entry.difficulty]}: ${entry.count} (${entry.percentage}%)`)
    .join(' · ')
  const typeText = blueprint.summary.byType
    .map((entry) => `${QUESTION_TYPE_LABELS[entry.questionType]}: ${entry.count}`)
    .join(' · ')

  const metadataLines: string[] = [
    `Judul Kisi-Kisi: ${blueprint.title}${blueprint.assessmentLabel ? ` (${blueprint.assessmentLabel})` : ''}`,
    `Kelas & Mata Pelajaran: Kelas ${blueprint.className} — ${blueprint.subjectName} (${blueprint.subjectCode}) · Guru: ${blueprint.teacherName}`,
    ...(activeAcademicYear
      ? [
          `Tahun Ajaran: ${activeAcademicYear.name} (${
            activeAcademicYear.semester === 'ganjil' ? 'Semester Ganjil' : 'Semester Genap'
          })`,
        ]
      : []),
    `Ringkasan Soal: ${blueprint.summary.totalQuestions} butir · Total Bobot: ${blueprint.summary.totalScoreWeight} · ${typeText}`,
    `Sebaran Tingkat Kesulitan: ${difficultyText}`,
    `Dicetak pada: ${formatPrintedTimestamp()}`,
  ]

  const detailColumns: ExportTableColumn[] = [
    { header: 'No. Soal', width: 9, align: 'center' },
    { header: 'Tujuan Pembelajaran', width: 32 },
    { header: 'Indikator Soal', width: 28 },
    { header: 'Bentuk Soal', width: 14, align: 'center' },
    { header: 'Kesulitan', width: 12, align: 'center' },
    { header: 'Bobot', width: 8, align: 'center' },
    { header: 'Kunci / Pedoman', width: 22 },
  ]

  const detailRows: Array<Array<string | number>> = blueprint.items.map((item) => [
    item.questionNumber,
    item.learningObjectiveCode
      ? `[${item.learningObjectiveCode}] ${item.learningObjective}`
      : item.learningObjective,
    item.indicator || '-',
    QUESTION_TYPE_LABELS[item.questionType],
    QUESTION_DIFFICULTY_LABELS[item.difficulty],
    item.scoreWeight,
    item.answerKey,
  ])

  const summaryColumns: ExportTableColumn[] = [
    { header: 'No', width: 6, align: 'center' },
    { header: 'Tujuan Pembelajaran', width: 42 },
    { header: 'Mudah', width: 10, align: 'center' },
    { header: 'Sedang', width: 10, align: 'center' },
    { header: 'Sulit', width: 10, align: 'center' },
    { header: 'Jml Soal', width: 10, align: 'center' },
    { header: 'Total Bobot', width: 12, align: 'center' },
    { header: 'Nomor Soal', width: 20 },
  ]

  const summaryRows: Array<Array<string | number>> = blueprint.summary.byObjective.map(
    (obj, idx) => [
      idx + 1,
      obj.learningObjectiveCode
        ? `[${obj.learningObjectiveCode}] ${obj.learningObjective}`
        : obj.learningObjective,
      obj.easyCount,
      obj.mediumCount,
      obj.hardCount,
      obj.totalQuestions,
      obj.totalScoreWeight,
      obj.questionNumbers.join(', '),
    ],
  )

  const filePrefix = `kisi-kisi-${blueprint.className}-${blueprint.subjectCode}`

  if (params.format === 'pdf') {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'pt',
      format: 'a4',
    })

    const marginX = 36
    let cursorY = 38

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(30, 41, 59)
    doc.text(schoolHeader, marginX, cursorY)
    cursorY += 16

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(15, 23, 42)
    doc.text('KISI-KISI PENILAIAN', marginX, cursorY)
    cursorY += 16

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(71, 85, 105)
    for (const line of metadataLines) {
      doc.text(line, marginX, cursorY)
      cursorY += 12
    }
    cursorY += 6

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [detailColumns.map((col) => col.header)],
      body: detailRows.map((row) => row.map((cell) => String(cell))),
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 5,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [30, 64, 175],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: Object.fromEntries(
        detailColumns.map((col, idx) => [idx, { halign: col.align ?? 'left' }]),
      ),
    })

    const lastY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ??
      cursorY + 60

    let summaryStartY = lastY + 22
    if (summaryStartY > doc.internal.pageSize.getHeight() - 120) {
      doc.addPage()
      summaryStartY = 44
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(15, 23, 42)
    doc.text('RINGKASAN SEBARAN PER TUJUAN PEMBELAJARAN & TINGKAT KESULITAN', marginX, summaryStartY)

    autoTable(doc, {
      startY: summaryStartY + 10,
      margin: { left: marginX, right: marginX },
      head: [summaryColumns.map((col) => col.header)],
      body: summaryRows.map((row) => row.map((cell) => String(cell))),
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 5,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: Object.fromEntries(
        summaryColumns.map((col, idx) => [idx, { halign: col.align ?? 'left' }]),
      ),
    })

    const arrayBuffer = doc.output('arraybuffer')
    return {
      ok: true,
      data: {
        buffer: Buffer.from(arrayBuffer),
        contentType: 'application/pdf',
        filename: buildSafeExportFilename(filePrefix, 'pdf'),
      },
    }
  }

  // Format Excel (.xlsx): 2 lembar kerja (Kisi-Kisi Soal + Ringkasan TP & Kesulitan) dengan sanitasi rumus
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Kasiaar'
  workbook.created = new Date()

  const detailSheet = workbook.addWorksheet('Kisi-Kisi Soal')
  const titleRow = detailSheet.addRow([sanitizeSpreadsheetCell(schoolHeader)])
  titleRow.font = { bold: true, size: 12 }
  const headingRow = detailSheet.addRow([sanitizeSpreadsheetCell('KISI-KISI PENILAIAN')])
  headingRow.font = { bold: true, size: 14 }
  for (const line of metadataLines) {
    const metaRow = detailSheet.addRow([sanitizeSpreadsheetCell(line)])
    metaRow.font = { size: 10, color: { argb: 'FF475569' } }
  }
  detailSheet.addRow([])

  const detailHeaderRow = detailSheet.addRow(
    detailColumns.map((col) => sanitizeSpreadsheetCell(col.header)),
  )
  detailHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  detailHeaderRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  })

  for (const row of detailRows) {
    const added = detailSheet.addRow(row.map((cell) => sanitizeSpreadsheetCell(cell)))
    added.eachCell((cell, colIdx) => {
      const col = detailColumns[colIdx - 1]
      cell.alignment = {
        vertical: 'top',
        horizontal: col?.align ?? 'left',
        wrapText: true,
      }
    })
  }
  detailColumns.forEach((col, idx) => {
    detailSheet.getColumn(idx + 1).width = col.width ?? 18
  })

  const summarySheet = workbook.addWorksheet('Ringkasan TP')
  const sumHeading = summarySheet.addRow([
    sanitizeSpreadsheetCell('RINGKASAN SEBARAN TUJUAN PEMBELAJARAN & TINGKAT KESULITAN'),
  ])
  sumHeading.font = { bold: true, size: 12 }
  summarySheet.addRow([sanitizeSpreadsheetCell(`Kisi-Kisi: ${blueprint.title}`)])
  summarySheet.addRow([])

  const sumHeaderRow = summarySheet.addRow(
    summaryColumns.map((col) => sanitizeSpreadsheetCell(col.header)),
  )
  sumHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  sumHeaderRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  })

  for (const row of summaryRows) {
    const added = summarySheet.addRow(row.map((cell) => sanitizeSpreadsheetCell(cell)))
    added.eachCell((cell, colIdx) => {
      const col = summaryColumns[colIdx - 1]
      cell.alignment = {
        vertical: 'top',
        horizontal: col?.align ?? 'left',
        wrapText: true,
      }
    })
  }
  summaryColumns.forEach((col, idx) => {
    summarySheet.getColumn(idx + 1).width = col.width ?? 18
  })

  const rawBuffer = await workbook.xlsx.writeBuffer()
  return {
    ok: true,
    data: {
      buffer: Buffer.from(rawBuffer),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: buildSafeExportFilename(filePrefix, 'excel'),
    },
  }
}

// ============================================================================
// 5. EKSPOR LAPORAN SUPERVISI DIGITAL (PDF & EXCEL) — Kepala Sekolah & Admin (baca-saja)
// ============================================================================
export async function exportSupervisionReport(
  params: SupervisionExportQueryParams,
  user: AuthUser,
): Promise<ExportServiceResult> {
  if (user.role !== USER_ROLES.HEADMASTER && user.role !== USER_ROLES.ADMIN) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN',
      message: 'Laporan Supervisi Digital hanya dapat diunduh oleh Kepala Sekolah dan Admin.',
    }
  }

  await ensureDatabaseBootstrapped()

  const overviewResult = await getSupervisionOverview(
    {
      ...params,
      page: 1,
      pageSize: MAX_EXPORT_ROWS,
    },
    user,
    { skipPagination: true },
  )
  if (!overviewResult.ok) {
    return {
      ok: false,
      status: overviewResult.status === 409 ? 400 : overviewResult.status,
      code: overviewResult.code,
      message: overviewResult.message,
    }
  }

  const overview = overviewResult.data
  if (!overview.activeAcademicYear) {
    return {
      ok: false,
      status: 400,
      code: 'NO_ACTIVE_ACADEMIC_YEAR',
      message: 'Belum ada tahun ajaran aktif sehingga laporan supervisi belum dapat diekspor.',
    }
  }

  const schoolHeader = await getSchoolHeaderLabel()
  const periodLabel =
    overview.period === 'month' && overview.month
      ? `Bulan ${formatMonthLabel(overview.month)}`
      : 'Semester Aktif Berjalan'

  const metadataLines: string[] = [
    `Tahun Ajaran: ${overview.activeAcademicYear.name} (${
      overview.activeAcademicYear.semester === 'ganjil' ? 'Semester Ganjil' : 'Semester Genap'
    })`,
    `Periode Pemantauan: ${periodLabel}`,
    `Ringkasan Guru: ${overview.summary.totalTeachers} guru · Lengkap: ${overview.summary.completeTeacherCount} · Belum Lengkap: ${overview.summary.incompleteTeacherCount}`,
    `Ringkasan Perangkat Ajar: Total ${overview.summary.totalDocumentsCount} (Disetujui: ${overview.summary.approvedDocumentsCount}, Menunggu Review: ${overview.summary.waitingReviewDocumentsCount}, Draft: ${overview.summary.draftDocumentsCount}, Guru Belum Ada Perangkat: ${overview.summary.teachersWithoutDocumentsCount})`,
    `Dicetak pada: ${formatPrintedTimestamp()}`,
  ]

  const teacherColumns: ExportTableColumn[] = [
    { header: 'No', width: 6, align: 'center' },
    { header: 'Nama Guru', width: 24 },
    { header: 'NIP', width: 16 },
    { header: 'Mapel', width: 8, align: 'center' },
    { header: 'Status Perangkat Ajar', width: 28 },
    { header: 'Jurnal', width: 12, align: 'center' },
    { header: 'Presensi', width: 12, align: 'center' },
    { header: 'Nilai', width: 14, align: 'center' },
    { header: 'Kelengkapan', width: 15, align: 'center' },
  ]

  const teacherRows: Array<Array<string | number>> = overview.teachers.items.map((row, idx) => {
    const docDetail =
      row.totalDocuments === 0
        ? SUPERVISION_DOCUMENT_AGGREGATE_LABELS.belum_ada
        : `${SUPERVISION_DOCUMENT_AGGREGATE_LABELS[row.documentStatus]} (Setuju: ${row.approvedDocuments}, Review: ${row.waitingReviewDocuments}, Draft: ${row.draftDocuments})`

    return [
      idx + 1,
      row.teacherName,
      row.teacherNip || '-',
      row.assignmentCount,
      docDetail,
      row.hasJournal ? `Sudah (${row.journalCount})` : 'Belum',
      row.hasAttendance ? `Sudah (${row.attendanceEntryCount})` : 'Belum',
      row.hasGrades ? `Sudah (${row.assessmentCount} asesmen)` : 'Belum',
      row.isComplete ? 'Lengkap' : 'Belum Lengkap',
    ]
  })

  const docColumns: ExportTableColumn[] = [
    { header: 'No', width: 6, align: 'center' },
    { header: 'Nama Guru', width: 22 },
    { header: 'Jenis', width: 14, align: 'center' },
    { header: 'Judul Perangkat Ajar', width: 28 },
    { header: 'Kelas / Mapel', width: 22 },
    { header: 'Status', width: 16, align: 'center' },
    { header: 'Catatan Review Terakhir', width: 28 },
  ]

  const docRows: Array<Array<string | number>> = overview.documents.items.map((doc, idx) => [
    idx + 1,
    doc.teacherName,
    TEACHING_DOCUMENT_TYPE_LABELS[doc.type],
    doc.title,
    `${doc.className} · ${doc.subjectName}`,
    TEACHING_DOCUMENT_STATUS_LABELS[doc.status],
    doc.reviewNotes || '-',
  ])

  const filePrefix =
    overview.period === 'month' && overview.month
      ? `laporan-supervisi-${overview.month}`
      : 'laporan-supervisi-semester'

  if (params.format === 'pdf') {
    const doc = new jsPDF({
      orientation: 'landscape',
      unit: 'pt',
      format: 'a4',
    })

    const marginX = 36
    let cursorY = 38

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(30, 41, 59)
    doc.text(schoolHeader, marginX, cursorY)
    cursorY += 16

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(15, 23, 42)
    doc.text('LAPORAN SUPERVISI DIGITAL ADMINISTRASI GURU', marginX, cursorY)
    cursorY += 16

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(71, 85, 105)
    for (const line of metadataLines) {
      doc.text(line, marginX, cursorY)
      cursorY += 12
    }
    cursorY += 6

    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX },
      head: [teacherColumns.map((col) => col.header)],
      body:
        teacherRows.length > 0
          ? teacherRows.map((row) => row.map((cell) => String(cell)))
          : [['-', 'Belum ada data guru yang sesuai filter.', '-', '-', '-', '-', '-', '-', '-']],
      styles: {
        font: 'helvetica',
        fontSize: 8.2,
        cellPadding: 4.5,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [30, 64, 175],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: Object.fromEntries(
        teacherColumns.map((col, idx) => [idx, { halign: col.align ?? 'left' }]),
      ),
    })

    const lastY =
      (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ??
      cursorY + 60
    let secondStartY = lastY + 22
    if (secondStartY > doc.internal.pageSize.getHeight() - 120) {
      doc.addPage()
      secondStartY = 44
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(11)
    doc.setTextColor(15, 23, 42)
    doc.text('DAFTAR STATUS & CATATAN REVIEW PERANGKAT AJAR', marginX, secondStartY)

    autoTable(doc, {
      startY: secondStartY + 10,
      margin: { left: marginX, right: marginX },
      head: [docColumns.map((col) => col.header)],
      body:
        docRows.length > 0
          ? docRows.map((row) => row.map((cell) => String(cell)))
          : [['-', 'Belum ada perangkat ajar yang sesuai filter.', '-', '-', '-', '-', '-']],
      styles: {
        font: 'helvetica',
        fontSize: 8.2,
        cellPadding: 4.5,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [15, 118, 110],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: Object.fromEntries(
        docColumns.map((col, idx) => [idx, { halign: col.align ?? 'left' }]),
      ),
    })

    const arrayBuffer = doc.output('arraybuffer')
    return {
      ok: true,
      data: {
        buffer: Buffer.from(arrayBuffer),
        contentType: 'application/pdf',
        filename: buildSafeExportFilename(filePrefix, 'pdf'),
      },
    }
  }

  // Format Excel (.xlsx): 2 lembar kerja (Kelengkapan Guru + Status Perangkat Ajar) dengan sanitasi rumus
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Kasiaar'
  workbook.created = new Date()

  const teacherSheet = workbook.addWorksheet('Kelengkapan Guru')
  const titleRow = teacherSheet.addRow([sanitizeSpreadsheetCell(schoolHeader)])
  titleRow.font = { bold: true, size: 12 }
  const headingRow = teacherSheet.addRow([
    sanitizeSpreadsheetCell('LAPORAN SUPERVISI DIGITAL ADMINISTRASI GURU'),
  ])
  headingRow.font = { bold: true, size: 14 }
  for (const line of metadataLines) {
    const metaRow = teacherSheet.addRow([sanitizeSpreadsheetCell(line)])
    metaRow.font = { size: 10, color: { argb: 'FF475569' } }
  }
  teacherSheet.addRow([])

  const teacherHeaderRow = teacherSheet.addRow(
    teacherColumns.map((col) => sanitizeSpreadsheetCell(col.header)),
  )
  teacherHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  teacherHeaderRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E40AF' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  })

  for (const row of teacherRows) {
    const added = teacherSheet.addRow(row.map((cell) => sanitizeSpreadsheetCell(cell)))
    added.eachCell((cell, colIdx) => {
      const col = teacherColumns[colIdx - 1]
      cell.alignment = {
        vertical: 'top',
        horizontal: col?.align ?? 'left',
        wrapText: true,
      }
    })
  }
  teacherColumns.forEach((col, idx) => {
    teacherSheet.getColumn(idx + 1).width = col.width ?? 18
  })

  const docSheet = workbook.addWorksheet('Status Perangkat Ajar')
  const docHeading = docSheet.addRow([
    sanitizeSpreadsheetCell('DAFTAR STATUS & CATATAN REVIEW PERANGKAT AJAR'),
  ])
  docHeading.font = { bold: true, size: 12 }
  docSheet.addRow([sanitizeSpreadsheetCell(`Periode: ${periodLabel}`)])
  docSheet.addRow([])

  const docHeaderRow = docSheet.addRow(
    docColumns.map((col) => sanitizeSpreadsheetCell(col.header)),
  )
  docHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  docHeaderRow.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } }
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  })

  for (const row of docRows) {
    const added = docSheet.addRow(row.map((cell) => sanitizeSpreadsheetCell(cell)))
    added.eachCell((cell, colIdx) => {
      const col = docColumns[colIdx - 1]
      cell.alignment = {
        vertical: 'top',
        horizontal: col?.align ?? 'left',
        wrapText: true,
      }
    })
  }
  docColumns.forEach((col, idx) => {
    docSheet.getColumn(idx + 1).width = col.width ?? 18
  })

  const rawBuffer = await workbook.xlsx.writeBuffer()
  return {
    ok: true,
    data: {
      buffer: Buffer.from(rawBuffer),
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: buildSafeExportFilename(filePrefix, 'excel'),
    },
  }
}
