import { useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  CalendarDays,
  CalendarRange,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LinkButton } from '@/components/ui/link-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createAdminCalendarColumns } from '@/features/calendar/columns/admin-calendar-columns'
import {
  useAdminCalendarQuery,
  useDeleteCalendarEventMutation,
} from '@/features/calendar/queries/calendar-queries'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { formatDate } from '@/lib/format'
import {
  CALENDAR_EVENT_FILTER_OPTIONS,
  CALENDAR_EVENT_LABELS,
  DEFAULT_SCHOOL_DAYS_PER_WEEK,
  getSchoolDaysRangeLabel,
} from '@/shared/constants/calendar'
import type { AdminCalendarSearchParams } from '@/shared/schemas/calendar'
import type { AcademicCalendarEventDto } from '@/shared/types/calendar'
import type { TableSearchParams } from '@/shared/types/common'
import { CalendarEventModal } from './calendar-event-modal'
import { EffectiveDaysSummaryCards } from './effective-days-summary-cards'

export interface AdminCalendarViewProps {
  searchState: AdminCalendarSearchParams
  onSearchStateChange: (next: AdminCalendarSearchParams) => void
}

// Halaman pengelolaan Kalender Akademik (/pengaturan/kalender-akademik) khusus Admin:
// Admin mengisi manual hari libur nasional, libur sekolah, dan kegiatan non-belajar.
export function AdminCalendarView({
  searchState,
  onSearchStateChange,
}: AdminCalendarViewProps) {
  const { goBack } = useBackNavigation({ fallbackTo: '/pengaturan' })
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const toast = useToast()
  const confirm = useConfirm()

  const query = useAdminCalendarQuery(searchState)
  const deleteMutation = useDeleteCalendarEventMutation()

  const [modal, setModal] = useState<{
    open: boolean
    row: AcademicCalendarEventDto | null
  }>({ open: false, row: null })
  const [busyRowId, setBusyRowId] = useState<string | null>(null)

  const data = query.data
  const academicYears = data?.academicYears ?? []
  const selectedAcademicYear = data?.selectedAcademicYear ?? null
  const summary = data?.effectiveDaysSummary ?? null
  const schoolDaysPerWeek =
    data?.schoolDaysPerWeek ?? summary?.schoolDaysPerWeek ?? DEFAULT_SCHOOL_DAYS_PER_WEEK

  const hasExtraFilters = searchState.type !== 'all'

  const handleOpenCreate = useCallback(() => {
    setModal({ open: true, row: null })
  }, [])

  const handleOpenEdit = useCallback((item: AcademicCalendarEventDto) => {
    setModal({ open: true, row: item })
  }, [])

  const handleDelete = useCallback(
    async (item: AcademicCalendarEventDto) => {
      const dateText =
        item.startDate === item.endDate
          ? formatDate(item.startDate, 'medium')
          : `${formatDate(item.startDate, 'medium')} – ${formatDate(item.endDate, 'medium')}`

      const accepted = await confirm({
        variant: 'danger',
        title: `Hapus ${CALENDAR_EVENT_LABELS[item.type]}?`,
        description: `Agenda "${item.description}" (${dateText}) akan dihapus dan perhitungan hari efektif akan diperbarui otomatis.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
      })
      if (!accepted) return

      setBusyRowId(item.id)
      try {
        const result = await deleteMutation.mutateAsync(item.id)
        toast.success(result.message, 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus agenda kalender.'), 'Gagal')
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

  const resetFilters = () => {
    onSearchStateChange({
      ...searchState,
      type: 'all',
      search: '',
      page: 1,
    })
  }

  const columns = useMemo(
    () =>
      createAdminCalendarColumns({
        busyRowId,
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [busyRowId, handleDelete, handleOpenEdit],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kelola Kalender Akademik"
        description={`Isi hari libur nasional, libur sekolah, dan kegiatan non-belajar secara manual. Hari efektif semester dihitung otomatis dengan pola ${schoolDaysPerWeek} hari sekolah (${getSchoolDaysRangeLabel(schoolDaysPerWeek)}).`}
        onBack={() => void goBack()}
        actions={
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
            <LinkButton
              to="/kalender-akademik"
              variant="outline"
              size="sm"
              icon={CalendarDays}
            >
              Lihat Tampilan Kalender
            </LinkButton>
            {selectedAcademicYear ? (
              <HeaderButton variant="primary" icon={Plus} onClick={handleOpenCreate}>
                Tambah Agenda
              </HeaderButton>
            ) : null}
          </>
        }
      />

      {query.isLoading && !data ? (
        <LoadingState variant="card" rows={3} label="Memuat data kalender akademik..." />
      ) : query.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat kalender akademik"
          description={getErrorMessage(
            query.error,
            'Data kalender akademik belum dapat diambil dari server.',
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void query.refetch()}
            >
              Coba Muat Ulang
            </Button>
          }
        />
      ) : !selectedAcademicYear ? (
        <EmptyState
          icon={CalendarRange}
          title="Belum ada tahun ajaran"
          description="Buat dan aktifkan tahun ajaran terlebih dahulu sebelum mengisi kalender akademik."
          action={
            <LinkButton
              to="/pengaturan/tahun-ajaran"
              variant="primary"
              size="sm"
              icon={CalendarRange}
            >
              Kelola Tahun Ajaran
            </LinkButton>
          }
        />
      ) : (
        <>
          <EffectiveDaysSummaryCards summary={summary} isAdmin />

          <DataTable
            data={data?.items ?? []}
            columns={columns}
            manualMode
            totalRows={data?.total ?? 0}
            isLoading={query.isLoading || query.isFetching}
            searchState={{
              search: searchState.search,
              sortBy: searchState.sortBy,
              sortDir: searchState.sortDir,
              page: searchState.page,
              pageSize: searchState.pageSize,
            }}
            onSearchStateChange={handleTableSearchChange}
            searchPlaceholder="Cari keterangan atau tanggal (YYYY-MM-DD)..."
            emptyTitle={
              hasExtraFilters || searchState.search.trim()
                ? 'Tidak ada agenda yang cocok'
                : 'Belum ada agenda kalender akademik'
            }
            emptyDescription={
              hasExtraFilters || searchState.search.trim()
                ? 'Coba ubah filter jenis agenda atau kata kunci pencarian.'
                : 'Tambahkan hari libur nasional, libur sekolah, atau kegiatan non-belajar secara manual untuk tahun ajaran ini.'
            }
            emptyAction={
              hasExtraFilters || searchState.search.trim() ? (
                <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
                  Reset Filter
                </Button>
              ) : (
                <HeaderButton variant="primary" icon={Plus} onClick={handleOpenCreate}>
                  Tambah Agenda Pertama
                </HeaderButton>
              )
            }
            toolbarExtra={
              <div className="flex flex-wrap items-center gap-2">
                {academicYears.length > 0 ? (
                  <select
                    aria-label="Pilih tahun ajaran kalender"
                    value={selectedAcademicYear.id}
                    onChange={(event) =>
                      onSearchStateChange({
                        ...searchState,
                        academicYearId: event.target.value,
                        page: 1,
                      })
                    }
                    className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                  >
                    {academicYears.map((year) => (
                      <option key={year.id} value={year.id}>
                        {year.isActive ? `${year.label} (Aktif)` : year.label}
                      </option>
                    ))}
                  </select>
                ) : null}

                <select
                  aria-label="Filter jenis agenda kalender"
                  value={searchState.type}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      type: event.target.value as AdminCalendarSearchParams['type'],
                      page: 1,
                    })
                  }
                  className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                >
                  {CALENDAR_EVENT_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {hasExtraFilters ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={RotateCcw}
                    onClick={resetFilters}
                    className="text-base-content/75"
                  >
                    Reset
                  </Button>
                ) : null}
              </div>
            }
          />

          <CalendarEventModal
            open={modal.open}
            initialData={modal.row}
            academicYears={academicYears}
            defaultAcademicYearId={selectedAcademicYear.id}
            onClose={() => setModal({ open: false, row: null })}
          />
        </>
      )}
    </div>
  )
}
