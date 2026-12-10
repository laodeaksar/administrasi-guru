import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  GradeRecapClassSubjectCell,
  GradeRecapComponentsCell,
  GradeRecapFinalScoreCell,
  GradeRecapStudentCell,
  GradeRecapSubjectCell,
} from '@/features/assessment/components/cells/grade-recap-cells'
import type { GradeRecapRowDto } from '@/shared/types/assessment'

const columnHelper = columnHelperFor<GradeRecapRowDto>()

export interface GradeRecapColumnOptions {
  isStudent: boolean
}

export function createGradeRecapColumns({
  isStudent,
}: GradeRecapColumnOptions): DataTableColumnDef<GradeRecapRowDto>[] {
  const commonRightCols = columnHelper.columns([
    columnHelper.display({
      id: 'components',
      header: 'Rincian Komponen & Bobot',
      enableSorting: false,
      cell: ({ row }) => (
        <GradeRecapComponentsCell categoryScores={row.original.categoryScores} />
      ),
    }),
    columnHelper.accessor('finalScore', {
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

  if (isStudent) {
    return [
      ...columnHelper.columns([
        columnHelper.accessor('subjectName', {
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
      ]),
      ...commonRightCols,
    ]
  }

  return [
    ...columnHelper.columns([
      columnHelper.accessor('studentName', {
        header: 'Siswa',
        enableSorting: true,
        cell: ({ row }) => (
          <GradeRecapStudentCell studentName={row.original.studentName} nisn={row.original.nisn} />
        ),
      }),
      columnHelper.accessor('className', {
        header: 'Kelas & Mapel',
        enableSorting: true,
        cell: ({ row }) => (
          <GradeRecapClassSubjectCell
            className={row.original.className}
            subjectName={row.original.subjectName}
            subjectCode={row.original.subjectCode}
            teacherName={row.original.teacherName}
          />
        ),
      }),
    ]),
    ...commonRightCols,
  ]
}
