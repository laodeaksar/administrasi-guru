import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  ExternalLink,
  Link2,
  RotateCcw,
  Send,
  Settings,
  Users,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { StatCard } from '@/components/ui/stat-card'
import { useToast } from '@/components/ui/toast'
import { createAssignmentSubmissionsColumns } from '@/features/assignment/columns/assignment-submissions-columns'
import { formatIndonesianDateTime } from '@/features/assignment/columns/assignments-columns'
import {
  useAssignmentSubmissionsQuery,
  usePublishAssignmentResultsMutation,
  useSyncAssessmentScoresMutation,
  useUnpublishAssignmentResultsMutation,
} from '@/features/assignment/queries/assignment-queries'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import { useConfirm } from '@/hooks/use-confirm'
import { ApiError, getErrorMessage } from '@/lib/api-error'
import {
  ONLINE_ASSIGNMENT_STATUS,
  STUDENT_ATTEMPT_STATUS_LABELS,
  STUDENT_ATTEMPT_STATUS_VALUES,
} from '@/shared/constants/assignment'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { AssignmentSubmissionsSearchParams } from '@/shared/schemas/assignment'
import type {
  AssignmentSubmissionRowDto,
  SyncAssessmentScoreConflictDto,
} from '@/shared/types/assignment'
import { AttemptGradingModal } from './attempt-grading-modal'

export interface AssignmentSubmissionsViewProps {
  assignmentId: string
  role: UserRole
  searchState: AssignmentSubmissionsSearchParams
  onSearchStateChange: (next: AssignmentSubmissionsSearchParams) => void
}

function extractConflictsFromError(error: unknown): SyncAssessmentScoreConflictDto[] | null {
  if (!(error instanceof ApiError) || error.status !== 409) return null
  if (!error.details || typeof error.details !== 'object') return null
  const details = error.details as Record<string, unknown>
  if (details.code !== 'EXISTING_SCORES_CONFLICT' || !Array.isArray(details.conflicts)) {
    return null
  }
  return details.conflicts as SyncAssessmentScoreConflictDto[]
}

// Halaman daftar pengerjaan & penilaian tugas (/tugas/$tugasId/pengerjaan)
export function AssignmentSubmissionsView({
  assignmentId,
  role,
  searchState,
  onSearchStateChange,
}: AssignmentSubmissionsViewProps) {
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const confirm = useConfirm()
  const toast = useToast()

  const { goBack } = useBackNavigation({
    explicitReturnTo: searchState.redirect,
    fallbackTo: '/tugas',
  })

  // Pola state modal seragam: { open, row }
  const [gradingModal, setGradingModal] = useState<{
    open: boolean
    row: string | null
  }>({ open: false, row: null })

  const submissionsQuery = useAssignmentSubmissionsQuery(assignmentId, searchState)
  const syncMutation = useSyncAssessmentScoresMutation(assignmentId)
  const publishResultsMutation = usePublishAssignmentResultsMutation(assignmentId)
  const unpublishResultsMutation = useUnpublishAssignmentResultsMutation(assignmentId)

  const data = submissionsQuery.data ?? null
  const assignment = data?.assignment ?? null
  const gradingRule = data?.gradingRule ?? null
  const summary = data?.summary ?? null
  const canManage = data?.canManage ?? false
  const isHomeroomReadOnly = data?.isHomeroomReadOnly ?? false

  const isBusy =
    syncMutation.isPending ||
    publishResultsMutation.isPending ||
    unpublishResultsMutation.isPending

  const statusFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Status Pengerjaan' },
      ...STUDENT_ATTEMPT_STATUS_VALUES.map((status) => ({
        value: status,
        label: STUDENT_ATTEMPT_STATUS_LABELS[status],
      })),
    ],
    [],
  )

  const hasActiveFilters =
    searchState.status !== 'all' || searchState.search.trim().length > 0

  const handleResetFilters = () => {
    onSearchStateChange({
      ...searchState,
      search: '',
      status: 'all',
      page: 1,
    })
  }

  const handleOpenAttempt = useCallback((row: AssignmentSubmissionRowDto) => {
    if (!row.attemptId) return
    setGradingModal({ open: true, row: row.attemptId })
  }, [])

  // Kirim nilai tugas ke asesmen terhubung (nilai_siswa.nilai_awal) dengan proteksi timpa nilai manual
  const handleSyncToAssessment = useCallback(async () => {
    if (!assignment?.assessmentId || !summary) return

    const hasKnownConflict = summary.conflictCount > 0
    const confirmed = await confirm({
      variant: hasKnownConflict ? 'warning' : 'info',
      title: hasKnownConflict
        ? 'Timpa Nilai Manual yang Sudah Ada?'
        : 'Kirim Nilai Tugas ke Daftar Nilai?',
      description: hasKnownConflict
        ? `Terdapat ${summary.conflictCount} siswa yang sudah memiliki nilai awal berbeda pada asesmen "${assignment.assessmentTitle}". Jika dilanjutkan, nilai awal siswa tersebut akan diperbarui mengikuti nilai tugas (nilai remedial dan catatan tetap dipertahankan).`
        : `Nilai dari ${summary.gradedCount} siswa yang sudah dinilai akan dikirim ke kolom nilai awal asesmen "${assignment.assessmentTitle}".`,
      confirmLabel: hasKnownConflict ? 'Ya, Timpa & Kirim Nilai' : 'Ya, Kirim ke Nilai',
      cancelLabel: 'Batal',
    })
    if (!confirmed) return

    try {
      const result = await syncMutation.mutateAsync({
        overwriteExisting: hasKnownConflict,
      })
      const detailText =
        result.overwrittenCount > 0
          ? ` (${result.overwrittenCount} nilai lama diperbarui)`
          : result.skippedCount > 0 && result.syncedCount === 0
            ? ' (semua nilai sudah sama dengan daftar nilai)'
            : ''
      toast.success(
        `Berhasil menyinkronkan ${result.syncedCount} nilai ke asesmen "${result.assessmentTitle}"${detailText}.`,
      )
    } catch (error) {
      // Pengaman tambahan bila terjadi perubahan nilai manual tepat sebelum tombol ditekan
      const serverConflicts = extractConflictsFromError(error)
      if (serverConflicts && serverConflicts.length > 0) {
        const previewNames = serverConflicts
          .slice(0, 3)
          .map((c) => `${c.studentName} (${c.existingInitialScore} → ${c.taskScore})`)
          .join(', ')
        const extraSuffix =
          serverConflicts.length > 3 ? ` dan ${serverConflicts.length - 3} siswa lainnya` : ''

        const confirmOverwrite = await confirm({
          variant: 'warning',
          title: 'Ditemukan Nilai Manual yang Berbeda',
          description: `Nilai awal untuk ${previewNames}${extraSuffix} sudah terisi berbeda di halaman Nilai. Apakah Anda yakin ingin menimpa nilai awal tersebut?`,
          confirmLabel: 'Ya, Timpa Nilai Awal',
          cancelLabel: 'Batal',
        })
        if (!confirmOverwrite) return

        try {
          const retryResult = await syncMutation.mutateAsync({ overwriteExisting: true })
          toast.success(
            `Berhasil mengirim ${retryResult.syncedCount} nilai ke asesmen "${retryResult.assessmentTitle}" (${retryResult.overwrittenCount} diperbarui).`,
          )
        } catch (retryError) {
          toast.error(getErrorMessage(retryError, 'Gagal mengirim nilai ke asesmen.'))
        }
        return
      }

      toast.error(getErrorMessage(error, 'Gagal mengirim nilai tugas ke daftar nilai.'))
    }
  }, [assignment, summary, confirm, syncMutation, toast])

  const handleTogglePublishResults = useCallback(async () => {
    if (!assignment) return
    const isCurrentlyPublished = Boolean(assignment.resultPublishedAt)

    const confirmed = await confirm({
      variant: isCurrentlyPublished ? 'warning' : 'info',
      title: isCurrentlyPublished
        ? 'Sembunyikan Hasil Penilaian dari Siswa?'
        : 'Terbitkan Hasil Penilaian ke Siswa?',
      description: isCurrentlyPublished
        ? `Nilai tugas dan kunci jawaban untuk "${assignment.title}" akan disembunyikan kembali sehingga siswa tidak dapat melihatnya sementara waktu.`
        : `Setelah diterbitkan, setiap siswa di kelas ${assignment.className} dapat melihat nilai miliknya sendiri beserta kunci jawaban dan catatan guru pada tugas "${assignment.title}".`,
      confirmLabel: isCurrentlyPublished ? 'Sembunyikan Hasil' : 'Ya, Terbitkan Hasil',
      cancelLabel: 'Batal',
    })
    if (!confirmed) return

    try {
      if (isCurrentlyPublished) {
        await unpublishResultsMutation.mutateAsync()
        toast.success('Hasil penilaian dan kunci jawaban disembunyikan dari siswa.')
      } else {
        await publishResultsMutation.mutateAsync()
        toast.success('Hasil penilaian berhasil diterbitkan. Siswa kini dapat melihat nilai dan kunci jawabannya.')
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Gagal memperbarui status penerbitan hasil.'))
    }
  }, [assignment, confirm, publishResultsMutation, unpublishResultsMutation, toast])

  const columns = useMemo(
    () =>
      createAssignmentSubmissionsColumns({
        canManage,
        hasAssessment: Boolean(assignment?.assessmentId),
        hasEssay: (assignment?.essayCount ?? 0) > 0,
        questionCount: assignment?.questionCount ?? 0,
        totalMaxScore: assignment?.totalMaxScore ?? 0,
        passingGrade: gradingRule?.passingGrade ?? null,
        onOpenAttempt: handleOpenAttempt,
      }),
    [canManage, assignment, gradingRule?.passingGrade, handleOpenAttempt],
  )

  if (submissionsQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengerjaan & Penilaian Tugas"
          description="Memuat daftar pengerjaan siswa..."
          onBack={() => void goBack()}
        />
        <LoadingState variant="table" rows={6} />
      </div>
    )
  }

  if (submissionsQuery.isError || !data || !assignment || !gradingRule || !summary) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Pengerjaan & Penilaian Tugas"
          onBack={() => void goBack()}
        />
        <Card>
          <EmptyState
            icon={AlertTriangle}
            title="Data pengerjaan tugas tidak dapat dimuat"
            description={getErrorMessage(
              submissionsQuery.error,
              'Tugas tidak ditemukan atau Anda tidak memiliki izin melihat halaman ini.',
            )}
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => void goBack()}>
                Kembali ke Daftar Tugas
              </Button>
            }
          />
        </Card>
      </div>
    )
  }

  const isResultPublished = Boolean(assignment.resultPublishedAt)
  const notSubmittedCount = summary.notStartedCount + summary.inProgressCount

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Penilaian: ${assignment.title}`}
        description={`${assignment.className} — ${assignment.subjectName} (${assignment.subjectCode}) • Guru: ${assignment.teacherName}`}
        onBack={() => void goBack()}
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              {assignment.assessmentId ? (
                <HeaderButton
                  type="button"
                  variant="outline"
                  icon={Send}
                  loading={syncMutation.isPending}
                  disabled={!gradingRule.configured || summary.gradedCount === 0 || isBusy}
                  onClick={() => void handleSyncToAssessment()}
                >
                  Kirim ke Nilai
                </HeaderButton>
              ) : null}

              {assignment.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED ? (
                <HeaderButton
                  type="button"
                  variant={isResultPublished ? 'outline' : 'primary'}
                  icon={isResultPublished ? EyeOff : Eye}
                  loading={publishResultsMutation.isPending || unpublishResultsMutation.isPending}
                  disabled={(!isResultPublished && !gradingRule.configured) || isBusy}
                  onClick={() => void handleTogglePublishResults()}
                >
                  {isResultPublished ? 'Sembunyikan Hasil' : 'Terbitkan Hasil'}
                </HeaderButton>
              ) : null}
            </div>
          ) : (
            <Badge variant="info" size="md">
              {isHomeroomReadOnly ? 'Wali Kelas (Baca Saja)' : 'Mode Pantau (Baca Saja)'}
            </Badge>
          )
        }
      />

      {/* Penjaga wajib: pengaturan rentang nilai Admin di /pengaturan/penilaian */}
      {!gradingRule.configured ? (
        <Card>
          <EmptyState
            icon={Settings}
            title="Pengaturan penilaian sekolah belum diisi"
            description="Rentang nilai, batas ketuntasan, dan aturan remedial harus diatur terlebih dahulu oleh Admin sekolah sebelum nilai tugas dapat dihitung, dikirim ke menu Nilai, atau diterbitkan ke siswa."
            action={
              role === USER_ROLES.ADMIN ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  icon={Settings}
                  onClick={() => void navigate({ to: '/pengaturan/penilaian' })}
                >
                  Buka Pengaturan Penilaian
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <>
          {/* Kartu ringkasan pengerjaan & nilai */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Total Siswa Kelas"
              value={summary.totalStudents}
              icon={Users}
              iconTone="primary"
              description={`PG ${assignment.multipleChoiceCount} • Uraian ${assignment.essayCount} soal`}
            />
            <StatCard
              label="Belum Mengumpulkan"
              value={notSubmittedCount}
              icon={Clock}
              iconTone={notSubmittedCount > 0 ? 'warning' : 'muted'}
              valueTone={notSubmittedCount > 0 ? 'warning' : 'default'}
              description={`Belum mulai ${summary.notStartedCount} • Dikerjakan ${summary.inProgressCount}`}
            />
            <StatCard
              label="Sudah Dinilai"
              value={summary.gradedCount}
              icon={CheckCircle2}
              iconTone="success"
              valueTone="success"
              description={
                summary.submittedWaitingGradeCount > 0
                  ? `${summary.submittedWaitingGradeCount} menunggu koreksi uraian`
                  : 'Semua yang kumpul sudah dinilai'
              }
            />
            <StatCard
              label="Rata-rata Nilai"
              value={summary.averageScore !== null ? summary.averageScore : '—'}
              icon={Award}
              iconTone="info"
              valueTone="primary"
              description={`Rentang ${gradingRule.minScore}–${gradingRule.maxScore} • KKM ${gradingRule.passingGrade}`}
            />
          </div>

          {/* Info penerbitan hasil & tautan asesmen Nilai */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {/* Status terbit hasil ke siswa */}
            <Card padding="sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-base-content">
                    <span>Visibilitas Nilai & Kunci Jawaban Siswa</span>
                    <Badge variant={isResultPublished ? 'success' : 'neutral'} size="xs">
                      {isResultPublished ? 'Sudah Diterbitkan' : 'Masih Disembunyikan'}
                    </Badge>
                  </div>
                  <p className="text-xs text-base-content/70">
                    {isResultPublished
                      ? `Diterbitkan pada ${formatIndonesianDateTime(assignment.resultPublishedAt)}. Siswa hanya dapat melihat hasil miliknya sendiri.`
                      : 'Siswa belum dapat melihat nilai maupun kunci jawaban sampai guru menekan tombol Terbitkan Hasil.'}
                  </p>
                </div>
              </div>
            </Card>

            {/* Status koneksi ke asesmen di menu Nilai */}
            <Card padding="sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-base-content">
                    <Link2 className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="truncate">
                      {assignment.assessmentTitle
                        ? `Terhubung ke Asesmen: ${assignment.assessmentTitle}`
                        : 'Belum Terhubung ke Asesmen Nilai'}
                    </span>
                  </div>
                  <p className="text-xs text-base-content/70">
                    {assignment.assessmentId ? (
                      summary.conflictCount > 0 ? (
                        <span className="text-warning">
                          {summary.syncedCount} tersinkron • {summary.conflictCount} memiliki nilai
                          manual berbeda (akan diminta konfirmasi sebelum menimpa).
                        </span>
                      ) : (
                        <span>
                          {summary.syncedCount} dari {summary.gradedCount} nilai sudah tersinkron ke
                          kolom nilai awal.
                        </span>
                      )
                    ) : (
                      'Tugas ini opsional untuk dihubungkan ke asesmen. Anda dapat menautkannya kapan saja lewat Ubah Tugas.'
                    )}
                  </p>
                </div>

                {assignment.assessmentId ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    icon={ExternalLink}
                    onClick={() =>
                      void navigate({
                        to: '/nilai/$assessmentId',
                        params: { assessmentId: assignment.assessmentId! },
                        search: { redirect: currentHref },
                      })
                    }
                  >
                    Buka Nilai
                  </Button>
                ) : canManage ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      void navigate({
                        to: '/tugas/form',
                        search: { id: assignment.id, redirect: currentHref },
                      })
                    }
                  >
                    Hubungkan
                  </Button>
                ) : null}
              </div>
            </Card>
          </div>

          {/* Filter status pengerjaan */}
          <Card padding="sm">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full sm:w-64">
                <Select
                  label="Status Pengerjaan"
                  size="sm"
                  options={statusFilterOptions}
                  value={searchState.status}
                  onChange={(value) =>
                    onSearchStateChange({
                      ...searchState,
                      status: value as AssignmentSubmissionsSearchParams['status'],
                      page: 1,
                    })
                  }
                />
              </div>

              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={RotateCcw}
                  onClick={handleResetFilters}
                >
                  Reset Filter
                </Button>
              ) : null}
            </div>
          </Card>

          {/* Tabel pengerjaan & nilai seluruh siswa kelas */}
          <DataTable
            data={data.items}
            columns={columns}
            searchState={searchState}
            onSearchStateChange={(next) =>
              onSearchStateChange({
                ...searchState,
                ...next,
                sortBy:
                  next.sortBy === 'studentName' ||
                  next.sortBy === 'status' ||
                  next.sortBy === 'submittedAt' ||
                  next.sortBy === 'totalScore'
                    ? next.sortBy
                    : 'studentName',
              })
            }
            manualMode
            totalRows={data.total}
            isLoading={submissionsQuery.isFetching && !submissionsQuery.data}
            searchPlaceholder="Cari nama atau NISN siswa..."
            emptyTitle={
              hasActiveFilters
                ? 'Tidak ada siswa sesuai filter'
                : 'Belum ada siswa terdaftar di kelas ini'
            }
            emptyDescription={
              hasActiveFilters
                ? 'Ubah kata kunci pencarian atau reset filter status pengerjaan.'
                : 'Tambahkan siswa ke kelas ini pada menu Data Dasar agar daftar pengerjaan tampil di sini.'
            }
            emptyAction={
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
        </>
      )}

      <AttemptGradingModal
        open={gradingModal.open}
        assignmentId={assignmentId}
        attemptId={gradingModal.row}
        onClose={() => setGradingModal({ open: false, row: null })}
      />
    </div>
  )
}
