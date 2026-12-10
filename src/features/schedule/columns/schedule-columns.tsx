import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  ScheduleActionsCell,
  ScheduleClassCell,
  ScheduleDayCell,
  ScheduleSubjectCell,
  ScheduleTimeCell,
} from '@/features/schedule/components/cells/schedule-cells'
import type { TeachingScheduleDto } from '@/shared/types/schedule'

const columnHelper = columnHelperFor<TeachingScheduleDto>()

export interface TeachingScheduleColumnOptions {
  isTeacher: boolean
  canEdit: boolean
  busyRowId: string | null
  schoolDaysPerWeek: number
  holidayDaysSet?: ReadonlySet<number>
  onEdit: (item: TeachingScheduleDto) => void
  onDelete: (item: TeachingScheduleDto) => void
}

export function createTeachingScheduleColumns({
  isTeacher,
  canEdit,
  busyRowId,
  schoolDaysPerWeek,
  holidayDaysSet,
  onEdit,
  onDelete,
}: TeachingScheduleColumnOptions): DataTableColumnDef<TeachingScheduleDto>[] {
  const columns: DataTableColumnDef<TeachingScheduleDto>[] = columnHelper.columns([
    columnHelper.accessor('dayOfWeek', {
      header: 'Hari',
      cell: (info) => {
        const day = info.getValue()
        return (
          <ScheduleDayCell
            dayOfWeek={day}
            isHolidayThisWeek={Boolean(holidayDaysSet?.has(day))}
            isInactiveDay={day > schoolDaysPerWeek}
          />
        )
      },
    }),
    columnHelper.accessor('startTime', {
      header: 'Jam',
      meta: { numeric: true },
      cell: ({ row }) => (
        <ScheduleTimeCell startTime={row.original.startTime} endTime={row.original.endTime} />
      ),
    }),
    columnHelper.accessor('className', {
      header: 'Kelas',
      cell: (info) => <ScheduleClassCell className={info.getValue()} />,
    }),
    columnHelper.accessor('subjectName', {
      header: 'Mata Pelajaran',
      cell: ({ row }) => (
        <ScheduleSubjectCell
          subjectCode={row.original.subjectCode}
          subjectName={row.original.subjectName}
        />
      ),
    }),
  ])

  // Guru hanya melihat jadwal miliknya sendiri, jadi kolom Guru Pengampu cukup tampil untuk Admin & Kepala Sekolah
  if (!isTeacher) {
    columns.push(
      columnHelper.accessor('teacherName', {
        header: 'Guru Pengampu',
        cell: (info) => info.getValue(),
      }),
    )
  }

  if (canEdit) {
    columns.push(
      columnHelper.display({
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => (
          <ScheduleActionsCell
            item={row.original}
            isBusy={busyRowId === row.original.id}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ),
      }),
    )
  }

  return columns
}
