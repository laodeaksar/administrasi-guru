import {
  AlertCircle,
  BookOpen,
  FolderOpen,
  HardDrive,
  Link2,
  Plus,
  RefreshCw,
  RotateCcw,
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
import { useToast } from '@/components/ui/toast'
import { createMaterialColumns } from '@/features/material/columns/material-columns'
import {
  useDeleteMaterialMutation,
  useMaterialOptionsQuery,
  useTeachingMaterialsQuery,
} from '@/features/material/queries/material-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  ALLOWED_MATERIAL_ACCEPT_ATTR,
  ALLOWED_MATERIAL_FILE_EXTENSIONS,
  ALLOWED_MATERIAL_FORMAT_SUMMARY,
  MATERIAL_STORAGE_PROVIDER_LABELS,
  MATERIAL_TYPE_OPTIONS,
  MAX_MATERIAL_FILE_SIZE_BYTES,
  MAX_MATERIAL_FILE_SIZE_LABEL,
  UPLOAD_FORMAT_GROUP_KEYS,
} from '@/shared/constants/material'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { TeachingMaterialSearchParams } from '@/shared/schemas/material'
import type { MaterialStorageInfoDto, TeachingMaterialDto } from '@/shared/types/material'
import { MaterialModal } from './material-modal'

export interface MaterialsViewProps {
  role: UserRole
  searchState: TeachingMaterialSearchParams
  onSearchStateChange: (next: TeachingMaterialSearchParams) => void
}

const DEFAULT_STORAGE_INFO: MaterialStorageInfoDto = {
  activeProvider: 'none',
  fileUploadEnabled: false,
  disabledByAdmin: false,
  maxFileSizeBytes: MAX_MATERIAL_FILE_SIZE_BYTES,
  maxFileSizeLabel: MAX_MATERIAL_FILE_SIZE_LABEL,
  allowedFormatGroups: [...UPLOAD_FORMAT_GROUP_KEYS],
  allowedExtensions: [...ALLOWED_MATERIAL_FILE_EXTENSIONS],
  allowedAcceptAttr: ALLOWED_MATERIAL_ACCEPT_ATTR,
  allowedFormatsLabel: ALLOWED_MATERIAL_FORMAT_SUMMARY,
}

// Halaman utama Bank Materi Ajar (/bank-materi)
export function MaterialsView({
  role,
  searchState,
  onSearchStateChange,
}: MaterialsViewProps) {
  const confirm = useConfirm()
  const toast = useToast()

  const isTeacher = role === USER_ROLES.TEACHER

  const optionsQuery = useMaterialOptionsQuery()
  const listQuery = useTeachingMaterialsQuery(searchState)
  const deleteMutation = useDeleteMaterialMutation()

  const [formModal, setFormModal] = useState<{
    open: boolean
    row: TeachingMaterialDto | null
  }>({ open: false, row: null })

  const subjects = optionsQuery.data?.subjects ?? []
  const storageInfo =
    listQuery.data?.storageInfo ?? optionsQuery.data?.storageInfo ?? DEFAULT_STORAGE_INFO

  const hasExtraFilters =
    searchState.type !== 'all' ||
    searchState.subjectId !== 'all' ||
    (isTeacher && searchState.ownerFilter !== 'all')

  const handleOpenCreate = useCallback(() => {
    setFormModal({ open: true, row: null })
  }, [])

  const handleOpenEdit = useCallback((item: TeachingMaterialDto) => {
    setFormModal({ open: true, row: item })
  }, [])

  const handleDelete = useCallback(
    async (item: TeachingMaterialDto) => {
      const confirmed = await confirm({
        variant: 'danger',
        title: 'Hapus Materi Ajar?',
        description: `Materi "${item.title}" pada mata pelajaran ${item.subjectName} akan dihapus permanen dari Bank Materi.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
      })
      if (!confirmed) return

      try {
        const result = await deleteMutation.mutateAsync(item.id)
        toast.success(result.message, 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus materi ajar.'), 'Gagal')
      }
    },
    [confirm, deleteMutation, toast],
  )

  const resetFilters = () => {
    onSearchStateChange({
      ...searchState,
      type: 'all',
      subjectId: 'all',
      ownerFilter: 'all',
      page: 1,
    })
  }

  const columns = useMemo(
    () =>
      createMaterialColumns({
        canManageOwn: isTeacher,
        isDeleting: deleteMutation.isPending,
        onEdit: handleOpenEdit,
        onDelete: (item) => void handleDelete(item),
      }),
    [deleteMutation.isPending, handleDelete, handleOpenEdit, isTeacher],
  )

  const pageDescription =
    role === USER_ROLES.TEACHER
      ? 'Simpan dan kelola presentasi, modul PDF, tautan video, dan LKPD untuk pembelajaran kelas.'
      : role === USER_ROLES.HEADMASTER
        ? 'Pantau seluruh materi ajar yang dibagikan para guru (hanya baca).'
        : 'Akses dan unduh materi ajar, modul PDF, video pembelajaran, serta LKPD dari guru.'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bank Materi Ajar"
        description={pageDescription}
        actions={
          isTeacher ? (
            <HeaderButton
              variant="primary"
              icon={Plus}
              onClick={handleOpenCreate}
              disabled={subjects.length === 0}
            >
              Tambah Materi
            </HeaderButton>
          ) : undefined
        }
      />

      {/* Info ringkas mode penyimpanan untuk Guru */}
      {isTeacher && optionsQuery.isSuccess ? (
        <Card
          padding="sm"
          className="flex flex-col gap-2 text-xs text-base-content/80 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge variant="info" size="sm" icon={Link2}>
              Tautan Online: Aktif
            </Badge>
            <Badge
              variant={storageInfo.fileUploadEnabled ? 'success' : 'neutral'}
              size="sm"
              icon={HardDrive}
            >
              {storageInfo.disabledByAdmin
                ? 'Unggah File: Nonaktif'
                : storageInfo.fileUploadEnabled
                  ? 'Unggah File: Aktif'
                  : 'Unggah File: Belum Aktif'}
            </Badge>
          </div>
          <p className="min-w-0 leading-relaxed text-base-content/65">
            {storageInfo.disabledByAdmin
              ? 'Dinonaktifkan Admin (file lama tetap dapat diunduh).'
              : storageInfo.fileUploadEnabled
                ? `${MATERIAL_STORAGE_PROVIDER_LABELS[storageInfo.activeProvider]} · Format: ${storageInfo.allowedFormatsLabel} · Maks ${storageInfo.maxFileSizeLabel}`
                : 'Hanya Tautan Online (penyimpanan file belum diaktifkan).'}
          </p>
        </Card>
      ) : null}

      {optionsQuery.isLoading && !listQuery.data ? (
        <LoadingState
          variant="table"
          rows={5}
          columns={5}
          label="Memuat daftar materi ajar..."
        />
      ) : listQuery.isError ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat Bank Materi Ajar"
          description={getErrorMessage(
            listQuery.error,
            'Daftar materi ajar belum dapat dimuat.',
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
      ) : isTeacher && optionsQuery.isSuccess && subjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Mata pelajaran belum tersedia"
          description="Admin sekolah belum menambahkan daftar mata pelajaran. Hubungi Admin sekolah sebelum mengunggah materi ajar."
        />
      ) : (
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
          searchPlaceholder="Cari judul, keterangan, nama file, mapel, atau guru..."
          emptyTitle={
            hasExtraFilters || searchState.search.trim()
              ? 'Tidak ada materi yang cocok'
              : 'Belum ada materi ajar'
          }
          emptyDescription={
            hasExtraFilters || searchState.search.trim()
              ? 'Coba ubah filter jenis materi, mata pelajaran, atau kata kunci pencarian.'
              : isTeacher
                ? 'Mulai tambahkan tautan video, presentasi, modul PDF, atau LKPD melalui tombol di atas.'
                : 'Belum ada materi ajar yang dibagikan oleh guru saat ini.'
          }
          emptyAction={
            hasExtraFilters ? (
              <Button variant="outline" size="sm" icon={RotateCcw} onClick={resetFilters}>
                Reset Filter
              </Button>
            ) : isTeacher && subjects.length > 0 ? (
              <Button variant="primary" size="sm" icon={FolderOpen} onClick={handleOpenCreate}>
                Tambah Materi Pertama
              </Button>
            ) : undefined
          }
          toolbarExtra={
            <>
              {/* Filter jenis materi */}
              <Select
                fullWidth={false}
                value={searchState.type}
                onChange={(nextType) =>
                  onSearchStateChange({
                    ...searchState,
                    type: nextType as TeachingMaterialSearchParams['type'],
                    page: 1,
                  })
                }
                ariaLabel="Filter jenis materi"
                options={[
                  { value: 'all', label: 'Semua Jenis' },
                  ...MATERIAL_TYPE_OPTIONS,
                ]}
              />

              {/* Filter mata pelajaran */}
              <Select
                fullWidth={false}
                value={searchState.subjectId}
                onChange={(nextSubjectId) =>
                  onSearchStateChange({
                    ...searchState,
                    subjectId: nextSubjectId,
                    page: 1,
                  })
                }
                ariaLabel="Filter mata pelajaran"
                selectClassName="max-w-56"
                options={[
                  { value: 'all', label: 'Semua Mata Pelajaran' },
                  ...subjects.map((subject) => ({
                    value: subject.id,
                    label: subject.label,
                  })),
                ]}
              />

              {/* Filter kepemilikan khusus Guru */}
              {isTeacher ? (
                <Select
                  fullWidth={false}
                  value={searchState.ownerFilter}
                  onChange={(nextOwnerFilter) =>
                    onSearchStateChange({
                      ...searchState,
                      ownerFilter: nextOwnerFilter,
                      page: 1,
                    })
                  }
                  ariaLabel="Filter kepemilikan materi"
                  options={[
                    { value: 'all', label: 'Semua Guru' },
                    { value: 'mine', label: 'Materi Saya' },
                  ]}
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
      )}

      {isTeacher ? (
        <MaterialModal
          open={formModal.open}
          initialData={formModal.row}
          subjects={subjects}
          storageInfo={storageInfo}
          defaultSubjectId={searchState.subjectId !== 'all' ? searchState.subjectId : undefined}
          onClose={() => setFormModal({ open: false, row: null })}
        />
      ) : null}
    </div>
  )
}
