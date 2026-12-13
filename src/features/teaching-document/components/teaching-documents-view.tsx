import { useNavigate, useRouterState } from '@tanstack/react-router'
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  FilePenLine,
  Plus,
  RefreshCw,
  RotateCcw,
} from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { getCardClasses } from '@/components/ui/card-styles'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { Select } from '@/components/ui/select'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import { createTeachingDocumentColumns } from '@/features/teaching-document/columns/teaching-document-columns'
import {
  useDeleteTeachingDocumentMutation,
  useRecallTeachingDocumentMutation,
  useSubmitTeachingDocumentMutation,
  useTeachingDocumentOptionsQuery,
  useTeachingDocumentsQuery,
} from '@/features/teaching-document/queries/teaching-document-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import {
  ACTIVE_DOCUMENT_TYPE_OPTIONS,
  type ActiveTeachingDocumentType,
  isActiveTeachingDocumentType,
  TEACHING_DOCUMENT_STATUS_OPTIONS,
  TEACHING_DOCUMENT_TYPES,
} from '@/shared/constants/teaching-document'
import type { TeachingDocumentSearchParams } from '@/shared/schemas/teaching-document'
import type {
  TeachingDocumentDetailDto,
  TeachingDocumentListItemDto,
} from '@/shared/types/teaching-document'
import { TeachingDocumentDetailModal } from './teaching-document-detail-modal'

export interface TeachingDocumentsViewProps {
  role: UserRole
  searchState: TeachingDocumentSearchParams
  onSearchStateChange: (next: TeachingDocumentSearchParams) => void
}

// Halaman utama daftar Perangkat Ajar (/perangkat-ajar): Guru (kelola miliknya) & Kepala Sekolah (review semua guru)
export function TeachingDocumentsView({
  role,
  searchState,
  onSearchStateChange,
}: TeachingDocumentsViewProps) {
  const navigate = useNavigate()
  const currentHref = useRouterState({ select: (state) => state.location.href })
  const confirm = useConfirm()
  const toast = useToast()

  const isTeacher = role === USER_ROLES.TEACHER
  const isHeadmaster = role === USER_ROLES.HEADMASTER

  const [detailDocumentId, setDetailDocumentId] = useState<string | null>(null)

  const optionsQuery = useTeachingDocumentOptionsQuery()
  const listQuery = useTeachingDocumentsQuery(searchState)
  const submitMutation = useSubmitTeachingDocumentMutation()
  const recallMutation = useRecallTeachingDocumentMutation()
  const deleteMutation = useDeleteTeachingDocumentMutation()

  const activeAcademicYear =
    listQuery.data?.activeAcademicYear ?? optionsQuery.data?.activeAcademicYear ?? null
  const assignments = optionsQuery.data?.assignments ?? []
  const teachers = optionsQuery.data?.teachers ?? []
  const summary = listQuery.data?.summary ?? {
    draftCount: 0,
    waitingReviewCount: 0,
    approvedCount: 0,
  }

  const typeFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Jenis' },
      ...ACTIVE_DOCUMENT_TYPE_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    ],
    [],
  )

  const statusFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Status' },
      ...TEACHING_DOCUMENT_STATUS_OPTIONS.map((opt) => ({
        value: opt.value,
        label: opt.label,
      })),
    ],
    [],
  )

  const assignmentFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Kelas & Mapel' },
      ...(optionsQuery.data?.assignments ?? []).map((item) => ({
        value: item.id,
        label: item.label,
      })),
    ],
    [optionsQuery.data?.assignments],
  )

  const teacherFilterOptions = useMemo(
    () => [
      { value: 'all', label: 'Semua Guru' },
      ...(optionsQuery.data?.teachers ?? []).map((teacher) => ({
        value: teacher.id,
        label: teacher.name,
      })),
    ],
    [optionsQuery.data?.teachers],
  )

  const hasExtraFilters =
    searchState.type !== 'all' ||
    searchState.status !== 'all' ||
    searchState.subjectAssignmentId !== 'all' ||
    searchState.teacherId !== 'all'

  const openCreateForm = useCallback(
    (type: ActiveTeachingDocumentType) => {
      void navigate({
        to: '/perangkat-ajar/form',
        search: {
          id: '',
          type,
          assignmentId:
            isTeacher && searchState.subjectAssignmentId !== 'all'
              ? searchState.subjectAssignmentId
              : '',
          redirect: currentHref,
        },
      })
    },
    [currentHref, isTeacher, navigate, searchState.subjectAssignmentId],
  )

  const openEditForm = useCallback(
    (item: Pick<TeachingDocumentListItemDto, 'id' | 'type' | 'subjectAssignmentId'>) => {
      setDetailDocumentId(null)
      const safeType: ActiveTeachingDocumentType = isActiveTeachingDocumentType(item.type)
        ? item.type
        : TEACHING_DOCUMENT_TYPES.CP_ATP
      void navigate({
        to: '/perangkat-ajar/form',
        search: {
          id: item.id,
          type: safeType,
          assignmentId: item.subjectAssignmentId,
          redirect: currentHref,
        },
      })
    },
    [currentHref, navigate],
  )

  const handleSubmitForReview = useCallback(
    async (item: TeachingDocumentListItemDto) => {
      const ok = await confirm({
        variant: 'info',
        title: 'Ajukan Review ke Kepala Sekolah?',
        description: `Dokumen "${item.title}" akan berstatus Menunggu Review. Anda tidak dapat mengubah isinya selama proses peninjauan berlangsung.`,
        confirmLabel: 'Ya, Ajukan Review',
        cancelLabel: 'Batal',
      })
      if (!ok) return

      try {
        const res = await submitMutation.mutateAsync(item.id)
        toast.success(res.message, 'Diajukan')
      } catch (error) {
        toast.error(getErrorMessage(error, 'Gagal mengajukan perangkat ajar untuk review.'))
      }
    },
    [confirm, submitMutation, toast],
  )

  const handleRecallToDraft = useCallback(
    async (item: TeachingDocumentListItemDto) => {
      const ok = await confirm({
        variant: 'warning',
        title: 'Tarik Kembali ke Draft?',
        description: `Pengajuan review untuk "${item.title}" akan dibatalkan dan statusnya kembali menjadi Draft sehingga Anda bisa mengeditnya lagi.`,
        confirmLabel: 'Ya, Tarik ke Draft',
        cancelLabel: 'Batal',
      })
      if (!ok) return

      try {
        const res = await recallMutation.mutateAsync(item.id)
        toast.success(res.message, 'Kembali ke Draft')
      } catch (error) {
        toast.error(getErrorMessage(error, 'Gagal menarik perangkat ajar kembali ke draft.'))
      }
    },
    [confirm, recallMutation, toast],
  )

  const handleDelete = useCallback(
    async (item: TeachingDocumentListItemDto) => {
      const ok = await confirm({
        variant: 'danger',
        title: 'Hapus Perangkat Ajar?',
        description: `Draft "${item.title}" (${item.className} · ${item.subjectName}) akan dihapus permanen. Jurnal mengajar lama yang sempat menautkannya tetap aman.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
      })
      if (!ok) return

      try {
        const res = await deleteMutation.mutateAsync(item.id)
        toast.success(res.message, 'Terhapus')
      } catch (error) {
        toast.error(getErrorMessage(error, 'Gagal menghapus perangkat ajar.'))
      }
    },
    [confirm, deleteMutation, toast],
  )

  const columns = useMemo(
    () =>
      createTeachingDocumentColumns({
        showTeacherColumn: isHeadmaster,
        isHeadmaster,
        onView: (item) => setDetailDocumentId(item.id),
        onEdit: openEditForm,
        onSubmitForReview: (item) => void handleSubmitForReview(item),
        onRecallToDraft: (item) => void handleRecallToDraft(item),
        onDelete: (item) => void handleDelete(item),
      }),
    [
      handleDelete,
      handleRecallToDraft,
      handleSubmitForReview,
      isHeadmaster,
      openEditForm,
    ],
  )

  const resetFilters = () => {
    onSearchStateChange({
      ...searchState,
      type: 'all',
      status: 'all',
      subjectAssignmentId: 'all',
      teacherId: 'all',
      page: 1,
    })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Perangkat Ajar"
        description={
          isHeadmaster
            ? 'Tinjau, setujui, atau kembalikan ke draft dokumen CP/ATP, Modul Ajar, Prota, dan Prosem seluruh guru pada tahun ajaran aktif.'
            : 'Susun dokumen CP & ATP, Modul Ajar, Program Tahunan (Prota), dan Program Semester (Prosem), lalu ajukan untuk review Kepala Sekolah.'
        }
        actions={
          activeAcademicYear ? (
            <>
              <Badge variant="primary" size="md" icon={Calendar}>
                {activeAcademicYear.name} · Semester{' '}
                {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
              </Badge>
              {isTeacher ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Plus}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.PROTA)}
                  >
                    Prota
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Plus}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.PROSEM)}
                  >
                    Prosem
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={Plus}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.CP_ATP)}
                  >
                    CP &amp; ATP
                  </Button>
                  <HeaderButton
                    icon={Plus}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.MODUL_AJAR)}
                  >
                    Modul Ajar
                  </HeaderButton>
                </>
              ) : null}
            </>
          ) : undefined
        }
      />

      {optionsQuery.isLoading && !listQuery.data ? (
        <LoadingState variant="table" rows={5} columns={5} label="Memuat daftar perangkat ajar..." />
      ) : listQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat perangkat ajar"
          description={getErrorMessage(
            listQuery.error,
            'Daftar perangkat ajar belum dapat dimuat.',
          )}
          action={
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              onClick={() => void listQuery.refetch()}
            >
              Coba Muat Ulang
            </Button>
          }
        />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={Calendar}
          title="Tahun ajaran aktif belum diatur"
          description="Admin sekolah belum mengaktifkan tahun ajaran. Hubungi Admin agar perangkat ajar dapat disusun."
        />
      ) : (
        <div className="space-y-5">
          {/* Kartu ringkasan status alur review (klik untuk filter cepat) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <button
              type="button"
              onClick={() =>
                onSearchStateChange({
                  ...searchState,
                  status: searchState.status === 'draft' ? 'all' : 'draft',
                  page: 1,
                })
              }
              className={getCardClasses({
                padding: 'sm',
                className: `flex items-center justify-between text-left transition-colors ${
                  searchState.status === 'draft'
                    ? 'border-primary! ring-1 ring-primary/30'
                    : 'hover:bg-base-200/40'
                }`,
              })}
            >
              <div>
                <p className="text-xs font-medium text-base-content/65">Draft</p>
                <p className="mt-1 text-2xl font-bold text-base-content tabular-nums">
                  {summary.draftCount}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-field bg-base-200 text-base-content/75">
                <FilePenLine className="h-5 w-5" aria-hidden="true" />
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onSearchStateChange({
                  ...searchState,
                  status: searchState.status === 'menunggu_review' ? 'all' : 'menunggu_review',
                  page: 1,
                })
              }
              className={getCardClasses({
                padding: 'sm',
                className: `flex items-center justify-between text-left transition-colors ${
                  searchState.status === 'menunggu_review'
                    ? 'border-warning! ring-1 ring-warning/30'
                    : 'hover:bg-base-200/40'
                }`,
              })}
            >
              <div>
                <p className="text-xs font-medium text-base-content/65">Menunggu Review</p>
                <p className="mt-1 text-2xl font-bold text-base-content tabular-nums">
                  {summary.waitingReviewCount}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-field bg-warning/15 text-warning">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onSearchStateChange({
                  ...searchState,
                  status: searchState.status === 'disetujui' ? 'all' : 'disetujui',
                  page: 1,
                })
              }
              className={getCardClasses({
                padding: 'sm',
                className: `flex items-center justify-between text-left transition-colors ${
                  searchState.status === 'disetujui'
                    ? 'border-success! ring-1 ring-success/30'
                    : 'hover:bg-base-200/40'
                }`,
              })}
            >
              <div>
                <p className="text-xs font-medium text-base-content/65">Disetujui (Terkunci)</p>
                <p className="mt-1 text-2xl font-bold text-base-content tabular-nums">
                  {summary.approvedCount}
                </p>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-field bg-success/15 text-success">
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              </div>
            </button>
          </div>

          <DataTable
            data={listQuery.data?.items ?? []}
            columns={columns}
            manualMode
            totalRows={listQuery.data?.total ?? 0}
            isLoading={listQuery.isLoading || listQuery.isFetching}
            searchState={{
              search: searchState.search,
              sortBy: searchState.sortBy,
              sortDir: searchState.sortDir,
              page: searchState.page,
              pageSize: searchState.pageSize,
            }}
            onSearchStateChange={(nextTableState) => {
              onSearchStateChange({
                ...searchState,
                ...nextTableState,
              })
            }}
            searchPlaceholder="Cari judul perangkat ajar, kelas, atau mapel..."
            emptyTitle={
              hasExtraFilters ? 'Tidak ada perangkat ajar yang cocok' : 'Belum ada perangkat ajar'
            }
            emptyDescription={
              hasExtraFilters
                ? 'Coba ubah filter jenis dokumen, status, atau penugasan untuk melihat dokumen lainnya.'
                : isTeacher
                  ? 'Mulai susun CP & ATP, Modul Ajar, Prota, atau Prosem Kurikulum Merdeka menggunakan tombol di atas.'
                  : 'Belum ada guru yang menyusun perangkat ajar pada tahun ajaran aktif.'
            }
            emptyAction={
              hasExtraFilters ? (
                <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
                  Reset Filter
                </Button>
              ) : isTeacher ? (
                <div className="flex flex-wrap justify-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    icon={BookOpen}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.PROTA)}
                  >
                    Buat Prota
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={BookOpen}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.PROSEM)}
                  >
                    Buat Prosem
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    icon={BookOpen}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.CP_ATP)}
                  >
                    Buat CP &amp; ATP
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Plus}
                    onClick={() => openCreateForm(TEACHING_DOCUMENT_TYPES.MODUL_AJAR)}
                  >
                    Buat Modul Ajar
                  </Button>
                </div>
              ) : undefined
            }
            toolbarExtra={
              <>
                <Select
                  value={searchState.type}
                  options={typeFilterOptions}
                  ariaLabel="Filter jenis perangkat ajar"
                  className="w-full sm:w-auto"
                  onChange={(value) =>
                    onSearchStateChange({
                      ...searchState,
                      type: value as TeachingDocumentSearchParams['type'],
                      page: 1,
                    })
                  }
                />

                <Select
                  value={searchState.status}
                  options={statusFilterOptions}
                  ariaLabel="Filter status review"
                  className="w-full sm:w-auto"
                  onChange={(value) =>
                    onSearchStateChange({
                      ...searchState,
                      status: value as TeachingDocumentSearchParams['status'],
                      page: 1,
                    })
                  }
                />

                {isTeacher && assignments.length > 0 ? (
                  <Select
                    value={searchState.subjectAssignmentId}
                    options={assignmentFilterOptions}
                    ariaLabel="Filter kelas dan mata pelajaran"
                    className="w-full sm:w-auto"
                    onChange={(value) =>
                      onSearchStateChange({
                        ...searchState,
                        subjectAssignmentId: value,
                        page: 1,
                      })
                    }
                  />
                ) : null}

                {isHeadmaster && teachers.length > 0 ? (
                  <Select
                    value={searchState.teacherId}
                    options={teacherFilterOptions}
                    ariaLabel="Filter guru penyusun"
                    className="w-full sm:w-auto"
                    onChange={(value) =>
                      onSearchStateChange({
                        ...searchState,
                        teacherId: value,
                        page: 1,
                      })
                    }
                  />
                ) : null}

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
              </>
            }
          />
        </div>
      )}

      <TeachingDocumentDetailModal
        documentId={detailDocumentId}
        open={Boolean(detailDocumentId)}
        role={role}
        onClose={() => setDetailDocumentId(null)}
        onEdit={(doc: TeachingDocumentDetailDto) => openEditForm(doc)}
      />
    </div>
  )
}
