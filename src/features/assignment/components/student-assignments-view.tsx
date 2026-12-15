import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  ArrowRight,
  Award,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Eye,
  FilePenLine,
  Lock,
  Play,
  RotateCcw,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { SearchInput } from '@/components/ui/search-input'
import { Select } from '@/components/ui/select'
import { StatCard } from '@/components/ui/stat-card'
import { SubjectCodeBadge } from '@/components/ui/subject-code-badge'
import { formatIndonesianDateTime } from '@/features/assignment/columns/assignments-columns'
import { useStudentAssignmentsListQuery } from '@/features/assignment/queries/student-assignment-queries'
import {
  STUDENT_ATTEMPT_STATUS,
  STUDENT_ATTEMPT_STATUS_LABELS,
  STUDENT_ATTEMPT_STATUS_VALUES,
  type StudentAttemptStatus,
} from '@/shared/constants/assignment'
import type { StudentAssignmentSearchParams } from '@/shared/schemas/assignment'
import type { StudentAssignmentListItemDto } from '@/shared/types/assignment'

export function getAttemptStatusBadgeVariant(status: StudentAttemptStatus): BadgeVariant {
  switch (status) {
    case STUDENT_ATTEMPT_STATUS.IN_PROGRESS:
      return 'warning'
    case STUDENT_ATTEMPT_STATUS.SUBMITTED:
      return 'info'
    case STUDENT_ATTEMPT_STATUS.GRADED:
      return 'success'
    default:
      return 'neutral'
  }
}

export interface StudentAssignmentsViewProps {
  searchState: StudentAssignmentSearchParams
  onSearchStateChange: (next: StudentAssignmentSearchParams) => void
}

// Halaman daftar Tugas Saya (/tugas-saya) — khusus Siswa, diutamakan tampilan HP
export function StudentAssignmentsView({
  searchState,
  onSearchStateChange,
}: StudentAssignmentsViewProps) {
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const listQuery = useStudentAssignmentsListQuery(searchState)

  const [searchInput, setSearchInput] = useState(searchState.search)
  const [syncedSearch, setSyncedSearch] = useState(searchState.search)

  if (syncedSearch !== searchState.search) {
    setSyncedSearch(searchState.search)
    setSearchInput(searchState.search)
  }

  // Sinkronisasi pencarian ke URL dengan debounce singkat
  useEffect(() => {
    if (searchInput === searchState.search) return
    const timer = setTimeout(() => {
      onSearchStateChange({
        ...searchState,
        search: searchInput.trim(),
        page: 1,
      })
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput, searchState, onSearchStateChange])

  const data = listQuery.data
  const activeAcademicYear = data?.activeAcademicYear ?? null
  const studentProfile = data?.studentProfile ?? null
  const summary = data?.summary ?? {
    total: 0,
    notStarted: 0,
    inProgress: 0,
    submitted: 0,
    graded: 0,
  }
  const items = data?.items ?? []
  const totalPages = data?.totalPages ?? 1
  const currentPage = data?.page ?? searchState.page

  const statusFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Status' },
      ...STUDENT_ATTEMPT_STATUS_VALUES.map((status) => ({
        value: status,
        label: STUDENT_ATTEMPT_STATUS_LABELS[status],
      })),
    ],
    [],
  )

  const subjectFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Mata Pelajaran' },
      ...(data?.subjects ?? []).map((subj) => ({
        value: subj.id,
        label: `${subj.name} (${subj.code})`,
      })),
    ],
    [data?.subjects],
  )

  const sortOptions = useMemo(
    () => [
      { value: 'dueAt:asc', label: 'Tenggat Terdekat' },
      { value: 'dueAt:desc', label: 'Tenggat Terlama' },
      { value: 'publishedAt:desc', label: 'Terbaru Diterbitkan' },
      { value: 'title:asc', label: 'Judul (A–Z)' },
    ],
    [],
  )

  const hasActiveFilters =
    searchState.status !== 'all' ||
    searchState.subjectId !== 'all' ||
    searchState.search.trim().length > 0

  const handleResetFilters = () => {
    setSearchInput('')
    onSearchStateChange({
      ...searchState,
      search: '',
      status: 'all',
      subjectId: 'all',
      page: 1,
    })
  }

  const handleOpenAssignment = (item: StudentAssignmentListItemDto) => {
    void navigate({
      to: '/tugas-saya/$tugasId',
      params: { tugasId: item.id },
      search: { redirect: currentHref },
    })
  }

  const sortSelectValue = `${searchState.sortBy}:${searchState.sortDir}`

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tugas Saya"
        description={
          activeAcademicYear && studentProfile?.className
            ? `Daftar tugas online untuk kelas ${studentProfile.className} (${activeAcademicYear.name} • Semester ${activeAcademicYear.semester}).`
            : 'Daftar tugas online yang diterbitkan oleh guru untuk kelas Anda.'
        }
      />

      {listQuery.isLoading ? (
        <LoadingState variant="list" rows={4} />
      ) : listQuery.isError ? (
        <Card>
          <EmptyState
            icon={AlertCircle}
            title="Gagal memuat daftar tugas"
            description="Terjadi kendala saat mengambil daftar tugas Anda. Coba muat ulang halaman."
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => void listQuery.refetch()}>
                Coba Lagi
              </Button>
            }
          />
        </Card>
      ) : !activeAcademicYear ? (
        <Card>
          <EmptyState
            icon={AlertCircle}
            title="Belum ada tahun ajaran aktif"
            description="Daftar tugas akan tampil setelah tahun ajaran aktif ditetapkan oleh sekolah."
          />
        </Card>
      ) : !studentProfile || !studentProfile.className ? (
        <Card>
          <EmptyState
            icon={ClipboardList}
            title="Belum terdaftar di kelas aktif"
            description="Akun siswa Anda belum terhubung ke kelas pada tahun ajaran aktif. Hubungi Admin sekolah atau Wali Kelas."
          />
        </Card>
      ) : (
        <>
          {/* Ringkasan status tugas (nyaman di HP: 2x2 grid) */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Belum Mulai"
              value={summary.notStarted}
              icon={ClipboardList}
              tone="default"
            />
            <StatCard
              label="Sedang Dikerjakan"
              value={summary.inProgress}
              icon={FilePenLine}
              tone="warning"
            />
            <StatCard
              label="Dikumpulkan"
              value={summary.submitted}
              icon={CheckCircle2}
              tone="info"
            />
            <StatCard
              label="Sudah Dinilai"
              value={summary.graded}
              icon={CheckCircle2}
              tone="success"
            />
          </div>

          {/* Bilah cari & filter tersinkron dengan URL */}
          <Card padding="sm" className="space-y-3">
            <SearchInput
              value={searchInput}
              onChange={setSearchInput}
              placeholder="Cari judul tugas, mata pelajaran, atau nama guru..."
            />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select
                label="Status"
                size="sm"
                options={statusFilterOptions}
                value={searchState.status}
                onChange={(value) =>
                  onSearchStateChange({
                    ...searchState,
                    status: value as StudentAssignmentSearchParams['status'],
                    page: 1,
                  })
                }
              />

              <Select
                label="Mata Pelajaran"
                size="sm"
                options={subjectFilterOptions}
                value={searchState.subjectId}
                onChange={(value) =>
                  onSearchStateChange({
                    ...searchState,
                    subjectId: value,
                    page: 1,
                  })
                }
              />

              <Select
                label="Urutkan"
                size="sm"
                options={sortOptions}
                value={sortSelectValue}
                onChange={(value) => {
                  const [sortBy, sortDir] = value.split(':') as [
                    StudentAssignmentSearchParams['sortBy'],
                    'asc' | 'desc',
                  ]
                  onSearchStateChange({
                    ...searchState,
                    sortBy,
                    sortDir,
                    page: 1,
                  })
                }}
              />
            </div>

            {hasActiveFilters ? (
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={RotateCcw}
                  onClick={handleResetFilters}
                >
                  Reset Filter
                </Button>
              </div>
            ) : null}
          </Card>

          {/* Daftar kartu tugas ramah HP */}
          {items.length === 0 ? (
            <Card>
              <EmptyState
                icon={ClipboardList}
                title={
                  hasActiveFilters
                    ? 'Tidak ada tugas yang sesuai filter'
                    : 'Belum ada tugas yang diterbitkan'
                }
                description={
                  hasActiveFilters
                    ? 'Coba ubah kata kunci pencarian atau reset filter yang sedang aktif.'
                    : 'Tugas dari guru akan muncul di sini setelah diterbitkan untuk kelas Anda.'
                }
                action={
                  hasActiveFilters ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      icon={RotateCcw}
                      onClick={handleResetFilters}
                    >
                      Reset Filter
                    </Button>
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {items.map((item) => {
                const isSubmittedOrGraded =
                  item.attemptStatus === STUDENT_ATTEMPT_STATUS.SUBMITTED ||
                  item.attemptStatus === STUDENT_ATTEMPT_STATUS.GRADED
                const isInProgress = item.attemptStatus === STUDENT_ATTEMPT_STATUS.IN_PROGRESS
                const isNotOpenYet = item.availability === 'belum_dibuka'
                const isOverdue = item.availability === 'lewat_tenggat' && !isSubmittedOrGraded
                const progressPct =
                  item.questionCount > 0
                    ? Math.round((item.answeredCount / item.questionCount) * 100)
                    : 0

                const actionLabel =
                  item.resultPublished && isSubmittedOrGraded
                    ? 'Lihat Hasil & Kunci'
                    : isSubmittedOrGraded
                      ? 'Lihat Jawaban Saya'
                      : isNotOpenYet
                        ? 'Lihat Jadwal'
                        : isOverdue
                          ? item.resultPublished
                            ? 'Lihat Kunci Jawaban'
                            : 'Tenggat Berakhir'
                          : isInProgress
                            ? 'Lanjutkan Mengerjakan'
                            : 'Kerjakan Tugas'

                const actionIcon =
                  item.resultPublished && isSubmittedOrGraded
                    ? Award
                    : isSubmittedOrGraded
                      ? Eye
                      : isNotOpenYet
                        ? Clock
                        : isOverdue
                          ? item.resultPublished
                            ? Eye
                            : Lock
                          : isInProgress
                            ? ArrowRight
                            : Play

                return (
                  <Card
                    key={item.id}
                    className="flex flex-col justify-between gap-4 border border-base-300"
                  >
                    <div className="space-y-3">
                      {/* Baris mapel & status */}
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <SubjectCodeBadge code={item.subjectCode} />
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-base-content">
                              {item.subjectName}
                            </p>
                            <p className="truncate text-[11px] text-base-content/65">
                              {item.teacherName}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge
                            variant={getAttemptStatusBadgeVariant(item.attemptStatus)}
                            size="sm"
                          >
                            {STUDENT_ATTEMPT_STATUS_LABELS[item.attemptStatus]}
                          </Badge>
                          {isNotOpenYet ? (
                            <Badge variant="secondary" size="xs">
                              Belum Dibuka
                            </Badge>
                          ) : null}
                          {isOverdue ? (
                            <Badge variant="error" size="xs">
                              Lewat Tenggat
                            </Badge>
                          ) : null}
                        </div>
                      </div>

                      {/* Judul & petunjuk singkat */}
                      <div className="space-y-1">
                        <h3 className="text-base font-bold leading-snug text-base-content">
                          {item.title}
                        </h3>
                        {item.instructions ? (
                          <p className="line-clamp-2 text-xs leading-relaxed text-base-content/70">
                            {item.instructions}
                          </p>
                        ) : null}
                      </div>

                      {/* Info soal & tenggat */}
                      <div className="space-y-1.5 rounded-box border border-base-300/80 bg-base-200/35 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-base-content/70">Jumlah Soal</span>
                          <span className="font-semibold text-base-content tabular-nums">
                            {item.questionCount} soal (PG {item.multipleChoiceCount}, Uraian{' '}
                            {item.essayCount})
                          </span>
                        </div>
                        {item.openAt && isNotOpenYet ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1 text-base-content/70">
                              <Clock className="h-3.5 w-3.5 text-info" />
                              Dibuka
                            </span>
                            <span className="font-medium text-base-content tabular-nums">
                              {formatIndonesianDateTime(item.openAt)}
                            </span>
                          </div>
                        ) : null}
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 text-base-content/70">
                            <CalendarClock
                              className={`h-3.5 w-3.5 ${isOverdue ? 'text-error' : 'text-primary'}`}
                            />
                            Tenggat
                          </span>
                          <span
                            className={`font-semibold tabular-nums ${
                              isOverdue ? 'text-error' : 'text-base-content'
                            }`}
                          >
                            {formatIndonesianDateTime(item.dueAt)}
                          </span>
                        </div>
                        {item.submittedAt ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-base-content/70">Dikumpulkan</span>
                            <span className="font-medium text-success tabular-nums">
                              {formatIndonesianDateTime(item.submittedAt)}
                            </span>
                          </div>
                        ) : null}
                        {item.resultPublished && item.totalScore !== null ? (
                          <div className="flex items-center justify-between gap-2 border-t border-base-300/80 pt-1.5">
                            <span className="inline-flex items-center gap-1 font-semibold text-base-content">
                              <Award className="h-3.5 w-3.5 text-primary" />
                              Nilai Tugas
                            </span>
                            <span className="text-sm font-bold text-primary tabular-nums">
                              {item.totalScore}
                            </span>
                          </div>
                        ) : null}
                      </div>

                      {/* Progres jawaban saat sedang dikerjakan atau sudah dikumpulkan */}
                      {isInProgress || isSubmittedOrGraded ? (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] text-base-content/70 tabular-nums">
                            <span>Progres Jawaban</span>
                            <span className="font-semibold text-base-content">
                              {item.answeredCount} / {item.questionCount} soal ({progressPct}%)
                            </span>
                          </div>
                          <progress
                            className={`progress h-2 w-full ${
                              isSubmittedOrGraded ? 'progress-success' : 'progress-primary'
                            }`}
                            value={item.answeredCount}
                            max={Math.max(1, item.questionCount)}
                          />
                        </div>
                      ) : null}
                    </div>

                    <Button
                      type="button"
                      variant={item.canWork ? 'primary' : 'outline'}
                      icon={actionIcon}
                      className="w-full"
                      onClick={() => handleOpenAssignment(item)}
                    >
                      {actionLabel}
                    </Button>
                  </Card>
                )
              })}
            </div>
          )}

          {/* Paginasi halaman di URL */}
          {totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-box border border-base-300 bg-base-100 px-3 py-2 text-xs">
              <span className="text-base-content/70 tabular-nums">
                Halaman {currentPage} dari {totalPages} ({data?.total ?? 0} tugas)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  icon={ChevronLeft}
                  disabled={currentPage <= 1}
                  onClick={() =>
                    onSearchStateChange({
                      ...searchState,
                      page: Math.max(1, currentPage - 1),
                    })
                  }
                >
                  Sebelumnya
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  trailingIcon={ChevronRight}
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    onSearchStateChange({
                      ...searchState,
                      page: Math.min(totalPages, currentPage + 1),
                    })
                  }
                >
                  Berikutnya
                </Button>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
