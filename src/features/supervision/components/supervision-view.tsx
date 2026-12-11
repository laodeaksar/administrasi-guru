import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  Info,
  RefreshCw,
  RotateCcw,
  Users,
} from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { createSupervisionDocumentsColumns } from '@/features/supervision/columns/supervision-documents-columns'
import { createSupervisionTeachersColumns } from '@/features/supervision/columns/supervision-teachers-columns'
import { useSupervisionOverviewQuery } from '@/features/supervision/queries/supervision-queries'
import { getErrorMessage } from '@/lib/api-error'
import { ATTENDANCE_PERIOD_TABS } from '@/shared/constants/academic'
import { SUPERVISION_TABS } from '@/shared/constants/supervision'
import {
  ACTIVE_TEACHING_DOCUMENT_TYPES,
  TEACHING_DOCUMENT_TYPE_LABELS,
} from '@/shared/constants/teaching-document'
import { getCurrentYearMonth } from '@/shared/schemas/attendance'
import {
  type SupervisionSearchParams,
  supervisionSearchSchema,
} from '@/shared/schemas/supervision'
import { SupervisionReviewModal } from './supervision-review-modal'

export interface SupervisionViewProps {
  searchState: SupervisionSearchParams
  onSearchStateChange: (next: SupervisionSearchParams) => void
  headerActions?: ReactNode
}

function formatMonthId(yearMonth: string): string {
  const [y, m] = yearMonth.split('-')
  if (!y || !m) return yearMonth
  const d = new Date(Number(y), Number(m) - 1, 1)
  if (Number.isNaN(d.getTime())) return yearMonth
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d)
}

// Halaman utama Supervisi Digital (/supervisi) untuk Kepala Sekolah (kelola review) & Admin (baca-saja)
export function SupervisionView({
  searchState,
  onSearchStateChange,
  headerActions,
}: SupervisionViewProps) {
  const overviewQuery = useSupervisionOverviewQuery(searchState)
  const [reviewDocId, setReviewDocId] = useState<string | null>(null)

  const data = overviewQuery.data ?? null
  const activeMonth =
    searchState.period === 'month' ? searchState.month || getCurrentYearMonth() : ''
  const periodLabel =
    searchState.period === 'month' && activeMonth
      ? `Bulan ${formatMonthId(activeMonth)}`
      : 'Semester aktif berjalan'

  const periodTabs = useMemo(
    () =>
      ATTENDANCE_PERIOD_TABS.map((tab) => ({
        value: tab.value,
        label: tab.label,
        icon: tab.value === 'semester' ? CalendarRange : CalendarDays,
      })),
    [],
  )

  const mainTabs = useMemo(
    () => [
      {
        value: SUPERVISION_TABS.COMPLETENESS,
        label: 'Kelengkapan per Guru',
        icon: Users,
        count: data?.summary.totalTeachers,
      },
      {
        value: SUPERVISION_TABS.REVIEW_QUEUE,
        label: 'Review Perangkat Ajar',
        icon: FileCheck2,
        count: data?.summary.waitingReviewDocumentsCount,
      },
    ],
    [data?.summary.totalTeachers, data?.summary.waitingReviewDocumentsCount],
  )

  const teacherColumns = useMemo(
    () =>
      createSupervisionTeachersColumns({
        onViewTeacherDocuments: (teacher) => {
          onSearchStateChange({
            ...searchState,
            tab: SUPERVISION_TABS.REVIEW_QUEUE,
            teacherId: teacher.teacherId,
            documentStatus: teacher.waitingReviewDocuments > 0 ? 'menunggu_review' : 'all',
            page: 1,
          })
        },
      }),
    [onSearchStateChange, searchState],
  )

  const documentColumns = useMemo(
    () =>
      createSupervisionDocumentsColumns({
        canReview: Boolean(data?.canReview),
        onReview: (documentId) => setReviewDocId(documentId),
      }),
    [data?.canReview],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supervisi Digital"
        description={
          data?.activeAcademicYear
            ? `Pemantauan kelengkapan administrasi guru & peninjauan perangkat ajar · ${data.activeAcademicYear.label}`
            : 'Pemantauan kelengkapan administrasi guru & peninjauan perangkat ajar.'
        }
        actions={headerActions}
      />

      {/* Info Mode Baca-Saja untuk Admin */}
      {data?.isReadOnly ? (
        <div className="flex items-start gap-3 rounded-box border border-info/40 bg-info/10 p-4 text-sm text-base-content">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden="true" />
          <div>
            <p className="font-semibold">Mode Baca-Saja (Admin)</p>
            <p className="text-xs text-base-content/80">
              Anda dapat memantau kelengkapan administrasi guru dan mengunduh laporan supervisi.
              Persetujuan atau pengembalian perangkat ajar hanya dapat dilakukan oleh Kepala
              Sekolah.
            </p>
          </div>
        </div>
      ) : null}

      {overviewQuery.isLoading ? (
        <LoadingState variant="card" rows={4} label="Memuat data supervisi digital..." />
      ) : overviewQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat data supervisi"
          description={getErrorMessage(
            overviewQuery.error,
            'Data supervisi digital tidak dapat diambil saat ini.',
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void overviewQuery.refetch()}
            >
              Coba Lagi
            </Button>
          }
        />
      ) : !data?.activeAcademicYear ? (
        <EmptyState
          icon={CalendarRange}
          title="Tahun ajaran aktif belum diatur"
          description="Aktifkan satu tahun ajaran terlebih dahulu di Pengaturan Tahun Ajaran untuk mulai memantau supervisi guru."
          action={
            <Link to="/pengaturan/tahun-ajaran" className="btn btn-primary btn-sm">
              Buka Pengaturan Tahun Ajaran
            </Link>
          }
        />
      ) : (
        <>
          {/* Pemilih Periode Pemantauan */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-box border border-base-300 bg-base-100 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <Tabs
                items={periodTabs}
                value={searchState.period}
                onChange={(value) => {
                  const nextPeriod = value as 'semester' | 'month'
                  onSearchStateChange({
                    ...searchState,
                    period: nextPeriod,
                    month:
                      nextPeriod === 'month' ? searchState.month || getCurrentYearMonth() : '',
                    page: 1,
                  })
                }}
              />

              {searchState.period === 'month' ? (
                <label className="flex items-center gap-2 text-sm text-base-content/80">
                  <span className="font-medium">Bulan:</span>
                  <input
                    type="month"
                    value={activeMonth}
                    onChange={(e) =>
                      onSearchStateChange({
                        ...searchState,
                        month: e.target.value,
                        page: 1,
                      })
                    }
                    aria-label="Pilih bulan pemantauan supervisi"
                    className="input input-bordered input-sm min-h-9 w-44 bg-base-100"
                  />
                </label>
              ) : null}
            </div>

            <p className="text-xs text-base-content/70">
              Periode pantauan: <strong className="text-base-content">{periodLabel}</strong>
            </p>
          </div>

          {/* Kartu Ringkasan Supervisi (tanpa skor kinerja guru) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-box border border-base-300 bg-base-100 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
                <span>Guru Lengkap</span>
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-success">
                {data.summary.completeTeacherCount}
                <span className="text-sm font-normal text-base-content/60">
                  {' '}
                  / {data.summary.totalTeachers}
                </span>
              </p>
              <p className="mt-1 text-xs text-base-content/60">
                perangkat disetujui, jurnal, presensi, &amp; nilai terisi
              </p>
            </div>

            <div className="rounded-box border border-base-300 bg-base-100 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
                <span>Menunggu Review</span>
                <Clock className="h-4 w-4 text-warning" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-warning">
                {data.summary.waitingReviewDocumentsCount}
              </p>
              <p className="mt-1 text-xs text-base-content/60">
                perangkat ajar perlu ditinjau Kepala Sekolah
              </p>
            </div>

            <div className="rounded-box border border-base-300 bg-base-100 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
                <span>Perangkat Disetujui</span>
                <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-base-content">
                {data.summary.approvedDocumentsCount}
              </p>
              <p className="mt-1 text-xs text-base-content/60">
                dari total {data.summary.totalDocumentsCount} dokumen ({data.summary.draftDocumentsCount}{' '}
                draft)
              </p>
            </div>

            <div className="rounded-box border border-base-300 bg-base-100 p-4">
              <div className="flex items-center justify-between text-xs font-medium text-base-content/70">
                <span>Belum Ada Perangkat</span>
                <AlertTriangle className="h-4 w-4 text-error" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-error">
                {data.summary.teachersWithoutDocumentsCount}
              </p>
              <p className="mt-1 text-xs text-base-content/60">
                guru belum menyusun perangkat ajar semester ini
              </p>
            </div>
          </div>

          {/* Tab Utama: Kelengkapan per Guru vs Review Perangkat Ajar */}
          <Tabs
            items={mainTabs}
            value={searchState.tab}
            onChange={(value) => {
              const nextTab = value as typeof SUPERVISION_TABS.COMPLETENESS | typeof SUPERVISION_TABS.REVIEW_QUEUE
              onSearchStateChange({
                ...searchState,
                tab: nextTab,
                sortBy: nextTab === SUPERVISION_TABS.REVIEW_QUEUE ? 'submittedAt' : 'teacherName',
                sortDir: nextTab === SUPERVISION_TABS.REVIEW_QUEUE ? 'desc' : 'asc',
                page: 1,
              })
            }}
          />

          {searchState.tab === SUPERVISION_TABS.COMPLETENESS ? (
            <DataTable
              data={data.teachers.items}
              columns={teacherColumns}
              manualMode
              totalRows={data.teachers.total}
              searchState={{
                search: searchState.search,
                sortBy: searchState.sortBy,
                sortDir: searchState.sortDir,
                page: searchState.page,
                pageSize: searchState.pageSize,
              }}
              onSearchStateChange={(tableNext) =>
                onSearchStateChange(
                  supervisionSearchSchema.parse({
                    ...searchState,
                    ...tableNext,
                  }),
                )
              }
              searchPlaceholder="Cari nama guru, NIP, atau email..."
              emptyTitle="Belum ada data guru yang sesuai"
              emptyDescription="Ubah kata kunci pencarian atau filter status kelengkapan untuk melihat daftar guru."
              toolbarExtra={
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={searchState.completenessStatus}
                    onChange={(e) =>
                      onSearchStateChange({
                        ...searchState,
                        completenessStatus: e.target.value as 'all' | 'complete' | 'incomplete',
                        page: 1,
                      })
                    }
                    aria-label="Filter status kelengkapan"
                    className="select select-bordered select-sm min-h-9 bg-base-100"
                  >
                    <option value="all">Semua Kelengkapan</option>
                    <option value="complete">Lengkap</option>
                    <option value="incomplete">Belum Lengkap</option>
                  </select>

                  {searchState.completenessStatus !== 'all' || searchState.teacherId !== 'all' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={RotateCcw}
                      onClick={() =>
                        onSearchStateChange({
                          ...searchState,
                          completenessStatus: 'all',
                          teacherId: 'all',
                          page: 1,
                        })
                      }
                      className="min-h-9! text-base-content/70"
                    >
                      Reset
                    </Button>
                  ) : null}
                </div>
              }
            />
          ) : (
            <DataTable
              data={data.documents.items}
              columns={documentColumns}
              manualMode
              totalRows={data.documents.total}
              searchState={{
                search: searchState.search,
                sortBy: searchState.sortBy,
                sortDir: searchState.sortDir,
                page: searchState.page,
                pageSize: searchState.pageSize,
              }}
              onSearchStateChange={(tableNext) =>
                onSearchStateChange(
                  supervisionSearchSchema.parse({
                    ...searchState,
                    ...tableNext,
                  }),
                )
              }
              searchPlaceholder="Cari judul perangkat, guru, kelas, atau mapel..."
              emptyTitle="Tidak ada perangkat ajar yang sesuai filter"
              emptyDescription={
                searchState.documentStatus === 'menunggu_review'
                  ? 'Semua perangkat ajar yang diajukan sudah ditinjau, atau belum ada pengajuan baru dari guru.'
                  : 'Ubah filter status, jenis perangkat, atau guru untuk melihat dokumen lainnya.'
              }
              toolbarExtra={
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={searchState.documentStatus}
                    onChange={(e) =>
                      onSearchStateChange({
                        ...searchState,
                        documentStatus: e.target.value as SupervisionSearchParams['documentStatus'],
                        page: 1,
                      })
                    }
                    aria-label="Filter status perangkat ajar"
                    className="select select-bordered select-sm min-h-9 bg-base-100"
                  >
                    <option value="menunggu_review">Menunggu Review</option>
                    <option value="all">Semua Status</option>
                    <option value="disetujui">Disetujui</option>
                    <option value="draft">Draft</option>
                  </select>

                  <select
                    value={searchState.documentType}
                    onChange={(e) =>
                      onSearchStateChange({
                        ...searchState,
                        documentType: e.target.value as SupervisionSearchParams['documentType'],
                        page: 1,
                      })
                    }
                    aria-label="Filter jenis perangkat ajar"
                    className="select select-bordered select-sm min-h-9 bg-base-100"
                  >
                    <option value="all">Semua Jenis</option>
                    {ACTIVE_TEACHING_DOCUMENT_TYPES.map((typeKey) => (
                      <option key={typeKey} value={typeKey}>
                        {TEACHING_DOCUMENT_TYPE_LABELS[typeKey]}
                      </option>
                    ))}
                  </select>

                  <select
                    value={searchState.teacherId}
                    onChange={(e) =>
                      onSearchStateChange({
                        ...searchState,
                        teacherId: e.target.value,
                        page: 1,
                      })
                    }
                    aria-label="Filter guru"
                    className="select select-bordered select-sm min-h-9 max-w-[200px] bg-base-100"
                  >
                    <option value="all">Semua Guru</option>
                    {data.teacherOptions.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </option>
                    ))}
                  </select>

                  {searchState.documentStatus !== 'menunggu_review' ||
                  searchState.documentType !== 'all' ||
                  searchState.teacherId !== 'all' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={RotateCcw}
                      onClick={() =>
                        onSearchStateChange({
                          ...searchState,
                          documentStatus: 'menunggu_review',
                          documentType: 'all',
                          teacherId: 'all',
                          page: 1,
                        })
                      }
                      className="min-h-9! text-base-content/70"
                    >
                      Reset
                    </Button>
                  ) : null}
                </div>
              }
            />
          )}
        </>
      )}

      {/* Modal Review Perangkat Ajar — khusus Kepala Sekolah */}
      {data?.canReview ? (
        <SupervisionReviewModal
          documentId={reviewDocId}
          open={Boolean(reviewDocId)}
          canReview={data.canReview}
          onClose={() => setReviewDocId(null)}
        />
      ) : null}
    </div>
  )
}
