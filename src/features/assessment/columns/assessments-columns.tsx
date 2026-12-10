import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  AssessmentActionsCell,
  AssessmentClassSubjectCell,
  AssessmentDateCell,
  AssessmentFinalScoreBadgeCell,
  AssessmentProgressCell,
  AssessmentScoreValueCell,
  AssessmentStudentNotesCell,
  AssessmentStudentSubjectCell,
  AssessmentTitleCategoryCell,
} from '@/features/assessment/components/cells/assessment-cells'
import type { AssessmentListItemDto } from '@/shared/types/assessment'

const columnHelper = columnHelperFor<AssessmentListItemDto>()

export interface AssessmentColumnOptions {
  isStudent: boolean
  isTeacher: boolean
  isDeleting: boolean
  onOpenScores: (assessmentId: string) => void
  onEdit: (item: AssessmentListItemDto) => void
  onDelete: (item: AssessmentListItemDto) => void
}

export function createAssessmentColumns({
  isStudent,
  isTeacher,
  isDeleting,
  onOpenScores,
  onEdit,
  onDelete,
}: AssessmentColumnOptions): DataTableColumnDef<AssessmentListItemDto>[] {
  if (isStudent) {
    return columnHelper.columns([
      columnHelper.accessor('date', {
        header: 'Tanggal',
        enableSorting: true,
        cell: (info) => <AssessmentDateCell date={info.getValue()} />,
      }),
      columnHelper.accessor('subjectName', {
        header: 'Mata Pelajaran',
        enableSorting: true,
        cell: ({ row }) => (
          <AssessmentStudentSubjectCell
            subjectName={row.original.subjectName}
            subjectCode={row.original.subjectCode}
            teacherName={row.original.teacherName}
          />
        ),
      }),
      columnHelper.accessor('title', {
        header: 'Asesmen & Kategori',
        enableSorting: true,
        cell: ({ row }) => (
          <AssessmentTitleCategoryCell
            title={row.original.title}
            categoryName={row.original.categoryName}
            categoryType={row.original.categoryType}
            categoryWeight={row.original.categoryWeight}
          />
        ),
      }),
      columnHelper.accessor('studentInitialScore', {
        header: 'Awal',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: (info) => <AssessmentScoreValueCell score={info.getValue()} />,
      }),
      columnHelper.accessor('studentRemedialScore', {
        header: 'Remedial',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: (info) => <AssessmentScoreValueCell score={info.getValue()} tone="muted" />,
      }),
      columnHelper.accessor('studentFinalScore', {
        header: 'Nilai Akhir',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <AssessmentFinalScoreBadgeCell
            score={row.original.studentFinalScore}
            isPassed={row.original.studentIsPassed}
          />
        ),
      }),
      columnHelper.accessor('studentNotes', {
        header: 'Catatan',
        enableSorting: false,
        cell: (info) => <AssessmentStudentNotesCell notes={info.getValue()} />,
      }),
    ])
  }

  return columnHelper.columns([
    columnHelper.accessor('date', {
      header: 'Tanggal',
      enableSorting: true,
      cell: (info) => <AssessmentDateCell date={info.getValue()} />,
    }),
    columnHelper.accessor('title', {
      header: 'Asesmen',
      enableSorting: true,
      cell: ({ row }) => (
        <AssessmentTitleCategoryCell
          title={row.original.title}
          categoryName={row.original.categoryName}
          categoryType={row.original.categoryType}
          categoryWeight={row.original.categoryWeight}
          showTypeLabel
        />
      ),
    }),
    columnHelper.accessor('className', {
      header: 'Kelas & Mapel',
      enableSorting: true,
      cell: ({ row }) => (
        <AssessmentClassSubjectCell
          className={row.original.className}
          subjectName={row.original.subjectName}
          subjectCode={row.original.subjectCode}
          teacherName={row.original.teacherName}
          showTeacherName={!isTeacher}
        />
      ),
    }),
    columnHelper.display({
      id: 'progress',
      header: 'Terisi',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: ({ row }) => (
        <AssessmentProgressCell
          scoredCount={row.original.scoredCount}
          totalStudents={row.original.totalStudents}
        />
      ),
    }),
    columnHelper.accessor('averageScore', {
      header: 'Rata-rata',
      enableSorting: false,
      meta: { align: 'right', numeric: true },
      cell: (info) => <AssessmentScoreValueCell score={info.getValue()} tone="emphasis" />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <AssessmentActionsCell
          item={row.original}
          isTeacher={isTeacher}
          isDeleting={isDeleting}
          onOpenScores={onOpenScores}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ])
}
