import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  AttendanceClassSubjectCell,
  AttendanceCountCell,
  AttendancePercentageCell,
  AttendanceStudentCell,
  AttendanceStudentSubjectCell,
} from '@/features/attendance/components/cells/attendance-recap-cells'
import type { AttendanceRecapRowDto } from '@/shared/types/attendance'

const columnHelper = columnHelperFor<AttendanceRecapRowDto>()

export interface AttendanceRecapColumnOptions {
  isStudent: boolean
}

export function createAttendanceRecapColumns({
  isStudent,
}: AttendanceRecapColumnOptions): DataTableColumnDef<AttendanceRecapRowDto>[] {
  const numericCols = columnHelper.columns([
    columnHelper.accessor('presentCount', {
      header: 'Hadir',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <AttendanceCountCell value={info.getValue()} tone="success" />,
    }),
    columnHelper.accessor('sickCount', {
      header: 'Sakit',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <AttendanceCountCell value={info.getValue()} tone="warning" />,
    }),
    columnHelper.accessor('excusedCount', {
      header: 'Izin',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <AttendanceCountCell value={info.getValue()} tone="info" />,
    }),
    columnHelper.accessor('absentCount', {
      header: 'Alpa',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <AttendanceCountCell value={info.getValue()} tone="error" />,
    }),
    columnHelper.accessor('totalMeetings', {
      header: 'Total',
      enableSorting: true,
      meta: { align: 'right', numeric: true },
      cell: (info) => <AttendanceCountCell value={info.getValue()} tone="default" />,
    }),
    columnHelper.accessor('attendancePercentage', {
      header: 'Kehadiran',
      enableSorting: true,
      meta: { align: 'right', numeric: true },
      cell: ({ row }) => (
        <AttendancePercentageCell
          percentage={row.original.attendancePercentage}
          totalMeetings={row.original.totalMeetings}
        />
      ),
    }),
  ])

  if (isStudent) {
    return [
      ...columnHelper.columns([
        columnHelper.accessor('subjectName', {
          header: 'Mata Pelajaran',
          enableSorting: true,
          cell: ({ row }) => (
            <AttendanceStudentSubjectCell
              subjectName={row.original.subjectName}
              subjectCode={row.original.subjectCode}
              teacherName={row.original.teacherName}
            />
          ),
        }),
      ]),
      ...numericCols,
    ]
  }

  return [
    ...columnHelper.columns([
      columnHelper.accessor('studentName', {
        header: 'Siswa',
        enableSorting: true,
        cell: ({ row }) => (
          <AttendanceStudentCell studentName={row.original.studentName} nisn={row.original.nisn} />
        ),
      }),
      columnHelper.accessor('className', {
        header: 'Kelas & Mapel',
        enableSorting: true,
        cell: ({ row }) => (
          <AttendanceClassSubjectCell
            className={row.original.className}
            subjectName={row.original.subjectName}
            subjectCode={row.original.subjectCode}
            teacherName={row.original.teacherName}
          />
        ),
      }),
    ]),
    ...numericCols,
  ]
}
