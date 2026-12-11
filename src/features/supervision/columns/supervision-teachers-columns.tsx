import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  SupervisionTeacherAssignmentCountCell,
  SupervisionTeacherDocumentsCell,
  SupervisionTeacherIdentityCell,
  SupervisionTeacherMetricCell,
  SupervisionTeacherStatusCell,
} from '@/features/supervision/components/cells/supervision-teacher-cells'
import type { SupervisionTeacherRowDto } from '@/shared/types/supervision'

const columnHelper = columnHelperFor<SupervisionTeacherRowDto>()

export interface SupervisionTeachersColumnOptions {
  onViewTeacherDocuments: (teacher: SupervisionTeacherRowDto) => void
}

// Definisi kolom tabel Kelengkapan per Guru pada fitur Supervisi Digital
export function createSupervisionTeachersColumns({
  onViewTeacherDocuments,
}: SupervisionTeachersColumnOptions): DataTableColumnDef<SupervisionTeacherRowDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('teacherName', {
      header: 'Guru',
      enableSorting: true,
      cell: ({ row }) => (
        <SupervisionTeacherIdentityCell
          teacherName={row.original.teacherName}
          teacherNip={row.original.teacherNip}
          teacherEmail={row.original.teacherEmail}
        />
      ),
    }),
    columnHelper.accessor('assignmentCount', {
      header: 'Mapel',
      enableSorting: true,
      cell: ({ row }) => (
        <SupervisionTeacherAssignmentCountCell assignmentCount={row.original.assignmentCount} />
      ),
    }),
    columnHelper.display({
      id: 'documents',
      header: 'Perangkat Ajar',
      enableSorting: false,
      cell: ({ row }) => (
        <SupervisionTeacherDocumentsCell
          documentStatus={row.original.documentStatus}
          totalDocuments={row.original.totalDocuments}
          approvedDocuments={row.original.approvedDocuments}
          waitingReviewDocuments={row.original.waitingReviewDocuments}
          draftDocuments={row.original.draftDocuments}
        />
      ),
    }),
    columnHelper.accessor('journalCount', {
      header: 'Jurnal',
      enableSorting: true,
      cell: ({ row }) => (
        <SupervisionTeacherMetricCell
          done={row.original.hasJournal}
          count={row.original.journalCount}
          unitLabel="entri"
        />
      ),
    }),
    columnHelper.accessor('attendanceEntryCount', {
      header: 'Presensi',
      enableSorting: true,
      cell: ({ row }) => (
        <SupervisionTeacherMetricCell
          done={row.original.hasAttendance}
          count={row.original.attendanceEntryCount}
          unitLabel="catatan"
        />
      ),
    }),
    columnHelper.accessor('assessmentCount', {
      header: 'Nilai',
      enableSorting: true,
      cell: ({ row }) => (
        <SupervisionTeacherMetricCell
          done={row.original.hasGrades}
          count={row.original.assessmentCount}
          unitLabel="asesmen"
        />
      ),
    }),
    columnHelper.display({
      id: 'completeness',
      header: 'Status',
      enableSorting: false,
      cell: ({ row }) => (
        <SupervisionTeacherStatusCell
          isComplete={row.original.isComplete}
          totalDocuments={row.original.totalDocuments}
          onViewDocuments={() => onViewTeacherDocuments(row.original)}
        />
      ),
    }),
  ])
}
