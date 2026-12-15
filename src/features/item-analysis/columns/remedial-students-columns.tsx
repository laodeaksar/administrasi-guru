import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  RemedialActionsCell,
  RemedialFinalScoreCell,
  RemedialScoreCell,
  RemedialStatusCell,
  RemedialStudentIdentityCell,
} from '@/features/item-analysis/components/cells/remedial-student-cells'
import type { RemedialStudentRowDto } from '@/shared/types/item-analysis'

const columnHelper = columnHelperFor<RemedialStudentRowDto>()

export interface RemedialStudentsColumnOptions {
  assessmentId: string
  onlineAssignmentId?: string
  canManage: boolean
}

// Definisi kolom tabel Daftar Siswa Remedial
export function createRemedialStudentsColumns({
  assessmentId,
  onlineAssignmentId,
  canManage,
}: RemedialStudentsColumnOptions): DataTableColumnDef<RemedialStudentRowDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('studentName', {
      id: 'studentName',
      header: 'Siswa',
      cell: ({ row }) => (
        <RemedialStudentIdentityCell
          studentName={row.original.studentName}
          nisn={row.original.nisn}
        />
      ),
    }),
    columnHelper.accessor('initialScore', {
      id: 'initialScore',
      header: 'Nilai Awal',
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <RemedialScoreCell score={getValue()} emphasis />,
    }),
    columnHelper.accessor('remedialScore', {
      id: 'remedialScore',
      header: 'Nilai Remedial',
      meta: { align: 'center', numeric: true },
      cell: ({ getValue }) => <RemedialScoreCell score={getValue()} />,
    }),
    columnHelper.accessor('finalScore', {
      id: 'finalScore',
      header: 'Nilai Akhir',
      meta: { align: 'center', numeric: true },
      cell: ({ row }) => (
        <RemedialFinalScoreCell
          finalScore={row.original.finalScore}
          status={row.original.status}
        />
      ),
    }),
    columnHelper.accessor('status', {
      id: 'status',
      header: 'Status',
      meta: { align: 'center' },
      cell: ({ row }) => (
        <RemedialStatusCell
          status={row.original.status}
          gapToPassing={row.original.gapToPassing}
        />
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Tindak Lanjut',
      meta: { align: 'right' },
      cell: () => (
        <RemedialActionsCell
          assessmentId={assessmentId}
          onlineAssignmentId={onlineAssignmentId}
          canManage={canManage}
        />
      ),
    }),
  ])
}
