import { useRouterState } from '@tanstack/react-router'
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  ClipboardEdit,
  FileCheck2,
  FilterX,
  Info,
  ListChecks,
  RotateCcw,
  Settings,
  Sparkles,
  Table2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { FormErrorAlert } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LinkButton } from '@/components/ui/link-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { StatCard } from '@/components/ui/stat-card'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import { createAnalyzedItemsColumns } from '@/features/item-analysis/columns/analyzed-items-columns'
import { createEnrichmentStudentsColumns } from '@/features/item-analysis/columns/enrichment-students-columns'
import { createRemedialStudentsColumns } from '@/features/item-analysis/columns/remedial-students-columns'
import { AnalysisItemsModal } from '@/features/item-analysis/components/analysis-items-modal'
import { ItemScoresModal } from '@/features/item-analysis/components/item-scores-modal'
import {
  useAssessmentItemAnalysisQuery,
  useItemAnalysisOptionsQuery,
  useOnlineAssignmentItemAnalysisQuery,
  useResetAnalysisItemsMutation,
} from '@/features/item-analysis/queries/item-analysis-queries'
import { formatScoreValue } from '@/features/item-analysis/utils/item-analysis-format'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  ANALYSIS_DIFFICULTY_FILTER_OPTIONS,
  ANALYSIS_DIFFICULTY_RANGES,
  ANALYSIS_DISCRIMINATION_FILTER_OPTIONS,
  ANALYSIS_DISCRIMINATION_RANGES,
  ITEM_ANALYSIS_SOURCES,
  ITEM_ANALYSIS_TABS,
  type ItemAnalysisSource,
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

// Tampilan utama fitur Analisis Butir Soal, Remedial, & Pengayaan (/analisis-soal)
export function ItemAnalysisView({
  role,
  searchState,
  onSearchStateChange,
}: ItemAnalysisViewProps) {
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const toast = useToast()
  const confirm = useConfirm()

  const optionsQuery = useItemAnalysisOptionsQuery()
  const options = optionsQuery.data
  const canManage = options?.canManage ?? role === USER_ROLES.TEACHER
  const isAdmin = role === USER_ROLES.ADMIN

  const isOnlineSource = searchState.source === ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT

  const assignments = useMemo(() => options?.assignments ?? [], [options?.assignments])
  const allAssessments = useMemo(() => options?.assessments ?? [], [options?.assessments])
  const allOnlineAssignments = useMemo(
    () => options?.onlineAssignments ?? [],
    [options?.onlineAssignments],
  )

  const filteredAssessments = useMemo(() => {
    if (searchState.subjectAssignmentId === 'all') return allAssessments
    return allAssessments.filter((a) => a.subjectAssignmentId === searchState.subjectAssignmentId)
  }, [allAssessments, searchState.subjectAssignmentId])

  const filteredOnlineAssignments = useMemo(() => {
    if (searchState.subjectAssignmentId === 'all') return allOnlineAssignments
    return allOnlineAssignments.filter(
      (a) => a.subjectAssignmentId === searchState.subjectAssignmentId,
    )
  }, [allOnlineAssignments, searchState.subjectAssignmentId])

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

  // Tentukan tugas online aktif: dari URL jika masih cocok, atau otomatis pilih yang pertama
  const selectedOnlineAssignmentId = useMemo(() => {
    if (
      searchState.onlineAssignmentId &&
      filteredOnlineAssignments.some((a) => a.id === searchState.onlineAssignmentId)
    ) {
      return searchState.onlineAssignmentId
    }
    return filteredOnlineAssignments[0]?.id ?? ''
  }, [filteredOnlineAssignments, searchState.onlineAssignmentId])

  const assessmentAnalysisQuery = useAssessmentItemAnalysisQuery(
    isOnlineSource ? '' : selectedAssessmentId,
  )
  const onlineAnalysisQuery = useOnlineAssignmentItemAnalysisQuery(
    isOnlineSource ? selectedOnlineAssignmentId : '',
  )

  const assessmentAnalysis = assessmentAnalysisQuery.data
  const onlineAnalysis = onlineAnalysisQuery.data
  const activeAnalysis = isOnlineSource ? onlineAnalysis : assessmentAnalysis
  const isDetailLoading = isOnlineSource
    ? onlineAnalysisQuery.isLoading
    : assessmentAnalysisQuery.isLoading
  const isDetailError = isOnlineSource
    ? onlineAnalysisQuery.isError
    : assessmentAnalysisQuery.isError
  const detailError = isOnlineSource ? onlineAnalysisQuery.error : assessmentAnalysisQuery.error

  const resetMutation = useResetAnalysisItemsMutation(selectedAssessmentId)

  const [itemsModalOpen, setItemsModalOpen] = useState(false)
  const [scoresModalOpen, setScoresModalOpen] = useState(false)

  const updateSearch = (patch: Partial<ItemAnalysisSearchParams>) => {
    onSearchStateChange({
      ...searchState,
      ...patch,
    })
  }

  const handleSourceChange = (nextSource: ItemAnalysisSource) => {
    onSearchStateChange({
      ...searchState,
      source: nextSource,
      search: '',
      difficultyCategory: 'all',
      discriminationCategory: 'all',
      page: 1,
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
    if (!assessmentAnalysis) return
    const confirmed = await confirm({
      variant: 'danger',
      title: 'Kosongkan Data Analisis Butir Soal?',
      description: `Daftar butir soal dan skor per butir siswa untuk asesmen "${assessmentAnalysis.assessment.title}" akan dihapus. Nilai akhir siswa pada menu Nilai tetap aman dan tidak berubah.`,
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
    const rows = activeAnalysis?.analyzedItems ?? []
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
  }, [activeAnalysis?.analyzedItems, searchState.difficultyCategory, searchState.discriminationCategory])

  const hasCategoryFilter =
    searchState.difficultyCategory !== 'all' || searchState.discriminationCategory !== 'all'

  const analyzedColumns = useMemo(() => createAnalyzedItemsColumns(), [])

  const remedialTargetAssessmentId = isOnlineSource
    ? (onlineAnalysis?.onlineAssignment.linkedAssessmentId ?? '')
    : selectedAssessmentId

  const remedialColumns = useMemo(
    () =>
      createRemedialStudentsColumns({
        assessmentId: remedialTargetAssessmentId,
        onlineAssignmentId: isOnlineSource ? selectedOnlineAssignmentId : undefined,
        canManage,
      }),
    [canManage, isOnlineSource, remedialTargetAssessmentId, selectedOnlineAssignmentId],
  )

  const enrichmentColumns = useMemo(() => createEnrichmentStudentsColumns(), [])

  const headerActions = canManage ? (
    isOnlineSource ? (
      selectedOnlineAssignmentId ? (
        <LinkButton
          to="/tugas/$tugasId/pengerjaan"
          params={{ tugasId: selectedOnlineAssignmentId }}
          variant="outline"
          size="sm"
          icon={FileCheck2}
        >
          Buka Penilaian Tugas
        </LinkButton>
      ) : null
    ) : selectedAssessmentId && assessmentAnalysis ? (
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
          disabled={assessmentAnalysis.items.length === 0}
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
  const sourceItemCount = isOnlineSource
    ? allOnlineAssignments.length
    : allAssessments.length
  const filteredSourceCount = isOnlineSource
    ? filteredOnlineAssignments.length
    : filteredAssessments.length

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analisis Butir Soal, Remedial & Pengayaan"
        description={
          canManage
            ? 'Evaluasi tingkat kesukaran dan daya pembeda tiap nomor soal (Standar Arikunto) dari Asesmen Nilai maupun Tugas Online, lalu pantau daftar siswa remedial dan pengayaan.'
            : 'Pantau hasil analisis kualitas butir soal serta daftar siswa remedial dan pengayaan dari Asesmen Nilai maupun Tugas Online pada tahun ajaran aktif.'
        }
        actions={headerActions}
      />

      {optionsQuery.isLoading ? (
        <LoadingState variant="card" rows={3} label="Memuat daftar asesmen..." />
      ) : optionsQuery.isError ? (
        <FormErrorAlert
          message={getErrorMessage(optionsQuery.error, 'Gagal memuat opsi analisis soal.')}
        />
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
      ) : (
        <div className="space-y-5">
          {/* Pemilih Sumber Data: Asesmen Nilai vs Tugas Online (tersinkron ke URL) */}
          <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-medium text-base-content/70">Sumber Data Analisis</p>
              <Tabs<ItemAnalysisSource>
                ariaLabel="Sumber Data Analisis Butir Soal"
                value={searchState.source}
                onChange={handleSourceChange}
                size="sm"
                items={[
                  {
                    value: ITEM_ANALYSIS_SOURCES.ASSESSMENT,
                    label: `Asesmen Nilai (${allAssessments.length})`,
                    icon: Award,
                  },
                  {
                    value: ITEM_ANALYSIS_SOURCES.ONLINE_ASSIGNMENT,
                    label: `Tugas Online (${allOnlineAssignments.length})`,
                    icon: FileCheck2,
                  },
                ]}
              />
            </div>

            {isOnlineSource ? (
              <p className="text-xs text-base-content/70">
                Skor per butir diambil otomatis dari jawaban siswa yang sudah mengumpulkan tugas.
              </p>
            ) : (
              <p className="text-xs text-base-content/70">
                Atur butir soal manual atau impor Kisi-Kisi, lalu masukkan skor per butir siswa.
              </p>
            )}
          </Card>

          {sourceItemCount === 0 ? (
            isOnlineSource ? (
              <EmptyState
                icon={FileCheck2}
                title="Belum ada tugas online terbit untuk dianalisis"
                description={
                  canManage
                    ? 'Buat dan terbitkan tugas online terlebih dahulu pada menu Tugas agar jawaban siswa dapat dianalisis otomatis di sini.'
                    : 'Belum ada tugas online yang diterbitkan oleh guru pada tahun ajaran aktif.'
                }
                action={
                  canManage ? (
                    <LinkButton to="/tugas" variant="primary" size="sm" icon={FileCheck2}>
                      Buka Menu Tugas
                    </LinkButton>
                  ) : undefined
                }
              />
            ) : (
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
            )
          ) : (
            <div className="space-y-5">
              {/* Peringatan jika pengaturan penilaian sekolah belum lengkap */}
              {settingsStatus && !settingsStatus.gradingConfigured ? (
                <Card
                  padding="sm"
                  tone="warning"
                  role="status"
                  className="flex flex-col gap-3 text-sm text-base-content sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className="mt-0.5 h-5 w-5 shrink-0 text-warning"
                      aria-hidden="true"
                    />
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
                      search={{ redirect: currentHref }}
                      variant="outline"
                      size="sm"
                      icon={Settings}
                    >
                      Pengaturan Penilaian
                    </LinkButton>
                  ) : null}
                </Card>
              ) : null}

              {/* Pemilih Kelas/Mapel & Asesmen / Tugas Online (tersinkron ke URL) */}
              <Card padding="sm">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Select
                    label="Filter Kelas & Mata Pelajaran"
                    value={searchState.subjectAssignmentId}
                    onChange={(nextAssignment) => {
                      if (isOnlineSource) {
                        const nextOnlineList =
                          nextAssignment === 'all'
                            ? allOnlineAssignments
                            : allOnlineAssignments.filter(
                                (a) => a.subjectAssignmentId === nextAssignment,
                              )
                        updateSearch({
                          subjectAssignmentId: nextAssignment,
                          onlineAssignmentId: nextOnlineList[0]?.id ?? '',
                          page: 1,
                        })
                      } else {
                        const nextList =
                          nextAssignment === 'all'
                            ? allAssessments
                            : allAssessments.filter(
                                (a) => a.subjectAssignmentId === nextAssignment,
                              )
                        updateSearch({
                          subjectAssignmentId: nextAssignment,
                          assessmentId: nextList[0]?.id ?? '',
                          page: 1,
                        })
                      }
                    }}
                    options={[
                      { value: 'all', label: 'Semua Kelas & Mata Pelajaran' },
                      ...assignments.map((a) => ({ value: a.id, label: a.label })),
                    ]}
                  />

                  {isOnlineSource ? (
                    <Select
                      label="Pilih Tugas Online yang Dianalisis"
                      value={selectedOnlineAssignmentId}
                      onChange={(nextOnlineId) =>
                        updateSearch({ onlineAssignmentId: nextOnlineId, page: 1 })
                      }
                      options={filteredOnlineAssignments.map((task) => ({
                        value: task.id,
                        label: `${task.title} · Kelas ${task.className} (${task.subjectName}) — ${task.submittedStudentCount} pengumpul`,
                      }))}
                    />
                  ) : (
                    <Select
                      label="Pilih Asesmen yang Dianalisis"
                      value={selectedAssessmentId}
                      onChange={(nextAssessmentId) =>
                        updateSearch({ assessmentId: nextAssessmentId, page: 1 })
                      }
                      options={filteredAssessments.map((a) => ({
                        value: a.id,
                        label: `${a.title} · Kelas ${a.className} (${a.subjectName}) — ${a.date}`,
                      }))}
                    />
                  )}
                </div>
              </Card>

              {filteredSourceCount === 0 ? (
                <EmptyState
                  icon={isOnlineSource ? FileCheck2 : BarChart3}
                  title={
                    isOnlineSource
                      ? 'Tidak ada tugas online terbit pada filter ini'
                      : 'Tidak ada asesmen pada filter ini'
                  }
                  description="Pilih kelas dan mata pelajaran lain atau tampilkan semua kelas untuk melihat daftar yang tersedia."
                  action={
                    <Button
                      variant="outline"
                      size="sm"
                      icon={FilterX}
                      onClick={() => updateSearch({ subjectAssignmentId: 'all', page: 1 })}
                    >
                      Tampilkan Semua Kelas
                    </Button>
                  }
                />
              ) : isDetailLoading ? (
                <LoadingState
                  variant="table"
                  rows={5}
                  columns={6}
                  label="Menghitung analisis butir soal..."
                />
              ) : isDetailError ? (
                <FormErrorAlert
                  message={getErrorMessage(
                    detailError,
                    'Gagal memuat hasil analisis butir soal.',
                  )}
                />
              ) : activeAnalysis ? (
                <div className="space-y-5">
                  {/* Kartu Ringkasan Utama */}
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatCard
                      label="Butir Soal Dianalisis"
                      value={activeAnalysis.summary.totalItems}
                      description={
                        <span className="tabular-nums">
                          {isOnlineSource && onlineAnalysis
                            ? `${onlineAnalysis.summary.submittedCount} / ${onlineAnalysis.summary.totalStudentsInClass} siswa mengumpulkan`
                            : `${activeAnalysis.summary.analyzedStudentCount} / ${activeAnalysis.summary.totalStudentsInClass} siswa terisi skor`}
                        </span>
                      }
                    />

                    <StatCard
                      label="Kelompok Atas & Bawah"
                      value={
                        activeAnalysis.summary.upperGroupSize > 0
                          ? `${activeAnalysis.summary.upperGroupSize} / ${activeAnalysis.summary.lowerGroupSize}`
                          : '—'
                      }
                      description={
                        activeAnalysis.summary.upperGroupSize > 0
                          ? '50% skor tertinggi vs 50% terendah'
                          : 'Butuh minimal 2 siswa berskor'
                      }
                    />

                    <StatCard
                      label="Perlu Remedial"
                      value={
                        activeAnalysis.effectivePassingGrade !== null
                          ? activeAnalysis.summary.remedialCount
                          : '—'
                      }
                      valueTone="error"
                      description={
                        <span className="tabular-nums">
                          {activeAnalysis.effectivePassingGrade !== null
                            ? `Batas ketuntasan: ${formatScoreValue(activeAnalysis.effectivePassingGrade)}`
                            : 'Batas ketuntasan belum diatur'}
                        </span>
                      }
                    />

                    <StatCard
                      label="Daftar Pengayaan"
                      value={
                        activeAnalysis.enrichmentThreshold !== null
                          ? activeAnalysis.summary.enrichmentCount
                          : '—'
                      }
                      valueTone="success"
                      description={
                        <span className="tabular-nums">
                          {activeAnalysis.enrichmentThreshold !== null
                            ? `Ambang pengayaan: ≥ ${formatScoreValue(activeAnalysis.enrichmentThreshold)}`
                            : 'Ambang pengayaan belum diatur'}
                        </span>
                      }
                    />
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
                          label: `Analisis Butir (${activeAnalysis.summary.totalItems})`,
                          icon: BarChart3,
                        },
                        {
                          value: ITEM_ANALYSIS_TABS.REMEDIAL,
                          label: `Remedial (${activeAnalysis.remedialStudents.length})`,
                          icon: AlertTriangle,
                        },
                        {
                          value: ITEM_ANALYSIS_TABS.ENRICHMENT,
                          label: `Pengayaan (${activeAnalysis.enrichmentStudents.length})`,
                          icon: Sparkles,
                        },
                      ]}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      {isOnlineSource && onlineAnalysis ? (
                        <>
                          <LinkButton
                            to="/tugas/$tugasId/pengerjaan"
                            params={{ tugasId: onlineAnalysis.onlineAssignment.id }}
                            variant="outline"
                            size="sm"
                            icon={FileCheck2}
                          >
                            {canManage ? 'Kelola Penilaian Tugas' : 'Lihat Pengerjaan Tugas'}
                          </LinkButton>
                          {onlineAnalysis.onlineAssignment.linkedAssessmentId ? (
                            <LinkButton
                              to="/nilai/$assessmentId"
                              params={{
                                assessmentId: onlineAnalysis.onlineAssignment.linkedAssessmentId,
                              }}
                              variant="ghost"
                              size="sm"
                              icon={ClipboardEdit}
                            >
                              Asesmen Terhubung
                            </LinkButton>
                          ) : null}
                        </>
                      ) : selectedAssessmentId ? (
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
                  </div>

                  {/* TAB 1: ANALISIS BUTIR SOAL */}
                  {searchState.tab === ITEM_ANALYSIS_TABS.ANALYSIS ? (
                    activeAnalysis.items.length === 0 ? (
                      <EmptyState
                        icon={ListChecks}
                        title={
                          isOnlineSource
                            ? 'Belum ada soal pada tugas online ini'
                            : 'Belum ada daftar butir soal pada asesmen ini'
                        }
                        description={
                          isOnlineSource
                            ? 'Tugas online ini belum memiliki butir soal yang dapat dianalisis.'
                            : canManage
                              ? 'Atur daftar nomor soal dan skor maksimal secara manual atau impor langsung dari Kisi-Kisi Bank Soal, lalu masukkan skor per butir siswa untuk menghitung Tingkat Kesukaran dan Daya Pembeda.'
                              : 'Guru pengampu belum mengatur daftar butir soal dan skor per butir untuk asesmen ini.'
                        }
                        action={
                          !isOnlineSource && canManage ? (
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
                        {isOnlineSource && onlineAnalysis ? (
                          onlineAnalysis.summary.submittedCount === 0 ? (
                            <Card
                              padding="sm"
                              tone="info"
                              role="status"
                              className="flex flex-col gap-3 text-sm text-base-content sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div className="flex items-start gap-2.5">
                                <Info
                                  className="mt-0.5 h-5 w-5 shrink-0 text-info"
                                  aria-hidden="true"
                                />
                                <div>
                                  <p className="font-semibold">
                                    Belum Ada Siswa yang Mengumpulkan Tugas
                                  </p>
                                  <p className="text-xs text-base-content/75">
                                    Indeks Tingkat Kesukaran (P) dan Daya Pembeda (D) akan terhitung
                                    otomatis segera setelah siswa mengumpulkan jawaban pada tugas
                                    ini.
                                  </p>
                                </div>
                              </div>
                              <LinkButton
                                to="/tugas/$tugasId/pengerjaan"
                                params={{ tugasId: onlineAnalysis.onlineAssignment.id }}
                                variant="outline"
                                size="sm"
                                icon={FileCheck2}
                              >
                                Lihat Status Pengerjaan
                              </LinkButton>
                            </Card>
                          ) : (
                            <>
                              {onlineAnalysis.summary.pendingEssayCount > 0 ? (
                                <Card
                                  padding="sm"
                                  tone="info"
                                  role="status"
                                  className="flex flex-col gap-3 text-xs text-base-content sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div className="flex items-start gap-2.5">
                                    <Info
                                      className="mt-0.5 h-4 w-4 shrink-0 text-info"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      Sebanyak{' '}
                                      <strong>
                                        {onlineAnalysis.summary.pendingEssayCount} pengerjaan siswa
                                      </strong>{' '}
                                      masih menunggu penilaian soal uraian. Soal pilihan ganda sudah
                                      dianalisis otomatis, dan butir uraian akan ikut terbarui
                                      setelah dinilai.
                                    </span>
                                  </div>
                                  {canManage ? (
                                    <LinkButton
                                      to="/tugas/$tugasId/pengerjaan"
                                      params={{ tugasId: onlineAnalysis.onlineAssignment.id }}
                                      variant="outline"
                                      size="xs"
                                      icon={FileCheck2}
                                      className="shrink-0"
                                    >
                                      Nilai Uraian
                                    </LinkButton>
                                  ) : null}
                                </Card>
                              ) : null}

                              {onlineAnalysis.summary.analyzedStudentCount === 1 ? (
                                <Card
                                  padding="sm"
                                  tone="warning"
                                  role="status"
                                  className="flex items-start gap-2.5 text-xs text-base-content"
                                >
                                  <Info
                                    className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Baru <strong>1 siswa</strong> yang memiliki skor per butir.
                                    Tingkat Kesukaran (P) sudah dihitung, sedangkan{' '}
                                    <strong>Daya Pembeda (D)</strong> membutuhkan minimal 2 siswa
                                    agar Kelompok Atas dan Kelompok Bawah dapat dibandingkan.
                                  </span>
                                </Card>
                              ) : null}
                            </>
                          )
                        ) : activeAnalysis.summary.analyzedStudentCount === 0 ? (
                          <Card
                            padding="sm"
                            tone="info"
                            role="status"
                            className="flex flex-col gap-3 text-sm text-base-content sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="flex items-start gap-2.5">
                              <Info
                                className="mt-0.5 h-5 w-5 shrink-0 text-info"
                                aria-hidden="true"
                              />
                              <div>
                                <p className="font-semibold">Hasil Per Butir Siswa Belum Diisi</p>
                                <p className="text-xs text-base-content/75">
                                  {activeAnalysis.items.length} butir soal sudah siap. Masukkan skor
                                  tiap siswa per butir soal agar Indeks Tingkat Kesukaran (P) dan
                                  Daya Pembeda (D) terhitung otomatis.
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
                          </Card>
                        ) : activeAnalysis.summary.analyzedStudentCount === 1 ? (
                          <Card
                            padding="sm"
                            tone="warning"
                            role="status"
                            className="flex items-start gap-2.5 text-xs text-base-content"
                          >
                            <Info
                              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
                              aria-hidden="true"
                            />
                            <span>
                              Baru <strong>1 siswa</strong> yang memiliki skor per butir. Tingkat
                              Kesukaran (P) sudah dihitung, sedangkan{' '}
                              <strong>Daya Pembeda (D)</strong> membutuhkan minimal 2 siswa agar
                              Kelompok Atas dan Kelompok Bawah dapat dibandingkan.
                            </span>
                          </Card>
                        ) : null}

                        {/* Filter Kategori Kesukaran & Daya Pembeda */}
                        <Card
                          padding="sm"
                          className="flex flex-wrap items-end justify-between gap-3"
                        >
                          <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:max-w-xl">
                            <Select
                              label="Kategori Kesukaran"
                              value={searchState.difficultyCategory}
                              onChange={(val) =>
                                updateSearch({
                                  difficultyCategory:
                                    val as ItemAnalysisSearchParams['difficultyCategory'],
                                  page: 1,
                                })
                              }
                              options={[
                                { value: 'all', label: 'Semua Kategori Kesukaran' },
                                ...ANALYSIS_DIFFICULTY_FILTER_OPTIONS,
                              ]}
                            />

                            <Select
                              label="Kategori Daya Pembeda"
                              value={searchState.discriminationCategory}
                              onChange={(val) =>
                                updateSearch({
                                  discriminationCategory:
                                    val as ItemAnalysisSearchParams['discriminationCategory'],
                                  page: 1,
                                })
                              }
                              options={[
                                { value: 'all', label: 'Semua Kategori Daya Pembeda' },
                                ...ANALYSIS_DISCRIMINATION_FILTER_OPTIONS,
                              ]}
                            />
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

                            {!isOnlineSource && canManage ? (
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
                        </Card>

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
                        <Card padding="sm" className="text-xs text-base-content/75">
                          <p className="mb-2 font-semibold text-base-content">
                            Acuan Kategori Analisis Butir Soal (Standar Arikunto)
                          </p>
                          <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                            <div>
                              <span className="font-medium text-base-content">
                                Tingkat Kesukaran (P):
                              </span>{' '}
                              Sukar ({ANALYSIS_DIFFICULTY_RANGES.sukar}) · Sedang (
                              {ANALYSIS_DIFFICULTY_RANGES.sedang}) · Mudah (
                              {ANALYSIS_DIFFICULTY_RANGES.mudah})
                            </div>
                            <div>
                              <span className="font-medium text-base-content">
                                Daya Pembeda (D):
                              </span>{' '}
                              Sangat Jelek ({ANALYSIS_DISCRIMINATION_RANGES.sangat_jelek}) · Jelek (
                              {ANALYSIS_DISCRIMINATION_RANGES.jelek}) · Cukup (
                              {ANALYSIS_DISCRIMINATION_RANGES.cukup}) · Baik (
                              {ANALYSIS_DISCRIMINATION_RANGES.baik}) · Sangat Baik (
                              {ANALYSIS_DISCRIMINATION_RANGES.sangat_baik})
                            </div>
                          </div>
                        </Card>
                      </div>
                    )
                  ) : null}

                  {/* TAB 2: DAFTAR SISWA REMEDIAL */}
                  {searchState.tab === ITEM_ANALYSIS_TABS.REMEDIAL ? (
                    activeAnalysis.effectivePassingGrade === null ? (
                      <EmptyState
                        icon={Settings}
                        title="Batas Ketuntasan belum diatur"
                        description={
                          isAdmin
                            ? 'Isi Batas Ketuntasan di halaman Pengaturan Penilaian agar sistem dapat mengelompokkan siswa yang memerlukan remedial secara otomatis.'
                            : 'Admin sekolah belum menetapkan Batas Ketuntasan pada Pengaturan Penilaian. Hubungi Admin atau atur batas ketercapaian pada asesmen.'
                        }
                        action={
                          isAdmin ? (
                            <LinkButton
                              to="/pengaturan/penilaian"
                              search={{ redirect: currentHref }}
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
                        data={activeAnalysis.remedialStudents}
                        columns={remedialColumns}
                        searchState={searchState}
                        onSearchStateChange={handleTableSearchChange}
                        searchPlaceholder="Cari nama atau NISN siswa..."
                        emptyTitle={
                          isOnlineSource &&
                          onlineAnalysis &&
                          onlineAnalysis.summary.gradedCount === 0
                            ? 'Belum ada pengerjaan yang selesai dinilai'
                            : 'Tidak ada siswa yang memerlukan remedial'
                        }
                        emptyDescription={
                          isOnlineSource &&
                          onlineAnalysis &&
                          onlineAnalysis.summary.gradedCount === 0
                            ? 'Daftar siswa remedial akan tampil otomatis setelah pengerjaan siswa memiliki nilai total (pilihan ganda otomatis atau uraian selesai dinilai).'
                            : `Seluruh siswa yang sudah dinilai mencapai atau melampaui Batas Ketuntasan (${formatScoreValue(activeAnalysis.effectivePassingGrade)}).`
                        }
                        emptyAction={
                          isOnlineSource && onlineAnalysis ? (
                            <LinkButton
                              to="/tugas/$tugasId/pengerjaan"
                              params={{ tugasId: onlineAnalysis.onlineAssignment.id }}
                              variant="outline"
                              size="sm"
                              icon={FileCheck2}
                            >
                              {canManage ? 'Buka Penilaian Tugas' : 'Lihat Pengerjaan Tugas'}
                            </LinkButton>
                          ) : canManage && selectedAssessmentId ? (
                            <LinkButton
                              to="/nilai/$assessmentId"
                              params={{ assessmentId: selectedAssessmentId }}
                              search={{ redirect: currentHref }}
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
                    activeAnalysis.enrichmentThreshold === null ? (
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
                              search={{ redirect: currentHref }}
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
                        data={activeAnalysis.enrichmentStudents}
                        columns={enrichmentColumns}
                        searchState={searchState}
                        onSearchStateChange={handleTableSearchChange}
                        searchPlaceholder="Cari nama atau NISN siswa..."
                        emptyTitle={
                          isOnlineSource &&
                          onlineAnalysis &&
                          onlineAnalysis.summary.gradedCount === 0
                            ? 'Belum ada pengerjaan yang selesai dinilai'
                            : 'Belum ada siswa yang mencapai ambang pengayaan'
                        }
                        emptyDescription={
                          isOnlineSource &&
                          onlineAnalysis &&
                          onlineAnalysis.summary.gradedCount === 0
                            ? 'Daftar siswa pengayaan akan tampil otomatis setelah pengerjaan siswa memiliki nilai total.'
                            : `Belum ada siswa dengan nilai akhir ≥ ${formatScoreValue(activeAnalysis.enrichmentThreshold)} pada ${isOnlineSource ? 'tugas online' : 'asesmen'} ini.`
                        }
                      />
                    )
                  ) : null}
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}

      {/* Modal Pengaturan Butir & Input Skor Per Butir (khusus Guru Pengampu pada sumber Asesmen Nilai) */}
      {!isOnlineSource && canManage && assessmentAnalysis ? (
        <>
          <AnalysisItemsModal
            open={itemsModalOpen}
            assessmentId={assessmentAnalysis.assessment.id}
            assessmentTitle={assessmentAnalysis.assessment.title}
            existingItems={assessmentAnalysis.items}
            availableBlueprints={assessmentAnalysis.availableBlueprints}
            hasExistingScores={assessmentAnalysis.summary.analyzedStudentCount > 0}
            onClose={() => setItemsModalOpen(false)}
          />

          <ItemScoresModal
            open={scoresModalOpen}
            assessmentId={assessmentAnalysis.assessment.id}
            assessmentTitle={assessmentAnalysis.assessment.title}
            items={assessmentAnalysis.items}
            matrixStudents={assessmentAnalysis.matrixStudents}
            onClose={() => setScoresModalOpen(false)}
          />
        </>
      ) : null}
    </div>
  )
}
