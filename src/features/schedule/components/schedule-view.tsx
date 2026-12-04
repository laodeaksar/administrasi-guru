import { Link } from '@tanstack/react-router'
import { CalendarClock, CalendarRange, Clock, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import {
  useDeleteTeachingScheduleMutation,
  useScheduleOptionsQuery,
  useTeachingSchedulesQuery,
} from '@/features/schedule/queries/schedule-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { DAY_OF_WEEK_LABELS, SCHEDULE_DAY_TABS } from '@/shared/constants/academic'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { TeachingScheduleSearchParams } from '@/shared/schemas/schedule'
import type { TableSearchParams } from '@/shared/types/common'
import type { TeachingScheduleDto } from '@/shared/types/schedule'
import { ScheduleModal } from './schedule-modal'

export interface ScheduleViewProps {
  role: UserRole
  searchState: TeachingScheduleSearchParams
  onSearchStateChange: (next: TeachingScheduleSearchParams) => void
}

// Halaman Jadwal Mengajar (/jadwal-mengajar):
// - Admin: melihat semua jadwal dan boleh tambah, ubah, hapus (sesuai keputusan Project Owner)
// - Guru: melihat jadwal mengajarnya sendiri per hari (hanya baca)
// - Kepala Sekolah: melihat semua jadwal (hanya baca)
export function ScheduleView({ role, searchState, onSearchStateChange }: ScheduleViewProps) {
  const toast = useToast()
  const confirm = useConfirm()
  const canEdit = role === USER_ROLES.ADMIN
  const isTeacher = role === USER_ROLES.TEACHER

  const { data, isLoading } = useTeachingSchedulesQuery(searchState)
  const { data: options } = useScheduleOptionsQuery()
  const deleteMutation = useDeleteTeachingScheduleMutation()

  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<TeachingScheduleDto | null>(null)
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const activeAcademicYear = data?.activeAcademicYear ?? options?.activeAcademicYear ?? null
  const assignments = options?.assignments ?? []
  const classes = options?.classes ?? []
  const teachers = options?.teachers ?? []

  const handleOpenCreate = () => {
    setEditingItem(null)
    setModalOpen(true)
  }

  const handleOpenEdit = (item: TeachingScheduleDto) => {
    setEditingItem(item)
    setModalOpen(true)
  }

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo<DataTableColumnDef<TeachingScheduleDto>[]>(() => {
    const baseColumns: DataTableColumnDef<TeachingScheduleDto>[] = [
      {
        accessorKey: 'dayOfWeek',
        header: 'Hari',
        cell: ({ row }) => (
          <Badge variant="primary" size="xs">
            {DAY_OF_WEEK_LABELS[row.original.dayOfWeek] ?? `Hari ${row.original.dayOfWeek}`}
          </Badge>
        ),
      },
      {
        accessorKey: 'startTime',
        header: 'Jam',
        meta: { numeric: true },
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-base-content whitespace-nowrap">
            <Clock className="h-3.5 w-3.5 shrink-0 text-base-content/55" aria-hidden="true" />
            <span>
              {row.original.startTime} – {row.original.endTime}
            </span>
          </span>
        ),
      },
      {
        accessorKey: 'className',
        header: 'Kelas',
        cell: ({ row }) => (
          <span className="font-semibold text-base-content">{row.original.className}</span>
        ),
      },
      {
        accessorKey: 'subjectName',
        header: 'Mata Pelajaran',
        cell: ({ row }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="neutral" size="xs">
              {row.original.subjectCode}
            </Badge>
            <span className="font-medium text-base-content">{row.original.subjectName}</span>
          </div>
        ),
      },
    ]

    // Guru hanya melihat jadwal miliknya sendiri, jadi kolom Guru Pengampu cukup tampil untuk Admin & Kepala Sekolah
    if (!isTeacher) {
      baseColumns.push({
        accessorKey: 'teacherName',
        header: 'Guru Pengampu',
        cell: (info) => <span className="text-base-content">{String(info.getValue())}</span>,
      })
    }

    if (canEdit) {
      baseColumns.push({
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => {
          const item = row.original
          const isRowBusy = busyRowId === item.id
          const dayLabel = DAY_OF_WEEK_LABELS[item.dayOfWeek] ?? `Hari ${item.dayOfWeek}`

          const handleDelete = async () => {
            const accepted = await confirm({
              variant: 'danger',
              title: `Hapus jadwal ${item.subjectName} (${item.className})?`,
              description: `Slot hari ${dayLabel} pukul ${item.startTime}–${item.endTime} akan dihapus dari jadwal mengajar.`,
              confirmLabel: 'Ya, Hapus',
              cancelLabel: 'Batal',
            })
            if (!accepted) return

            setBusyRowId(item.id)
            try {
              const result = await deleteMutation.mutateAsync(item.id)
              toast.success(result.message, 'Terhapus')
            } catch (err) {
              toast.error(getErrorMessage(err, 'Gagal menghapus jadwal mengajar.'), 'Gagal')
            } finally {
              setBusyRowId(null)
            }
          }

          return (
            <div className="inline-flex items-center justify-end gap-1">
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => handleOpenEdit(item)}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-base-content whitespace-nowrap"
                aria-label={`Ubah jadwal ${item.subjectName}`}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ubah</span>
              </button>
              <button
                type="button"
                disabled={isRowBusy}
                onClick={() => void handleDelete()}
                className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10 whitespace-nowrap"
                aria-label={`Hapus jadwal ${item.subjectName}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hapus</span>
              </button>
            </div>
          )
        },
      })
    }

    return baseColumns
  }, [busyRowId, canEdit, confirm, deleteMutation, isTeacher, toast])

  const noActiveAcademicYear = !isLoading && activeAcademicYear === null
  const noAssignmentsForAdmin =
    canEdit && !noActiveAcademicYear && options !== undefined && assignments.length === 0

  return (
    <div className="space-y-6">
      <PageHeader
        title={isTeacher ? 'Jadwal Mengajar Saya' : 'Jadwal Mengajar'}
        description={
          activeAcademicYear
            ? isTeacher
              ? `Jadwal mengajar mingguan Anda pada tahun ajaran aktif ${activeAcademicYear.label}.`
              : `Daftar jadwal mengajar mingguan pada tahun ajaran aktif ${activeAcademicYear.label}.`
            : 'Jadwal mengajar mingguan berdasarkan penugasan guru pada tahun ajaran aktif.'
        }
        actions={
          canEdit ? (
            <HeaderButton
              variant="primary"
              icon={Plus}
              onClick={handleOpenCreate}
              disabled={noActiveAcademicYear || noAssignmentsForAdmin}
            >
              Tambah Jadwal
            </HeaderButton>
          ) : activeAcademicYear ? (
            <Badge variant="success" size="sm">
              {activeAcademicYear.label}
            </Badge>
          ) : undefined
        }
      />

      {noActiveAcademicYear ? (
        <EmptyState
          icon={CalendarRange}
          title="Belum ada tahun ajaran aktif"
          description={
            canEdit
              ? 'Aktifkan satu tahun ajaran terlebih dahulu di menu Pengaturan sebelum menyusun jadwal mengajar.'
              : 'Admin sekolah belum mengaktifkan tahun ajaran, sehingga jadwal mengajar belum dapat ditampilkan.'
          }
          action={
            canEdit ? (
              <Link to="/pengaturan/tahun-ajaran" className="btn btn-primary btn-sm min-h-10 gap-2">
                <CalendarRange className="h-4 w-4" aria-hidden="true" />
                <span>Aktifkan Tahun Ajaran</span>
              </Link>
            ) : undefined
          }
        />
      ) : noAssignmentsForAdmin ? (
        <EmptyState
          icon={Users}
          title="Belum ada penugasan mengajar"
          description="Buat penugasan guru ke kelas dan mata pelajaran terlebih dahulu sebelum menyusun jadwal mengajar."
          action={
            <Link
              to="/data-dasar/penugasan-mengajar"
              className="btn btn-primary btn-sm min-h-10 gap-2"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              <span>Buka Penugasan Mengajar</span>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {/* Tab filter hari agar Guru & Admin dapat melihat jadwal per hari dengan cepat (tersimpan di URL) */}
          <div className="overflow-x-auto pb-1">
            <Tabs
              items={SCHEDULE_DAY_TABS}
              value={String(searchState.day)}
              onChange={(nextDay) => {
                onSearchStateChange({
                  ...searchState,
                  day: Number(nextDay),
                  page: 1,
                })
              }}
              ariaLabel="Pilih hari jadwal mengajar"
            />
          </div>

          <DataTable
            data={data?.items ?? []}
            columns={columns}
            searchState={searchState}
            onSearchStateChange={handleTableSearchChange}
            isLoading={isLoading}
            manualMode
            totalRows={data?.total ?? 0}
            searchPlaceholder={
              isTeacher
                ? 'Cari kelas atau mata pelajaran...'
                : 'Cari kelas, mata pelajaran, atau guru...'
            }
            emptyTitle={
              searchState.day > 0
                ? `Belum ada jadwal pada hari ${DAY_OF_WEEK_LABELS[searchState.day] ?? ''}`
                : 'Belum ada jadwal mengajar'
            }
            emptyDescription={
              canEdit
                ? 'Tambahkan jadwal mengajar untuk hari dan jam yang diinginkan melalui tombol Tambah Jadwal.'
                : isTeacher
                  ? 'Anda belum memiliki jadwal mengajar pada hari atau filter yang dipilih.'
                  : 'Belum ada jadwal mengajar yang sesuai dengan filter.'
            }
            emptyAction={
              canEdit ? (
                <HeaderButton variant="primary" icon={CalendarClock} onClick={handleOpenCreate}>
                  Tambah Jadwal
                </HeaderButton>
              ) : undefined
            }
            toolbarExtra={
              <div className="flex flex-wrap items-center gap-2">
                {classes.length > 0 ? (
                  <select
                    aria-label="Filter kelas jadwal"
                    value={searchState.classId}
                    onChange={(event) => {
                      onSearchStateChange({
                        ...searchState,
                        classId: event.target.value,
                        page: 1,
                      })
                    }}
                    className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                  >
                    <option value="all">Semua Kelas</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        Kelas {cls.name}
                      </option>
                    ))}
                  </select>
                ) : null}

                {!isTeacher && teachers.length > 0 ? (
                  <select
                    aria-label="Filter guru jadwal"
                    value={searchState.teacherId}
                    onChange={(event) => {
                      onSearchStateChange({
                        ...searchState,
                        teacherId: event.target.value,
                        page: 1,
                      })
                    }}
                    className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                  >
                    <option value="all">Semua Guru</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            }
          />
        </div>
      )}

      {canEdit ? (
        <ScheduleModal
          open={modalOpen}
          initialData={editingItem}
          defaultDayOfWeek={searchState.day > 0 ? searchState.day : 1}
          activeAcademicYear={activeAcademicYear}
          assignments={assignments}
          onClose={() => {
            setModalOpen(false)
            setEditingItem(null)
          }}
        />
      ) : null}
    </div>
  )
}
