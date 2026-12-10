import { useRouterState } from '@tanstack/react-router'
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  Plus,
  Settings,
  Users,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LinkButton } from '@/components/ui/link-button'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import { createTeachingScheduleColumns } from '@/features/schedule/columns/schedule-columns'
import {
  useDeleteTeachingScheduleMutation,
  useScheduleOptionsQuery,
  useTeachingSchedulesQuery,
} from '@/features/schedule/queries/schedule-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { formatDate } from '@/lib/format'
import { DAY_OF_WEEK_LABELS, getScheduleDayTabs } from '@/shared/constants/academic'
import {
  CALENDAR_EVENT_LABELS,
  DEFAULT_SCHOOL_DAYS_PER_WEEK,
  getSchoolDaysRangeLabel,
} from '@/shared/constants/calendar'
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
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const canEdit = role === USER_ROLES.ADMIN
  const isTeacher = role === USER_ROLES.TEACHER

  const { data, isLoading } = useTeachingSchedulesQuery(searchState)
  const { data: options } = useScheduleOptionsQuery()
  const deleteMutation = useDeleteTeachingScheduleMutation()

  const [modal, setModal] = useState<{
    open: boolean
    row: TeachingScheduleDto | null
  }>({ open: false, row: null })
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const activeAcademicYear = data?.activeAcademicYear ?? options?.activeAcademicYear ?? null
  const schoolDaysPerWeek =
    data?.schoolDaysPerWeek ?? options?.schoolDaysPerWeek ?? DEFAULT_SCHOOL_DAYS_PER_WEEK
  const outOfRangeDayScheduleCount = data?.outOfRangeDayScheduleCount ?? 0
  const outOfRangeDays = useMemo(() => data?.outOfRangeDays ?? [], [data?.outOfRangeDays])
  const outOfRangeDaysSet = useMemo(() => new Set(outOfRangeDays), [outOfRangeDays])
  const assignments = options?.assignments ?? []
  const classes = options?.classes ?? []
  const teachers = options?.teachers ?? []
  const todayDate = data?.todayDate ?? ''
  const todayHolidays = useMemo(() => data?.todayHolidays ?? [], [data?.todayHolidays])
  const weekHolidays = useMemo(() => data?.weekHolidays ?? [], [data?.weekHolidays])

  const holidayDaysSet = useMemo(
    () => new Set(weekHolidays.map((entry) => entry.dayOfWeek)),
    [weekHolidays],
  )

  const dayTabs = useMemo(
    () =>
      getScheduleDayTabs(schoolDaysPerWeek, outOfRangeDaysSet).map((tab) => {
        const dayNum = Number(tab.value)
        if (dayNum > schoolDaysPerWeek) {
          return {
            value: tab.value,
            label: `${tab.label} (Nonaktif)`,
          }
        }
        if (dayNum > 0 && holidayDaysSet.has(dayNum)) {
          return {
            value: tab.value,
            label: `${tab.label} (Libur)`,
          }
        }
        return tab
      }),
    [holidayDaysSet, outOfRangeDaysSet, schoolDaysPerWeek],
  )

  const activeDayTabValue = useMemo(() => {
    const requested = String(searchState.day)
    return dayTabs.some((tab) => tab.value === requested) ? requested : '0'
  }, [dayTabs, searchState.day])

  const handleOpenCreate = () => {
    setModal({ open: true, row: null })
  }

  const handleOpenEdit = useCallback((item: TeachingScheduleDto) => {
    setModal({ open: true, row: item })
  }, [])

  const handleDelete = useCallback(
    async (item: TeachingScheduleDto) => {
      const dayLabel = DAY_OF_WEEK_LABELS[item.dayOfWeek] ?? `Hari ${item.dayOfWeek}`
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
      }
      setBusyRowId(null)
    },
    [confirm, deleteMutation, toast],
  )

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
    })
  }

  const columns = useMemo(
    () =>
      createTeachingScheduleColumns({
        isTeacher,
        canEdit,
        busyRowId,
        schoolDaysPerWeek,
        holidayDaysSet,
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [
      busyRowId,
      canEdit,
      handleDelete,
      handleOpenEdit,
      holidayDaysSet,
      isTeacher,
      schoolDaysPerWeek,
    ],
  )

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
            <>
              <LinkButton
                to="/pengaturan/sekolah"
                search={{ redirect: currentHref }}
                variant="outline"
                size="sm"
                icon={Settings}
                title={`Ubah pola hari masuk sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)})`}
              >
                Pola: {schoolDaysPerWeek} Hari
              </LinkButton>
              <HeaderButton
                variant="primary"
                icon={Plus}
                onClick={handleOpenCreate}
                disabled={noActiveAcademicYear || noAssignmentsForAdmin}
              >
                Tambah Jadwal
              </HeaderButton>
            </>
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
              <LinkButton
                to="/pengaturan/tahun-ajaran"
                variant="primary"
                size="sm"
                icon={CalendarRange}
              >
                Aktifkan Tahun Ajaran
              </LinkButton>
            ) : undefined
          }
        />
      ) : noAssignmentsForAdmin ? (
        <EmptyState
          icon={Users}
          title="Belum ada penugasan mengajar"
          description="Buat penugasan guru ke kelas dan mata pelajaran terlebih dahulu sebelum menyusun jadwal mengajar."
          action={
            <LinkButton
              to="/data-dasar/penugasan-mengajar"
              variant="primary"
              size="sm"
              icon={Users}
            >
              Buka Penugasan Mengajar
            </LinkButton>
          }
        />
      ) : (
        <div className="space-y-4">
          {todayHolidays.length > 0 || weekHolidays.length > 0 ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-field border border-warning/45 bg-warning/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <CalendarOff className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-base-content">
                    {todayHolidays.length > 0
                      ? `Hari Ini Libur (${formatDate(todayDate, 'full')})`
                      : 'Terdapat Hari Libur pada Minggu Ini'}
                  </p>
                  <p className="text-xs text-base-content/80">
                    {todayHolidays.length > 0
                      ? todayHolidays
                          .map((h) => `${CALENDAR_EVENT_LABELS[h.type]}: ${h.description}`)
                          .join(' · ')
                      : weekHolidays
                          .map(
                            (entry) =>
                              `${DAY_OF_WEEK_LABELS[entry.dayOfWeek]} (${formatDate(entry.date, 'medium')}): ${entry.holidays.map((h) => h.description).join(', ')}`,
                          )
                          .join(' · ')}
                  </p>
                </div>
              </div>
              <LinkButton
                to="/kalender-akademik"
                variant="outline"
                size="xs"
                icon={CalendarDays}
                className="shrink-0"
              >
                Lihat Kalender
              </LinkButton>
            </div>
          ) : null}

          {outOfRangeDayScheduleCount > 0 ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-field border border-warning/45 bg-warning/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-semibold text-base-content">
                    Terdapat {outOfRangeDayScheduleCount} jadwal pada hari di luar pola masuk
                    sekolah ({getSchoolDaysRangeLabel(schoolDaysPerWeek)})
                  </p>
                  <p className="text-xs text-base-content/80">
                    Jadwal lama pada hari{' '}
                    {outOfRangeDays.map((d) => DAY_OF_WEEK_LABELS[d] ?? `Hari ${d}`).join(', ')}{' '}
                    tetap ditampilkan agar tidak hilang.{' '}
                    {canEdit
                      ? `Pindahkan ke ${getSchoolDaysRangeLabel(schoolDaysPerWeek)} atau hapus jika sudah tidak berlaku.`
                      : 'Hubungi Admin sekolah bila jadwal tersebut perlu disesuaikan.'}
                  </p>
                </div>
              </div>
              {canEdit ? (
                <LinkButton
                  to="/pengaturan/sekolah"
                  search={{ redirect: currentHref }}
                  variant="outline"
                  size="xs"
                  icon={Settings}
                  className="shrink-0"
                >
                  Atur Hari Masuk
                </LinkButton>
              ) : null}
            </div>
          ) : null}

          {/* Tab filter hari agar Guru & Admin dapat melihat jadwal per hari dengan cepat (tersimpan di URL) */}
          <div className="overflow-x-auto pb-1">
            <Tabs
              items={dayTabs}
              value={activeDayTabValue}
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
          open={modal.open}
          initialData={modal.row}
          defaultDayOfWeek={
            searchState.day >= 1 && searchState.day <= schoolDaysPerWeek ? searchState.day : 1
          }
          schoolDaysPerWeek={schoolDaysPerWeek}
          activeAcademicYear={activeAcademicYear}
          assignments={assignments}
          onClose={() => setModal({ open: false, row: null })}
        />
      ) : null}
    </div>
  )
}
