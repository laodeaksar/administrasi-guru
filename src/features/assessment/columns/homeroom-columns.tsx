import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  GradeRecapComponentsCell,
  GradeRecapFinalScoreCell,
  GradeRecapStudentCell,
  GradeRecapSubjectCell,
} from '@/features/assessment/components/cells/grade-recap-cells'
import {
  HomeroomAttendanceCountCell,
  HomeroomAttendancePercentageCell,
  HomeroomAttendanceStudentCell,
  HomeroomAttendanceSubjectCell,
} from '@/features/assessment/components/cells/homeroom-attendance-cells'
import type { GradeRecapRowDto } from '@/shared/types/assessment'
import type { AttendanceRecapRowDto } from '@/shared/types/attendance'

const gradeColumnHelper = columnHelperFor<GradeRecapRowDto>()
const attendanceColumnHelper = columnHelperFor<AttendanceRecapRowDto>()

export function createHomeroomGradeColumns(): DataTableColumnDef<GradeRecapRowDto>[] {
  return gradeColumnHelper.columns([
    gradeColumnHelper.accessor('studentName', {
      header: 'Siswa',
      enableSorting: true,
      cell: ({ row }) => (
        <GradeRecapStudentCell studentName={row.original.studentName} nisn={row.original.nisn} />
      ),
    }),
    gradeColumnHelper.accessor('subjectName', {
      header: 'Mata Pelajaran',
      enableSorting: true,
      cell: ({ row }) => (
        <GradeRecapSubjectCell
          subjectName={row.original.subjectName}
          subjectCode={row.original.subjectCode}
          teacherName={row.original.teacherName}
        />
      ),
    }),
    gradeColumnHelper.display({
      id: 'components',
      header: 'Rincian Komponen & Bobot',
      enableSorting: false,
      cell: ({ row }) => (
        <GradeRecapComponentsCell categoryScores={row.original.categoryScores} />
      ),
    }),
    gradeColumnHelper.accessor('finalScore', {
      header: 'Nilai Akhir',
      enableSorting: true,
      meta: { align: 'right', numeric: true },
      cell: ({ row }) => (
        <GradeRecapFinalScoreCell
          finalScore={row.original.finalScore}
          isPassed={row.original.isPassed}
        />
      ),
    }),
  ])
}

export function createHomeroomAttendanceColumns(): DataTableColumnDef<AttendanceRecapRowDto>[] {
  return attendanceColumnHelper.columns([
    attendanceColumnHelper.accessor('studentName', {
      header: 'Siswa',
      enableSorting: true,
      cell: ({ row }) => (
        <HomeroomAttendanceStudentCell
          studentName={row.original.studentName}
          nisn={row.original.nisn}
        />
      ),
    }),
    attendanceColumnHelper.accessor('subjectName', {
      header: 'Mata Pelajaran',
      enableSorting: true,
      cell: ({ row }) => (
        <HomeroomAttendanceSubjectCell
          subjectName={row.original.subjectName}
          subjectCode={row.original.subjectCode}
          teacherName={row.original.teacherName}
        />
      ),
    }),
    attendanceColumnHelper.accessor('presentCount', {
      header: 'Hadir',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <HomeroomAttendanceCountCell value={info.getValue()} tone="success" />,
    }),
    attendanceColumnHelper.accessor('sickCount', {
      header: 'Sakit',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <HomeroomAttendanceCountCell value={info.getValue()} tone="warning" />,
    }),
    attendanceColumnHelper.accessor('excusedCount', {
      header: 'Izin',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <HomeroomAttendanceCountCell value={info.getValue()} tone="info" />,
    }),
    attendanceColumnHelper.accessor('absentCount', {
      header: 'Alpa',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <HomeroomAttendanceCountCell value={info.getValue()} tone="error" />,
    }),
    attendanceColumnHelper.accessor('totalMeetings', {
      header: 'Total',
      enableSorting: true,
      meta: { align: 'right', numeric: true },
      cell: (info) => <HomeroomAttendanceCountCell value={info.getValue()} tone="default" />,
    }),
    attendanceColumnHelper.accessor('attendancePercentage', {
      header: 'Kehadiran',
      enableSorting: true,
      meta: { align: 'right', numeric: true },
      cell: ({ row }) => (
        <HomeroomAttendancePercentageCell
          percentage={row.original.attendancePercentage}
          totalMeetings={row.original.totalMeetings}
        />
      ),
    }),
  ])
}
