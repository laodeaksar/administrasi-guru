import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  JournalActionsCell,
  JournalAttendanceSummaryCell,
  JournalClassSubjectCell,
  JournalDateCell,
  JournalTopicCell,
} from '@/features/journal/components/cells/journal-cells'
import type { TeachingJournalListItemDto } from '@/shared/types/journal'

const columnHelper = columnHelperFor<TeachingJournalListItemDto>()

export interface JournalColumnOptions {
  canFilterTeacher: boolean
  isTeacher: boolean
  isDeleting: boolean
  onViewDetail: (id: string) => void
  onEdit: (item: TeachingJournalListItemDto) => void
  onDelete: (item: TeachingJournalListItemDto) => void
}

export function createJournalColumns({
  canFilterTeacher,
  isTeacher,
  isDeleting,
  onViewDetail,
  onEdit,
  onDelete,
}: JournalColumnOptions): DataTableColumnDef<TeachingJournalListItemDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('date', {
      header: 'Tanggal',
      enableSorting: true,
      cell: ({ row }) => (
        <JournalDateCell date={row.original.date} meetingNumber={row.original.meetingNumber} />
      ),
    }),
    columnHelper.accessor('className', {
      header: 'Kelas & Mapel',
      enableSorting: true,
      cell: ({ row }) => (
        <JournalClassSubjectCell
          className={row.original.className}
          subjectName={row.original.subjectName}
          subjectCode={row.original.subjectCode}
          teacherName={row.original.teacherName}
          showTeacherName={canFilterTeacher}
        />
      ),
    }),
    columnHelper.accessor('topic', {
      header: 'Materi',
      enableSorting: false,
      cell: ({ row }) => (
        <JournalTopicCell
          topic={row.original.topic}
          incidentNotes={row.original.incidentNotes}
        />
      ),
    }),
    columnHelper.display({
      id: 'attendanceSummary',
      header: 'Presensi (H/S/I/A)',
      enableSorting: false,
      cell: ({ row }) => (
        <JournalAttendanceSummaryCell summary={row.original.attendanceSummary} />
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      meta: { align: 'right' },
      cell: ({ row }) => (
        <JournalActionsCell
          item={row.original}
          isTeacher={isTeacher}
          isDeleting={isDeleting}
          onViewDetail={onViewDetail}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ),
    }),
  ])
}
