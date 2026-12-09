import {
  AlertCircle,
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  ClipboardEdit,
  FilterX,
  Info,
  ListChecks,
  RotateCcw,
  Settings,
  Sparkles,
  Table2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { columnHelperFor, DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LinkButton } from '@/components/ui/link-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import { AnalysisItemsModal } from '@/features/item-analysis/components/analysis-items-modal'
import { ItemScoresModal } from '@/features/item-analysis/components/item-scores-modal'
import {
  useAssessmentItemAnalysisQuery,
  useItemAnalysisOptionsQuery,
  useResetAnalysisItemsMutation,
} from '@/features/item-analysis/queries/item-analysis-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  ANALYSIS_DIFFICULTY_FILTER_OPTIONS,
  ANALYSIS_DIFFICULTY_LABELS,
  ANALYSIS_DIFFICULTY_RANGES,
  ANALYSIS_DISCRIMINATION_FILTER_OPTIONS,
  ANALYSIS_DISCRIMINATION_LABELS,
  ANALYSIS_DISCRIMINATION_RANGES,
  ITEM_ANALYSIS_TABS,
  type AnalysisDifficultyCategory,
  type AnalysisDiscriminationCategory,
  type ItemAnalysisTab,
} from '@/shared/constants/item-analysis'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { ItemAnalysisSearchParams } from '@/shared/schemas/item-analysis'
import type { TableSearchParams } from '@/shared/types/common'
import type {
  AnalyzedItemRowDto,
  EnrichmentStudentRowDto,
  RemedialStudentRowDto,
} from '@/shared/types/item-analysis'

export interface ItemAnalysisViewProps {
  role: UserRole
  searchState: ItemAnalysisSearchParams
  onSearchStateChange: (next: ItemAnalysisSearchParams) => void
}

const analyzedItemHelper = columnHelperFor<AnalyzedItemRowDto>()
const remedialHelper = columnHelperFor<RemedialStudentRowDto>()
const enrichmentHelper = columnHelperFor<EnrichmentStudentRowDto>()

function getDifficultyBadgeVariant(
  cat: AnalysisDifficultyCategory,
): 'error' | 'warning' | 'success' | 'neutral' {
  if (cat === 'sukar') return 'error'
  if (cat === 'sedang') return 'warning'
  if (cat === 'mudah') return 'success'
  return 'neutral'
}

function getDiscriminationBadgeVariant(
  cat: AnalysisDiscriminationCategory,
): 'error' | 'warning' | 'info' | 'success' | 'primary' | 'neutral' {
  if (cat === 'sangat_jelek' || cat === 'jelek') return 'error'
  if (cat === 'cukup') return 'warning'
  if (cat === 'baik') return 'success'
  if (cat === 'sangat_baik') return 'primary'
  return 'neutral'
}

function formatIndexValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return value.toFixed(2).replace('.', ',')
}

function formatScoreValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace('.', ',')
}

// Tampilan utama fitur Analisis Butir Soal, Remedial, & Pengayaan (/analisis-soal)
export function ItemAnalysisView({
  role,
  searchState,
  onSearchStateChange,
}: ItemAnalysisViewProps) {
  const toast = useToast()
  const confirm = useConfirm()

  const optionsQuery = useItemAnalysisOptionsQuery()
  const options = optionsQuery.data
  const canManage = options?.canManage ?? role === USER_ROLES.TEACHER
  const isAdmin = role === USER_ROLES.ADMIN

  const assignments = useMemo(() => options?.assignments ?? [], [options?.assignments])
  const allAssessments = useMemo(() => options?.assessments ?? [], [options?.assessments])

  const filteredAssessments = useMemo(() => {
    if (searchState.subjectAssignmentId === 'all') return allAssessments
    return allAssessments.filter((a) => a.subjectAssignmentId === searchState.subjectAssignmentId)
  }, [allAssessments, searchState.subjectAssignmentId])

  // Tentukan asesmen aktif: dari URL jika masih cocok, atau otomatis pilih yang pertama
  const selectedAssessmentId = useMemo(() => {
    if (
      searchState.assessmentId &&
      filteredAssessments.some((a) => a.id === searchState.assessmentId)
    ) {
      return searchState.assessmentId
    }
    return filteredAssessments[0]?.id ?? ''
  }, [filteredAssessments, searchState.assessmentId])

  const analysisQuery = useAssessmentItemAnalysisQuery(selectedAssessmentId)
  const analysis = analysisQuery.data
  const resetMutation = useResetAnalysisItemsMutation(selectedAssessmentId)

  const [itemsModalOpen, setItemsModalOpen] = useState(false)
  const [scoresModalOpen, setScoresModalOpen] = useState(false)

  const updateSearch = (patch: Partial<ItemAnalysisSearchParams>) => {
    onSearchStateChange({
      ...searchState,
      ...patch,
    })
  }

  const handleTableSearchChange = (tableNext: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      search: tableNext.search,
      sortBy: tableNext.sortBy as ItemAnalysisSearchParams['sortBy'],
      sortDir: tableNext.sortDir,
      page: tableNext.page,
      pageSize: tableNext.pageSize,
    })
  }

  const handleTabChange = (nextTab: ItemAnalysisTab) => {
    onSearchStateChange({
      ...searchState,
      tab: nextTab,
      search: '',
      page: 1,
    })
  }

  const handleResetAnalysis = async () => {
    if (!analysis) return
    const confirmed = await confirm({
      variant: 'danger',
      title: 'Kosongkan Data Analisis Butir Soal?',
      description: `Daftar butir soal dan skor per butir siswa untuk asesmen "${analysis.assessment.title}" akan dihapus. Nilai akhir siswa pada menu Nilai tetap aman dan tidak berubah.`,
      confirmLabel: 'Ya, Kosongkan',
    })
    if (!confirmed) return

    try {
      await resetMutation.mutateAsync()
      toast.success('Data analisis butir soal berhasil dikosongkan.', 'Terhapus')
    } catch (err) {
      toast.error(getErrorMessage(err, 'Gagal mengosongkan data analisis butir soal.'), 'Gagal')
    }
  }

  // Filter client-side untuk tabel Analisis Butir Soal (sinkron ke URL)
  const filteredAnalyzedItems = useMemo(() => {
    const rows = analysis?.analyzedItems ?? []
    return rows.filter((row) => {
      if (
        searchState.difficultyCategory !== 'all' &&
        row.difficultyCategory !== searchState.difficultyCategory
      ) {
        return false
      }
      if (
        searchState.discriminationCategory !== 'all' &&
        row.discriminationCategory !== searchState.discriminationCategory
      ) {
        return false
      }
      return true
    })
  }, [analysis?.analyzedItems, searchState.difficultyCategory, searchState.discriminationCategory])

  const hasCategoryFilter =
    searchState.difficultyCategory !== 'all' || searchState.discriminationCategory !== 'all'

  const analyzedColumns = useMemo(
    () =>
      analyzedItemHelper.columns([
        analyzedItemHelper.accessor('questionNumber', {
          id: 'questionNumber',
          header: 'No.',
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => (
            <span className="font-semibold tabular-nums text-base-content">{getValue()}</span>
          ),
        }),
        analyzedItemHelper.accessor('label', {
          id: 'label',
          header: 'Butir Soal / Indikator',
          enableSorting: false,
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="min-w-[180px] max-w-sm space-y-0.5">
                <p className="line-clamp-2 font-medium text-base-content">{item.label}</p>
                {item.learningObjective ? (
                  <p className="line-clamp-1 text-xs text-base-content/65">
                    TP: {item.learningObjective}
                  </p>
                ) : null}
              </div>
            )
          },
        }),
        analyzedItemHelper.accessor('maxScore', {
          id: 'maxScore',
          header: 'Skor Maks',
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => <span className="tabular-nums">{formatScoreValue(getValue())}</span>,
        }),
        analyzedItemHelper.accessor('averageScore', {
          id: 'averageScore',
          header: 'Rata-rata',
          meta: { align: 'center', numeric: true },
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="flex flex-col items-center tabular-nums">
                <span className="font-medium">{formatScoreValue(item.averageScore)}</span>
                <span className="text-[11px] text-base-content/60">{item.respondentCount} siswa</span>
              </div>
            )
          },
        }),
        analyzedItemHelper.accessor('difficultyIndex', {
          id: 'difficultyIndex',
          header: 'Tingkat Kesukaran (P)',
          meta: { align: 'center', numeric: true },
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="flex flex-col items-center gap-1">
                <span className="font-semibold tabular-nums">
                  {formatIndexValue(item.difficultyIndex)}
                </span>
                <Badge variant={getDifficultyBadgeVariant(item.difficultyCategory)} size="xs">
                  {ANALYSIS_DIFFICULTY_LABELS[item.difficultyCategory]}
                </Badge>
              </div>
            )
          },
        }),
        analyzedItemHelper.accessor('discriminationIndex', {
          id: 'discriminationIndex',
          header: 'Daya Pembeda (D)',
          meta: { align: 'center', numeric: true },
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="flex flex-col items-center gap-1">
                <span className="font-semibold tabular-nums">
                  {formatIndexValue(item.discriminationIndex)}
                </span>
                <Badge
                  variant={getDiscriminationBadgeVariant(item.discriminationCategory)}
                  size="xs"
                >
                  {ANALYSIS_DISCRIMINATION_LABELS[item.discriminationCategory]}
                </Badge>
              </div>
            )
          },
        }),
      ]),
    [],
  )

  const remedialColumns = useMemo(
    () =>
      remedialHelper.columns([
        remedialHelper.accessor('studentName', {
          id: 'studentName',
          header: 'Siswa',
          cell: ({ row }) => (
            <div>
              <p className="font-medium text-base-content">{row.original.studentName}</p>
              <p className="text-xs text-base-content/60 tabular-nums">NISN {row.original.nisn}</p>
            </div>
          ),
        }),
        remedialHelper.accessor('initialScore', {
          id: 'initialScore',
          header: 'Nilai Awal',
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => (
            <span className="font-medium tabular-nums">{formatScoreValue(getValue())}</span>
          ),
        }),
        remedialHelper.accessor('remedialScore', {
          id: 'remedialScore',
          header: 'Nilai Remedial',
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => (
            <span className="tabular-nums">{formatScoreValue(getValue())}</span>
          ),
        }),
        remedialHelper.accessor('finalScore', {
          id: 'finalScore',
          header: 'Nilai Akhir',
          meta: { align: 'center', numeric: true },
          cell: ({ row }) => (
            <span
              className={`font-semibold tabular-nums ${
                row.original.status === 'tuntas_setelah_remedial' ? 'text-success' : 'text-error'
              }`}
            >
              {formatScoreValue(row.original.finalScore)}
            </span>
          ),
        }),
        remedialHelper.accessor('status', {
          id: 'status',
          header: 'Status',
          meta: { align: 'center' },
          cell: ({ row }) => {
            const st = row.original.status
            if (st === 'tuntas_setelah_remedial') {
              return (
                <Badge variant="success" size="xs">
                  Tuntas Setelah Remedial
                </Badge>
              )
            }
            if (st === 'masih_belum_tuntas') {
              return (
                <Badge variant="warning" size="xs">
                  Masih di Bawah Batas
                </Badge>
              )
            }
            return (
              <Badge variant="error" size="xs">
                Perlu Remedial (-{formatScoreValue(row.original.gapToPassing)})
              </Badge>
            )
          },
        }),
        remedialHelper.display({
          id: 'actions',
          header: 'Tindak Lanjut',
          meta: { align: 'right' },
          cell: () =>
            selectedAssessmentId ? (
              <LinkButton
                to="/nilai/$assessmentId"
                params={{ assessmentId: selectedAssessmentId }}
                variant={canManage ? 'outline' : 'ghost'}
                size="xs"
                icon={ClipboardEdit}
              >
                {canManage ? 'Input Nilai Remedial' : 'Lihat Nilai'}
              </LinkButton>
            ) : null,
        }),
      ]),
    [canManage, selectedAssessmentId],
  )

  const enrichmentColumns = useMemo(
    () =>
      enrichmentHelper.columns([
        enrichmentHelper.accessor('studentName', {
          id: 'studentName',
          header: 'Siswa',
          cell: ({ row }) => (
            <div>
              <p className="font-medium text-base-content">{row.original.studentName}</p>
              <p className="text-xs text-base-content/60 tabular-nums">NISN {row.original.nisn}</p>
            </div>
          ),
        }),
        enrichmentHelper.accessor('initialScore', {
          id: 'initialScore',
          header: 'Nilai Awal',
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => <span className="tabular-nums">{formatScoreValue(getValue())}</span>,
        }),
        enrichmentHelper.accessor('finalScore', {
          id: 'finalScore',
          header: 'Nilai Akhir',
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => (
            <span className="font-semibold text-success tabular-nums">
              {formatScoreValue(getValue())}
            </span>
          ),
        }),
        enrichmentHelper.accessor('marginAboveThreshold', {
          id: 'marginAboveThreshold',
          header: 'Selisih di Atas Ambang',
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => (
            <Badge variant="info" size="xs" className="tabular-nums">
              +{formatScoreValue(getValue())}
            </Badge>
          ),
        }),
      ]),
    [],
  )

  const headerActions = canManage ? (
    selectedAssessmentId && analysis ? (
      <div className="flex flex-wrap items-center gap-2">
        <HeaderButton
          variant="outline"
          icon={ListChecks}
          onClick={() => setItemsModalOpen(true)}
        >
          Atur Butir Soal
        </HeaderButton>
        <HeaderButton
          variant="primary"
          icon={Table2}
          disabled={analysis.items.length === 0}
          onClick={() => setScoresModalOpen(true)}
        >
          Input Skor Per Butir
        </HeaderButton>
      </div>
    ) : null
  ) : (
    <Badge variant="info" size="md">
      Mode Pantau (Baca Saja)
    </Badge>
  )

  const activeAcademicYear = options?.activeAcademicYear ?? null
  const settingsStatus = options?.settingsStatus

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analisis Butir Soal, Remedial & Pengayaan"
        description={
          canManage
            ? 'Evaluasi tingkat kesukaran dan daya pembeda tiap nomor soal (Standar Arikunto), lalu pantau daftar siswa remedial dan pengayaan per asesmen.'
            : 'Pantau hasil analisis kualitas butir soal serta daftar siswa remedial dan pengayaan pada tahun ajaran aktif.'
        }
        actions={headerActions}
      />

      {optionsQuery.isLoading ? (
        <LoadingState variant="card" rows={3} label="Memuat daftar asesmen..." />
      ) : optionsQuery.isError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-box border border-error/30 bg-error/10 p-4 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{getErrorMessage(optionsQuery.error, 'Gagal memuat opsi analisis soal.')}</span>
        </div>
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={BookOpen}
          title="Belum ada Tahun Ajaran aktif"
          description="Admin perlu mengaktifkan Tahun Ajaran terlebih dahulu sebelum fitur Analisis Butir Soal dapat digunakan."
          action={
            isAdmin ? (
              <LinkButton to="/pengaturan/tahun-ajaran" variant="primary" size="sm" icon={Settings}>
                Atur Tahun Ajaran
              </LinkButton>
            ) : undefined
          }
        />
      ) : allAssessments.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="Belum ada asesmen untuk dianalisis"
          description={
            canManage
              ? 'Buat sesi asesmen (ulangan/tugas) terlebih dahulu pada menu Nilai agar dapat dianalisis kualitas butir soal serta daftar remedial dan pengayaannya.'
              : 'Belum ada sesi asesmen yang dibuat oleh guru pada tahun ajaran aktif.'
          }
          action={
            canManage ? (
              <LinkButton to="/nilai" variant="primary" size="sm" icon={Award}>
                Buka Menu Nilai
              </LinkButton>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-5">
          {/* Peringatan jika pengaturan penilaian sekolah belum lengkap */}
          {settingsStatus && !settingsStatus.gradingConfigured ? (
            <div
              role="status"
              className="flex flex-col gap-3 rounded-box border border-warning/40 bg-warning/10 p-4 text-sm text-base-content sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
                <div>
                  <p className="font-semibold">Pengaturan Penilaian Sekolah Belum Lengkap</p>
                  <p className="text-xs text-base-content/75">
                    Batas Ketuntasan dan Ambang Pengayaan belum diatur di Pengaturan Penilaian,
                    sehingga daftar Remedial dan Pengayaan belum dapat dihitung otomatis.
                  </p>
                </div>
              </div>
              {isAdmin ? (
                <LinkButton
                  to="/pengaturan/penilaian"
                  search={{ redirect: '/analisis-soal' }}
                  variant="outline"
                  size="sm"
                  icon={Settings}
                >
                  Pengaturan Penilaian
                </LinkButton>
              ) : null}
            </div>
          ) : null}

          {/* Pemilih Kelas/Mapel & Asesmen (tersinkron ke URL) */}
          <div className="rounded-box border border-base-300 bg-base-100 p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="space-y-1">
                <span className="block text-xs font-medium text-base-content/75">
                  Filter Kelas &amp; Mata Pelajaran
                </span>
                <select
                  value={searchState.subjectAssignmentId}
                  onChange={(e) => {
                    const nextAssignment = e.target.value
                    const nextList =
                      nextAssignment === 'all'
                        ? allAssessments
                        : allAssessments.filter((a) => a.subjectAssignmentId === nextAssignment)
                    updateSearch({
                      subjectAssignmentId: nextAssignment,
                      assessmentId: nextList[0]?.id ?? '',
                      page: 1,
                    })
                  }}
                  className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                >
                  <option value="all">Semua Kelas &amp; Mata Pelajaran</option>
                  {assignments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-xs font-medium text-base-content/75">
                  Pilih Asesmen yang Dianalisis
                </span>
                <select
                  value={selectedAssessmentId}
                  onChange={(e) => updateSearch({ assessmentId: e.target.value, page: 1 })}
                  className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                >
                  {filteredAssessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.title} · Kelas {a.className} ({a.subjectName}) — {a.date}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Konten Analisis Asesmen Terpilih */}
          {analysisQuery.isLoading ? (
            <LoadingState variant="table" rows={5} columns={6} label="Menghitung analisis butir soal..." />
          ) : analysisQuery.isError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-box border border-error/30 bg-error/10 p-4 text-sm text-error"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>
                {getErrorMessage(analysisQuery.error, 'Gagal memuat hasil analisis butir soal.')}
              </span>
            </div>
          ) : analysis ? (
            <div className="space-y-5">
              {/* Kartu Ringkasan Utama */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Butir Soal Dianalisis</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-base-content">
                    {analysis.summary.totalItems}
                  </p>
                  <p className="mt-0.5 text-[11px] text-base-content/60 tabular-nums">
                    {analysis.summary.analyzedStudentCount} / {analysis.summary.totalStudentsInClass}{' '}
                    siswa terisi skor
                  </p>
                </div>

                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Kelompok Atas &amp; Bawah</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-base-content">
                    {analysis.summary.upperGroupSize > 0
                      ? `${analysis.summary.upperGroupSize} / ${analysis.summary.lowerGroupSize}`
                      : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-base-content/60">
                    {analysis.summary.upperGroupSize > 0
                      ? '50% skor tertinggi vs 50% terendah'
                      : 'Butuh minimal 2 siswa berskor'}
                  </p>
                </div>

                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Perlu Remedial</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-error">
                    {analysis.effectivePassingGrade !== null ? analysis.summary.remedialCount : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-base-content/60 tabular-nums">
                    {analysis.effectivePassingGrade !== null
                      ? `Batas ketuntasan: ${formatScoreValue(analysis.effectivePassingGrade)}`
                      : 'Batas ketuntasan belum diatur'}
                  </p>
                </div>

                <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
                  <p className="text-xs text-base-content/65">Daftar Pengayaan</p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-success">
                    {analysis.enrichmentThreshold !== null ? analysis.summary.enrichmentCount : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-base-content/60 tabular-nums">
                    {analysis.enrichmentThreshold !== null
                      ? `Ambang pengayaan: ≥ ${formatScoreValue(analysis.enrichmentThreshold)}`
                      : 'Ambang pengayaan belum diatur'}
                  </p>
                </div>
              </div>

              {/* Tab Navigasi: Analisis Butir | Daftar Remedial | Daftar Pengayaan */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Tabs<ItemAnalysisTab>
                  ariaLabel="Bagian Analisis Soal"
                  value={searchState.tab}
                  onChange={handleTabChange}
                  size="md"
                  items={[
                    {
                      value: ITEM_ANALYSIS_TABS.ANALYSIS,
                      label: `Analisis Butir (${analysis.summary.totalItems})`,
                      icon: BarChart3,
                    },
                    {
                      value: ITEM_ANALYSIS_TABS.REMEDIAL,
                      label: `Remedial (${analysis.remedialStudents.length})`,
                      icon: AlertTriangle,
                    },
                    {
                      value: ITEM_ANALYSIS_TABS.ENRICHMENT,
                      label: `Pengayaan (${analysis.enrichmentStudents.length})`,
                      icon: Sparkles,
                    },
                  ]}
                />

                {selectedAssessmentId ? (
                  <LinkButton
                    to="/nilai/$assessmentId"
                    params={{ assessmentId: selectedAssessmentId }}
                    variant="outline"
                    size="sm"
                    icon={ClipboardEdit}
                  >
                    {canManage ? 'Buka Input Nilai & Remedial' : 'Lihat Daftar Nilai Asesmen'}
                  </LinkButton>
                ) : null}
              </div>

              {/* TAB 1: ANALISIS BUTIR SOAL */}
              {searchState.tab === ITEM_ANALYSIS_TABS.ANALYSIS ? (
                analysis.items.length === 0 ? (
                  <EmptyState
                    icon={ListChecks}
                    title="Belum ada daftar butir soal pada asesmen ini"
                    description={
                      canManage
                        ? 'Atur daftar nomor soal dan skor maksimal secara manual atau impor langsung dari Kisi-Kisi Bank Soal, lalu masukkan skor per butir siswa untuk menghitung Tingkat Kesukaran dan Daya Pembeda.'
                        : 'Guru pengampu belum mengatur daftar butir soal dan skor per butir untuk asesmen ini.'
                    }
                    action={
                      canManage ? (
                        <Button
                          variant="primary"
                          size="sm"
                          icon={ListChecks}
                          onClick={() => setItemsModalOpen(true)}
                        >
                          Atur Butir Soal / Impor Kisi-Kisi
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <div className="space-y-4">
                    {analysis.summary.analyzedStudentCount === 0 ? (
                      <div
                        role="status"
                        className="flex flex-col gap-3 rounded-box border border-info/35 bg-info/10 p-4 text-sm text-base-content sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-2.5">
                          <Info className="mt-0.5 h-5 w-5 shrink-0 text-info" aria-hidden="true" />
                          <div>
                            <p className="font-semibold">Hasil Per Butir Siswa Belum Diisi</p>
                            <p className="text-xs text-base-content/75">
                              {analysis.items.length} butir soal sudah siap. Masukkan skor tiap siswa
                              per butir soal agar Indeks Tingkat Kesukaran (P) dan Daya Pembeda (D)
                              terhitung otomatis.
                            </p>
                          </div>
                        </div>
                        {canManage ? (
                          <Button
                            variant="primary"
                            size="sm"
                            icon={Table2}
                            onClick={() => setScoresModalOpen(true)}
                          >
                            Input Skor Per Butir
                          </Button>
                        ) : null}
                      </div>
                    ) : analysis.summary.analyzedStudentCount === 1 ? (
                      <div
                        role="status"
                        className="flex items-start gap-2.5 rounded-box border border-warning/35 bg-warning/10 p-3.5 text-xs text-base-content"
                      >
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
                        <span>
                          Baru <strong>1 siswa</strong> yang memiliki skor per butir. Tingkat
                          Kesukaran (P) sudah dihitung, sedangkan <strong>Daya Pembeda (D)</strong>{' '}
                          membutuhkan minimal 2 siswa agar Kelompok Atas dan Kelompok Bawah dapat
                          dibandingkan.
                        </span>
                      </div>
                    ) : null}

                    {/* Filter Kategori Kesukaran & Daya Pembeda */}
                    <div className="flex flex-wrap items-end justify-between gap-3 rounded-box border border-base-300 bg-base-100 p-3.5">
                      <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:max-w-xl">
                        <label className="space-y-1">
                          <span className="block text-xs font-medium text-base-content/75">
                            Kategori Kesukaran
                          </span>
                          <select
                            value={searchState.difficultyCategory}
                            onChange={(e) =>
                              updateSearch({
                                difficultyCategory: e.target
                                  .value as ItemAnalysisSearchParams['difficultyCategory'],
                                page: 1,
                              })
                            }
                            className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                          >
                            <option value="all">Semua Kategori Kesukaran</option>
                            {ANALYSIS_DIFFICULTY_FILTER_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="space-y-1">
                          <span className="block text-xs font-medium text-base-content/75">
                            Kategori Daya Pembeda
                          </span>
                          <select
                            value={searchState.discriminationCategory}
                            onChange={(e) =>
                              updateSearch({
                                discriminationCategory: e.target
                                  .value as ItemAnalysisSearchParams['discriminationCategory'],
                                page: 1,
                              })
                            }
                            className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                          >
                            <option value="all">Semua Kategori Daya Pembeda</option>
                            {ANALYSIS_DISCRIMINATION_FILTER_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {hasCategoryFilter ? (
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={FilterX}
                            onClick={() =>
                              updateSearch({
                                difficultyCategory: 'all',
                                discriminationCategory: 'all',
                                page: 1,
                              })
                            }
                          >
                            Reset Filter
                          </Button>
                        ) : null}

                        {canManage ? (
                          <Button
                            variant="ghost"
                            size="xs"
                            icon={RotateCcw}
                            loading={resetMutation.isPending}
                            onClick={() => void handleResetAnalysis()}
                            className="text-base-content/70 hover:text-error"
                          >
                            Kosongkan Analisis
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    <DataTable<AnalyzedItemRowDto>
                      data={filteredAnalyzedItems}
                      columns={analyzedColumns}
                      searchState={searchState}
                      onSearchStateChange={handleTableSearchChange}
                      searchPlaceholder="Cari label soal atau tujuan pembelajaran..."
                      emptyTitle="Tidak ada butir soal pada filter ini"
                      emptyDescription="Ubah filter kategori kesukaran atau daya pembeda untuk melihat butir soal lainnya."
                    />

                    {/* Legenda Acuan Kategori Standar Arikunto */}
                    <div className="rounded-box border border-base-300 bg-base-100 p-4 text-xs text-base-content/75">
                      <p className="mb-2 font-semibold text-base-content">
                        Acuan Kategori Analisis Butir Soal (Standar Arikunto)
                      </p>
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        <div>
                          <span className="font-medium text-base-content">Tingkat Kesukaran (P):</span>{' '}
                          Sukar ({ANALYSIS_DIFFICULTY_RANGES.sukar}) · Sedang (
                          {ANALYSIS_DIFFICULTY_RANGES.sedang}) · Mudah (
                          {ANALYSIS_DIFFICULTY_RANGES.mudah})
                        </div>
                        <div>
                          <span className="font-medium text-base-content">Daya Pembeda (D):</span>{' '}
                          Sangat Jelek ({ANALYSIS_DISCRIMINATION_RANGES.sangat_jelek}) · Jelek (
                          {ANALYSIS_DISCRIMINATION_RANGES.jelek}) · Cukup (
                          {ANALYSIS_DISCRIMINATION_RANGES.cukup}) · Baik (
                          {ANALYSIS_DISCRIMINATION_RANGES.baik}) · Sangat Baik (
                          {ANALYSIS_DISCRIMINATION_RANGES.sangat_baik})
                        </div>
                      </div>
                    </div>
                  </div>
                )
              ) : null}

              {/* TAB 2: DAFTAR SISWA REMEDIAL */}
              {searchState.tab === ITEM_ANALYSIS_TABS.REMEDIAL ? (
                analysis.effectivePassingGrade === null ? (
                  <EmptyState
                    icon={Settings}
                    title="Batas Ketuntasan belum diatur"
                    description={
                      isAdmin
                        ? 'Isi Batas Ketuntasan di halaman Pengaturan Penilaian agar sistem dapat mengelompokkan siswa yang memerlukan remedial secara otomatis.'
                        : 'Admin sekolah belum menetapkan Batas Ketuntasan pada Pengaturan Penilaian. Hubungi Admin atau atur batas ketercapaian pada asesmen ini.'
                    }
                    action={
                      isAdmin ? (
                        <LinkButton
                          to="/pengaturan/penilaian"
                          search={{ redirect: '/analisis-soal' }}
                          variant="primary"
                          size="sm"
                          icon={Settings}
                        >
                          Buka Pengaturan Penilaian
                        </LinkButton>
                      ) : undefined
                    }
                  />
                ) : (
                  <DataTable<RemedialStudentRowDto>
                    data={analysis.remedialStudents}
                    columns={remedialColumns}
                    searchState={searchState}
                    onSearchStateChange={handleTableSearchChange}
                    searchPlaceholder="Cari nama atau NISN siswa..."
                    emptyTitle="Tidak ada siswa yang memerlukan remedial"
                    emptyDescription={`Seluruh siswa yang sudah dinilai pada asesmen ini mencapai atau melampaui Batas Ketuntasan (${formatScoreValue(analysis.effectivePassingGrade)}).`}
                    emptyAction={
                      canManage && selectedAssessmentId ? (
                        <LinkButton
                          to="/nilai/$assessmentId"
                          params={{ assessmentId: selectedAssessmentId }}
                          variant="outline"
                          size="sm"
                          icon={ClipboardEdit}
                        >
                          Buka Input Nilai Asesmen
                        </LinkButton>
                      ) : undefined
                    }
                  />
                )
              ) : null}

              {/* TAB 3: DAFTAR SISWA PENGAYAAN */}
              {searchState.tab === ITEM_ANALYSIS_TABS.ENRICHMENT ? (
                analysis.enrichmentThreshold === null ? (
                  <EmptyState
                    icon={Sparkles}
                    title="Ambang Nilai Pengayaan belum diatur"
                    description={
                      isAdmin
                        ? 'Tetapkan Ambang Nilai Pengayaan pada halaman Pengaturan Penilaian (kosong secara bawaan) agar sistem dapat menampilkan daftar siswa pengayaan.'
                        : 'Admin sekolah belum menetapkan Ambang Nilai Pengayaan di halaman Pengaturan Penilaian. Mintalah Admin untuk mengisinya terlebih dahulu.'
                    }
                    action={
                      isAdmin ? (
                        <LinkButton
                          to="/pengaturan/penilaian"
                          search={{ redirect: '/analisis-soal' }}
                          variant="primary"
                          size="sm"
                          icon={Settings}
                        >
                          Atur Ambang Pengayaan
                        </LinkButton>
                      ) : undefined
                    }
                  />
                ) : (
                  <DataTable<EnrichmentStudentRowDto>
                    data={analysis.enrichmentStudents}
                    columns={enrichmentColumns}
                    searchState={searchState}
                    onSearchStateChange={handleTableSearchChange}
                    searchPlaceholder="Cari nama atau NISN siswa..."
                    emptyTitle="Belum ada siswa yang mencapai ambang pengayaan"
                    emptyDescription={`Belum ada siswa dengan nilai akhir ≥ ${formatScoreValue(analysis.enrichmentThreshold)} pada asesmen ini.`}
                  />
                )
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {/* Modal Pengaturan Butir & Input Skor Per Butir (khusus Guru Pengampu) */}
      {canManage && analysis ? (
        <>
          <AnalysisItemsModal
            open={itemsModalOpen}
            assessmentId={analysis.assessment.id}
            assessmentTitle={analysis.assessment.title}
            existingItems={analysis.items}
            availableBlueprints={analysis.availableBlueprints}
            hasExistingScores={analysis.summary.analyzedStudentCount > 0}
            onClose={() => setItemsModalOpen(false)}
          />

          <ItemScoresModal
            open={scoresModalOpen}
            assessmentId={analysis.assessment.id}
            assessmentTitle={analysis.assessment.title}
            items={analysis.items}
            matrixStudents={analysis.matrixStudents}
            onClose={() => setScoresModalOpen(false)}
          />
        </>
      ) : null}
    </div>
  )
}
