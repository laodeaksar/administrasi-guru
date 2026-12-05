import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  HeadmasterCompletionBadgeCell,
  HeadmasterOverallStatusCell,
  HeadmasterTeacherCell,
} from '@/features/dashboard/components/cells/headmaster-cells'
import type { TeacherCompletenessRowDto } from '@/shared/types/dashboard'

const columnHelper = columnHelperFor<TeacherCompletenessRowDto>()

export function createHeadmasterCompletenessColumns(): DataTableColumnDef<TeacherCompletenessRowDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('teacherName', {
      header: 'Guru',
      enableSorting: true,
      cell: ({ row }) => (
        <HeadmasterTeacherCell
          teacherName={row.original.teacherName}
          teacherNip={row.original.teacherNip}
          assignmentCount={row.original.assignmentCount}
        />
      ),
    }),
    columnHelper.accessor('journalCount', {
      header: 'Jurnal Mengajar',
      enableSorting: true,
      cell: ({ row }) => (
        <HeadmasterCompletionBadgeCell
          isDone={row.original.hasJournal}
          doneLabel={`Sudah (${row.original.journalCount})`}
          tabular
        />
      ),
    }),
    columnHelper.accessor('attendanceEntryCount', {
      header: 'Presensi',
      enableSorting: false,
      cell: ({ row }) => (
        <HeadmasterCompletionBadgeCell
          isDone={row.original.hasAttendance}
          doneLabel="Sudah"
        />
      ),
    }),
    columnHelper.accessor('assessmentCount', {
      header: 'Nilai Siswa',
      enableSorting: true,
      cell: ({ row }) => (
        <HeadmasterCompletionBadgeCell
          isDone={row.original.hasGrades}
          doneLabel={`Sudah (${row.original.assessmentCount} asesmen)`}
          tabular
        />
      ),
    }),
    columnHelper.accessor('isComplete', {
      header: 'Status Periode',
      enableSorting: true,
      cell: ({ row }) => (
        <HeadmasterOverallStatusCell
          assignmentCount={row.original.assignmentCount}
          isComplete={row.original.isComplete}
        />
      ),
    }),
  ])
}
