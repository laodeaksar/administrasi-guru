import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  Award,
  Calendar,
  ClipboardList,
  Eye,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import {
  useDeleteAssessmentMutation,
  useGradesOverviewQuery,
} from '@/features/assessment/queries/assessment-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  ASSESSMENT_TYPE_LABELS,
  GRADE_VIEW_TABS,
} from '@/shared/constants/academic'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { GradePageSearchParams } from '@/shared/schemas/assessment'
import type { AssessmentListItemDto, GradeRecapRowDto } from '@/shared/types/assessment'
import {
  formatAssessmentDate,
  formatRemedialRuleLabel,
  formatScoreValue,
} from '../utils/assessment-format'
import { AssessmentFormModal } from './assessment-form-modal'

export interface GradesViewProps {
  role: UserRole
  searchState: GradePageSearchParams
  onSearchStateChange: (next: GradePageSearchParams) => void
  exportActions?: ReactNode
}

// Halaman utama Penilaian (/nilai): daftar asesmen, input nilai, dan rekap nilai berbobot
export function GradesView({
  role,
  searchState,
  onSearchStateChange,
  exportActions,
}: GradesViewProps) {
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const confirm = useConfirm()
  const toast = useToast()

  const isAdmin = role === USER_ROLES.ADMIN
  const isTeacher = role === USER_ROLES.TEACHER
  const isStudent = role === USER_ROLES.STUDENT

  const [modalOpen, setModalOpen] = useState(false)
  const [editingAssessment, setEditingAssessment] = useState<AssessmentListItemDto | null>(null)

  const overviewQuery = useGradesOverviewQuery(searchState)
  const deleteMutation = useDeleteAssessmentMutation()

  const data = overviewQuery.data
  const activeAcademicYear = data?.activeAcademicYear ?? null
  const gradingRule = data?.gradingRule
  const classes = data?.classes ?? []
  const rawAssignments = data?.assignments
  const rawCategories = data?.categories

  const filteredAssignments = useMemo(() => {
    if (!rawAssignments) return []
    if (isStudent || searchState.classId === 'all') return rawAssignments
    return rawAssignments.filter((item) => item.classId === searchState.classId)
  }, [rawAssignments, isStudent, searchState.classId])

  const filteredCategories = useMemo(() => {
    if (!rawCategories) return []
    if (searchState.subjectAssignmentId === 'all') return rawCategories
    return rawCategories.filter(
      (cat) => cat.subjectAssignmentId === searchState.subjectAssignmentId,
    )
  }, [rawCategories, searchState.subjectAssignmentId])

  const hasExtraFilters =
    (!isStudent && searchState.classId !== 'all') ||
    searchState.subjectAssignmentId !== 'all' ||
    (searchState.tab === 'assessments' && searchState.categoryId !== 'all')

  const openScoresPage = useCallback(
    (assessmentId: string) => {
      void navigate({
        to: '/nilai/$assessmentId',
        params: { assessmentId },
        search: { redirect: currentHref },
      })
    },
    [currentHref, navigate],
  )

  const handleDeleteAssessment = useCallback(
    async (item: AssessmentListItemDto) => {
      const ok = await confirm({
        title: 'Hapus Asesmen?',
        description: `Asesmen "${item.title}" (${item.className} · ${item.subjectName}) beserta seluruh nilai siswa di dalamnya akan dihapus permanen.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
        variant: 'danger',
      })
      if (!ok) return

      try {
        const result = await deleteMutation.mutateAsync(item.id)
        toast.success(result.message, 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus asesmen.'), 'Gagal')
      }
    },
    [confirm, deleteMutation, toast],
  )

  const tabs = useMemo(
    () =>
      GRADE_VIEW_TABS.map((item) => ({
        value: item.value,
        label: item.label,
        icon: item.value === 'assessments' ? ClipboardList : Award,
      })),
    [],
  )

  // Kolom tabel Daftar Asesmen (berbeda untuk Siswa vs Guru/Admin/Kepsek)
  const assessmentColumns = useMemo<DataTableColumnDef<AssessmentListItemDto>[]>(() => {
    if (isStudent) {
      return [
        {
          id: 'date',
          accessorKey: 'date',
          header: 'Tanggal',
          enableSorting: true,
          cell: ({ row }) => (
            <span className="whitespace-nowrap tabular-nums">
              {formatAssessmentDate(row.original.date)}
            </span>
          ),
        },
        {
          id: 'subjectName',
          accessorKey: 'subjectName',
          header: 'Mata Pelajaran',
          enableSorting: true,
          cell: ({ row }) => (
            <div className="min-w-[150px]">
              <p className="font-medium text-base-content">{row.original.subjectName}</p>
              <p className="text-xs text-base-content/60">{row.original.teacherName}</p>
            </div>
          ),
        },
        {
          id: 'title',
          accessorKey: 'title',
          header: 'Asesmen & Kategori',
          enableSorting: true,
          cell: ({ row }) => (
            <div className="min-w-[160px]">
              <p className="font-medium text-base-content">{row.original.title}</p>
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                <Badge
                  variant={row.original.categoryType === 'sumatif' ? 'info' : 'neutral'}
                  size="xs"
                >
                  {row.original.categoryName} ({row.original.categoryWeight}%)
                </Badge>
              </div>
            </div>
          ),
        },
        {
          id: 'studentInitialScore',
          header: 'Awal',
          enableSorting: false,
          meta: { align: 'right', numeric: true },
          cell: ({ row }) => <span>{formatScoreValue(row.original.studentInitialScore)}</span>,
        },
        {
          id: 'studentRemedialScore',
          header: 'Remedial',
          enableSorting: false,
          meta: { align: 'right', numeric: true },
          cell: ({ row }) => (
            <span className="text-base-content/75">
              {formatScoreValue(row.original.studentRemedialScore)}
            </span>
          ),
        },
        {
          id: 'studentFinalScore',
          header: 'Nilai Akhir',
          enableSorting: false,
          meta: { align: 'right', numeric: true },
          cell: ({ row }) => {
            const score = row.original.studentFinalScore
            const passed = row.original.studentIsPassed
            if (score === null) {
              return <Badge variant="neutral" size="sm">Belum dinilai</Badge>
            }
            return (
              <Badge variant={passed === false ? 'error' : 'success'} size="sm">
                {formatScoreValue(score)}
              </Badge>
            )
          },
        },
        {
          id: 'studentNotes',
          header: 'Catatan',
          enableSorting: false,
          cell: ({ row }) => (
            <span className="text-xs text-base-content/75">
              {row.original.studentNotes || <span className="text-base-content/40">—</span>}
            </span>
          ),
        },
      ]
    }

    return [
      {
        id: 'date',
        accessorKey: 'date',
        header: 'Tanggal',
        enableSorting: true,
        cell: ({ row }) => (
          <span className="whitespace-nowrap tabular-nums">
            {formatAssessmentDate(row.original.date)}
          </span>
        ),
      },
      {
        id: 'title',
        accessorKey: 'title',
        header: 'Asesmen',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <p className="font-medium text-base-content">{row.original.title}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <Badge
                variant={row.original.categoryType === 'sumatif' ? 'info' : 'neutral'}
                size="xs"
              >
                {row.original.categoryName} · {ASSESSMENT_TYPE_LABELS[row.original.categoryType]} (
                {row.original.categoryWeight}%)
              </Badge>
            </div>
          </div>
        ),
      },
      {
        id: 'className',
        accessorKey: 'className',
        header: 'Kelas & Mapel',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary" size="xs">
                {row.original.className}
              </Badge>
              <span className="font-medium text-base-content">{row.original.subjectName}</span>
            </div>
            {!isTeacher ? (
              <p className="mt-0.5 text-xs text-base-content/60">{row.original.teacherName}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'progress',
        header: 'Terisi',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => {
          const { scoredCount, totalStudents } = row.original
          const complete = totalStudents > 0 && scoredCount >= totalStudents
          return (
            <Badge variant={complete ? 'success' : 'warning'} size="xs">
              {scoredCount}/{totalStudents} siswa
            </Badge>
          )
        },
      },
      {
        id: 'averageScore',
        header: 'Rata-rata',
        enableSorting: false,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => (
          <span className="font-medium text-base-content">
            {formatScoreValue(row.original.averageScore)}
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Aksi',
        enableSorting: false,
        meta: { align: 'right' },
        cell: ({ row }) => {
          const item = row.original
          return (
            <div className="flex items-center justify-end gap-1">
              <button
                type="button"
                onClick={() => openScoresPage(item.id)}
                className={`btn btn-xs min-h-8 gap-1 ${
                  isTeacher
                    ? 'btn-primary'
                    : 'btn-ghost text-base-content/80 hover:text-primary'
                }`}
              >
                {isTeacher ? (
                  <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{isTeacher ? 'Input Nilai' : 'Lihat Nilai'}</span>
              </button>

              {isTeacher ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAssessment(item)
                      setModalOpen(true)
                    }}
                    className="btn btn-ghost btn-xs min-h-8 gap-1 text-base-content/80 hover:text-primary"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ubah</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteAssessment(item)}
                    disabled={deleteMutation.isPending}
                    className="btn btn-ghost btn-xs min-h-8 gap-1 text-error hover:bg-error/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hapus</span>
                  </button>
                </>
              ) : null}
            </div>
          )
        },
      },
    ]
  }, [isStudent, isTeacher, deleteMutation.isPending, openScoresPage, handleDeleteAssessment])

  // Kolom tabel Rekap Nilai Akhir Berbobot
  const recapColumns = useMemo<DataTableColumnDef<GradeRecapRowDto>[]>(() => {
    const commonRightCols: DataTableColumnDef<GradeRecapRowDto>[] = [
      {
        id: 'components',
        header: 'Rincian Komponen & Bobot',
        enableSorting: false,
        cell: ({ row }) => {
          const cats = row.original.categoryScores
          if (cats.length === 0) {
            return <span className="text-xs text-base-content/50">Kategori belum diatur</span>
          }
          return (
            <div className="flex flex-wrap gap-1.5">
              {cats.map((cat) => (
                <Badge
                  key={cat.categoryId}
                  variant={cat.averageScore !== null ? 'neutral' : 'warning'}
                  size="xs"
                  className="tabular-nums"
                >
                  {cat.categoryName} ({cat.weight}%): {formatScoreValue(cat.averageScore)}
                </Badge>
              ))}
            </div>
          )
        },
      },
      {
        id: 'finalScore',
        accessorKey: 'finalScore',
        header: 'Nilai Akhir',
        enableSorting: true,
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => {
          const { finalScore, isPassed } = row.original
          if (finalScore === null) {
            return <Badge variant="neutral" size="sm">Belum ada nilai</Badge>
          }
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Badge variant={isPassed === false ? 'error' : 'success'} size="sm">
                {formatScoreValue(finalScore)}
              </Badge>
              {isPassed !== null ? (
                <span
                  className={`text-xs font-medium ${isPassed ? 'text-success' : 'text-error'}`}
                >
                  {isPassed ? 'Tuntas' : 'Belum Tuntas'}
                </span>
              ) : null}
            </div>
          )
        },
      },
    ]

    if (isStudent) {
      return [
        {
          id: 'subjectName',
          accessorKey: 'subjectName',
          header: 'Mata Pelajaran',
          enableSorting: true,
          cell: ({ row }) => (
            <div className="min-w-[160px]">
              <p className="font-medium text-base-content">{row.original.subjectName}</p>
              <p className="text-xs text-base-content/60">
                {row.original.subjectCode} · {row.original.teacherName}
              </p>
            </div>
          ),
        },
        ...commonRightCols,
      ]
    }

    return [
      {
        id: 'studentName',
        accessorKey: 'studentName',
        header: 'Siswa',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <p className="font-medium text-base-content">{row.original.studentName}</p>
            <p className="text-xs text-base-content/60 tabular-nums">NISN {row.original.nisn}</p>
          </div>
        ),
      },
      {
        id: 'className',
        accessorKey: 'className',
        header: 'Kelas & Mapel',
        enableSorting: true,
        cell: ({ row }) => (
          <div className="min-w-[160px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary" size="xs">
                {row.original.className}
              </Badge>
              <span className="font-medium text-base-content">{row.original.subjectName}</span>
            </div>
            <p className="mt-0.5 text-xs text-base-content/60">{row.original.teacherName}</p>
          </div>
        ),
      },
      ...commonRightCols,
    ]
  }, [isStudent])

  const resetFilters = () => {
    onSearchStateChange({
      ...searchState,
      classId: 'all',
      subjectAssignmentId: 'all',
      categoryId: 'all',
      page: 1,
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Penilaian Siswa"
        description={
          isStudent
            ? 'Lihat hasil asesmen dan rekap nilai akhir berbobot milik Anda pada tahun ajaran aktif.'
            : isTeacher
              ? 'Kelola asesmen, input nilai awal dan remedial, serta pantau rekap nilai akhir berbobot.'
              : 'Pantau seluruh daftar asesmen dan rekap nilai akhir berbobot lintas kelas (hanya membaca).'
        }
        actions={
          activeAcademicYear || (isAdmin && gradingRule?.configured) ? (
            <>
              {activeAcademicYear ? (
                <Badge variant="primary" size="md" icon={Calendar}>
                  {activeAcademicYear.name} · Semester{' '}
                  {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
                </Badge>
              ) : null}

              {activeAcademicYear && gradingRule?.configured ? exportActions : null}

              {isTeacher && activeAcademicYear ? (
                <HeaderButton
                  variant="outline"
                  icon={Layers}
                  onClick={() =>
                    void navigate({
                      to: '/pengaturan/kategori-penilaian',
                      search: {
                        assignmentId:
                          searchState.subjectAssignmentId !== 'all'
                            ? searchState.subjectAssignmentId
                            : '',
                        redirect: currentHref,
                      },
                    })
                  }
                >
                  Kategori &amp; Bobot
                </HeaderButton>
              ) : null}

              {isTeacher && activeAcademicYear && gradingRule?.configured ? (
                <HeaderButton
                  icon={Plus}
                  onClick={() => {
                    setEditingAssessment(null)
                    setModalOpen(true)
                  }}
                >
                  Buat Asesmen
                </HeaderButton>
              ) : isAdmin && gradingRule?.configured ? (
                <HeaderButton
                  variant="outline"
                  icon={Settings}
                  onClick={() =>
                    void navigate({
                      to: '/pengaturan/penilaian',
                      search: { redirect: currentHref },
                    })
                  }
                >
                  Aturan Penilaian
                </HeaderButton>
              ) : null}
            </>
          ) : undefined
        }
      />

      {overviewQuery.isLoading && !data ? (
        <LoadingState variant="table" rows={6} columns={6} label="Memuat data penilaian..." />
      ) : overviewQuery.isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat data penilaian"
          description={getErrorMessage(overviewQuery.error, 'Data penilaian belum dapat diambil.')}
          action={
            <button
              type="button"
              onClick={() => void overviewQuery.refetch()}
              className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Muat Ulang</span>
            </button>
          }
        />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran aktif belum diatur"
          description={
            isAdmin
              ? 'Aktifkan satu tahun ajaran terlebih dahulu agar fitur penilaian dapat digunakan.'
              : 'Admin sekolah belum mengaktifkan tahun ajaran. Hubungi Admin sekolah.'
          }
          action={
            isAdmin ? (
              <button
                type="button"
                onClick={() => void navigate({ to: '/pengaturan/tahun-ajaran' })}
                className="btn btn-primary btn-sm min-h-10"
              >
                Atur Tahun Ajaran
              </button>
            ) : undefined
          }
        />
      ) : !data.gradingRule.configured ? (
        <EmptyState
          icon={Settings}
          title="Pengaturan penilaian belum diisi"
          description={
            isAdmin
              ? 'Tetapkan rentang nilai (terendah–tertinggi), batas ketuntasan, dan aturan nilai remedial terlebih dahulu sebelum nilai dapat diinput dan dihitung.'
              : 'Fitur penilaian belum dapat digunakan karena Admin sekolah belum mengisi rentang nilai, batas ketuntasan, dan aturan remedial di Pengaturan Penilaian.'
          }
          action={
            isAdmin ? (
              <button
                type="button"
                onClick={() =>
                  void navigate({
                    to: '/pengaturan/penilaian',
                    search: { redirect: currentHref },
                  })
                }
                className="btn btn-primary btn-sm min-h-10 gap-1.5"
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                <span>Buka Pengaturan Penilaian</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Kartu profil pribadi khusus Siswa */}
          {isStudent && data.studentProfile ? (
            <div className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-field bg-primary/10 text-primary">
                  <GraduationCap className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-semibold text-base-content">{data.studentProfile.name}</p>
                  <p className="text-xs text-base-content/65 tabular-nums">
                    NISN {data.studentProfile.nisn}
                    {data.studentProfile.className ? ` · Kelas ${data.studentProfile.className}` : ''}
                  </p>
                </div>
              </div>
              <Badge variant="info" size="sm">
                Data Pribadi Anda
              </Badge>
            </div>
          ) : null}

          {/* Baris Tab (Daftar Asesmen / Rekap Nilai Akhir) + ringkasan aturan sekolah */}
          <div className="flex flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-4 lg:flex-row lg:items-center lg:justify-between">
            <Tabs
              items={tabs}
              value={searchState.tab}
              onChange={(nextTab) =>
                onSearchStateChange({
                  ...searchState,
                  tab: nextTab,
                  sortBy: nextTab === 'assessments' ? 'date' : isStudent ? 'subjectName' : 'studentName',
                  sortDir: nextTab === 'assessments' ? 'desc' : 'asc',
                  page: 1,
                })
              }
              ariaLabel="Pilih tampilan penilaian"
            />

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <Badge variant="neutral" size="sm" className="tabular-nums">
                Rentang: {data.gradingRule.minScore}–{data.gradingRule.maxScore}
              </Badge>
              <Badge variant="info" size="sm" className="tabular-nums">
                Ketuntasan: {data.gradingRule.passingGrade}
              </Badge>
              <Badge variant="neutral" size="sm">
                {formatRemedialRuleLabel(data.gradingRule)}
              </Badge>
            </div>
          </div>

          {/* Tabel aktif sesuai tab */}
          {searchState.tab === 'assessments' ? (
            <DataTable
              data={data.assessments.items}
              columns={assessmentColumns}
              manualMode
              totalRows={data.assessments.total}
              isLoading={overviewQuery.isFetching && !overviewQuery.isLoading}
              searchState={{
                search: searchState.search,
                sortBy: searchState.sortBy,
                sortDir: searchState.sortDir,
                page: searchState.page,
                pageSize: searchState.pageSize,
              }}
              onSearchStateChange={(nextTableState) =>
                onSearchStateChange({
                  ...searchState,
                  ...nextTableState,
                })
              }
              searchPlaceholder="Cari judul asesmen, kategori, kelas, atau mapel..."
              emptyTitle={hasExtraFilters ? 'Tidak ada asesmen yang cocok' : 'Belum ada asesmen'}
              emptyDescription={
                hasExtraFilters
                  ? 'Ubah filter kelas, mata pelajaran, atau kategori untuk melihat asesmen lainnya.'
                  : isTeacher
                    ? 'Atur kategori penilaian (total bobot 100%) lalu buat asesmen pertama Anda untuk mulai menginput nilai siswa.'
                    : 'Belum ada asesmen yang dicatat pada tahun ajaran aktif.'
              }
              emptyAction={
                hasExtraFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                ) : isTeacher ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAssessment(null)
                      setModalOpen(true)
                    }}
                    className="btn btn-primary btn-sm min-h-10 gap-1.5"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Buat Asesmen Pertama</span>
                  </button>
                ) : undefined
              }
              toolbarExtra={
                <>
                  {!isStudent && classes.length > 0 ? (
                    <select
                      value={searchState.classId}
                      onChange={(event) =>
                        onSearchStateChange({
                          ...searchState,
                          classId: event.target.value,
                          subjectAssignmentId: 'all',
                          categoryId: 'all',
                          page: 1,
                        })
                      }
                      aria-label="Filter kelas"
                      className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                    >
                      <option value="all">Semua Kelas</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {filteredAssignments.length > 0 ? (
                    <select
                      value={searchState.subjectAssignmentId}
                      onChange={(event) =>
                        onSearchStateChange({
                          ...searchState,
                          subjectAssignmentId: event.target.value,
                          categoryId: 'all',
                          page: 1,
                        })
                      }
                      aria-label="Filter mata pelajaran"
                      className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                    >
                      <option value="all">Semua Mata Pelajaran</option>
                      {filteredAssignments.map((item) => (
                        <option key={item.id} value={item.id}>
                          {isStudent ? item.subjectName : item.label}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {filteredCategories.length > 0 ? (
                    <select
                      value={searchState.categoryId}
                      onChange={(event) =>
                        onSearchStateChange({
                          ...searchState,
                          categoryId: event.target.value,
                          page: 1,
                        })
                      }
                      aria-label="Filter kategori penilaian"
                      className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                    >
                      <option value="all">Semua Kategori</option>
                      {filteredCategories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name} ({cat.weight}%)
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {hasExtraFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="btn btn-ghost btn-sm min-h-10 gap-1 text-base-content/75"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  ) : null}
                </>
              }
            />
          ) : (
            <DataTable
              data={data.recap.items}
              columns={recapColumns}
              manualMode
              totalRows={data.recap.total}
              isLoading={overviewQuery.isFetching && !overviewQuery.isLoading}
              searchState={{
                search: searchState.search,
                sortBy: searchState.sortBy,
                sortDir: searchState.sortDir,
                page: searchState.page,
                pageSize: searchState.pageSize,
              }}
              onSearchStateChange={(nextTableState) =>
                onSearchStateChange({
                  ...searchState,
                  ...nextTableState,
                })
              }
              searchPlaceholder={
                isStudent
                  ? 'Cari nama mata pelajaran...'
                  : 'Cari nama siswa, NISN, kelas, atau mapel...'
              }
              emptyTitle={
                hasExtraFilters ? 'Tidak ada rekap yang cocok' : 'Belum ada data rekap nilai'
              }
              emptyDescription={
                hasExtraFilters
                  ? 'Ubah filter kelas atau mata pelajaran untuk melihat rekap lainnya.'
                  : 'Rekap nilai akhir berbobot otomatis terhitung setelah guru membuat asesmen dan menginput nilai siswa.'
              }
              emptyAction={
                hasExtraFilters ? (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="btn btn-outline btn-sm min-h-10 gap-1.5 border-base-300 text-base-content"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </button>
                ) : undefined
              }
              toolbarExtra={
                <>
                  {!isStudent && classes.length > 0 ? (
                    <select
                      value={searchState.classId}
                      onChange={(event) =>
                        onSearchStateChange({
                          ...searchState,
                          classId: event.target.value,
                          subjectAssignmentId: 'all',
                          page: 1,
                        })
                      }
                      aria-label="Filter kelas"
                      className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                    >
                      <option value="all">Semua Kelas</option>
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {filteredAssignments.length > 0 ? (
                    <select
                      value={searchState.subjectAssignmentId}
                      onChange={(event) =>
                        onSearchStateChange({
                          ...searchState,
                          subjectAssignmentId: event.target.value,
                          page: 1,
                        })
                      }
                      aria-label="Filter mata pelajaran"
                      className="select select-sm min-h-10 border-base-300 bg-base-100 text-base-content"
                    >
                      <option value="all">Semua Mata Pelajaran</option>
                      {filteredAssignments.map((item) => (
                        <option key={item.id} value={item.id}>
                          {isStudent ? item.subjectName : item.label}
                        </option>
                      ))}
                    </select>
                  ) : null}

                  {hasExtraFilters ? (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="btn btn-ghost btn-sm min-h-10 gap-1 text-base-content/75"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  ) : null}
                </>
              }
            />
          )}
        </div>
      )}

      {isTeacher && data?.gradingRule.configured ? (
        <AssessmentFormModal
          open={modalOpen}
          onClose={() => {
            setModalOpen(false)
            setEditingAssessment(null)
          }}
          editingAssessment={editingAssessment}
          defaultAssignmentId={searchState.subjectAssignmentId}
          assignments={data.assignments}
          categories={data.categories}
          gradingRule={data.gradingRule}
          currentHref={currentHref}
          onCreated={(newAssessmentId) => openScoresPage(newAssessmentId)}
        />
      ) : null}
    </div>
  )
}
