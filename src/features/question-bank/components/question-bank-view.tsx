import {
  BookOpen,
  ClipboardList,
  FileQuestion,
  FilterX,
  Plus,
} from 'lucide-react'
import { type ReactNode, useCallback, useMemo, useState } from 'react'
import { FormErrorAlert } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { Select } from '@/components/ui/select'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { SearchInput } from '@/components/ui/search-input'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
import { createQuestionBlueprintsColumns } from '@/features/question-bank/columns/question-blueprints-columns'
import { createQuestionItemsColumns } from '@/features/question-bank/columns/question-items-columns'
import { BlueprintDetailModal } from '@/features/question-bank/components/blueprint-detail-modal'
import { BlueprintFormModal } from '@/features/question-bank/components/blueprint-form-modal'
import { QuestionDetailModal } from '@/features/question-bank/components/question-detail-modal'
import { QuestionFormModal } from '@/features/question-bank/components/question-form-modal'
import {
  useDeleteBlueprintMutation,
  useDeleteQuestionItemMutation,
  useQuestionBankOptionsQuery,
  useQuestionBlueprintsQuery,
  useQuestionItemsQuery,
} from '@/features/question-bank/queries/question-bank-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  QUESTION_BANK_TABS,
  QUESTION_DIFFICULTY_OPTIONS,
  QUESTION_TYPE_OPTIONS,
  type QuestionBankTab,
} from '@/shared/constants/question-bank'
import { USER_ROLES, type UserRole } from '@/shared/constants/roles'
import type { QuestionBankSearchParams } from '@/shared/schemas/question-bank'
import type { TableSearchParams } from '@/shared/types/common'
import type {
  QuestionBlueprintListItemDto,
  QuestionItemDto,
} from '@/shared/types/question-bank'

export interface QuestionBankViewProps {
  role: UserRole
  searchState: QuestionBankSearchParams
  onSearchStateChange: (next: QuestionBankSearchParams) => void
  renderBlueprintExport?: (blueprintId: string) => ReactNode
}

// Tampilan utama fitur Bank Soal & Kisi-Kisi (/bank-soal) untuk Guru (kelola milik sendiri) dan Kepala Sekolah (pantau baca-saja)
export function QuestionBankView({
  role,
  searchState,
  onSearchStateChange,
  renderBlueprintExport,
}: QuestionBankViewProps) {
  const toast = useToast()
  const confirm = useConfirm()

  const optionsQuery = useQuestionBankOptionsQuery()
  const isQuestionsTab = searchState.tab === QUESTION_BANK_TABS.QUESTIONS
  const isBlueprintsTab = searchState.tab === QUESTION_BANK_TABS.BLUEPRINTS

  const questionsQuery = useQuestionItemsQuery(searchState, isQuestionsTab)
  const blueprintsQuery = useQuestionBlueprintsQuery(searchState, isBlueprintsTab)

  const deleteQuestionMutation = useDeleteQuestionItemMutation()
  const deleteBlueprintMutation = useDeleteBlueprintMutation()

  const [questionFormModal, setQuestionFormModal] = useState<{
    open: boolean
    row: QuestionItemDto | null
  }>({ open: false, row: null })
  const [questionDetailModal, setQuestionDetailModal] = useState<{
    open: boolean
    row: QuestionItemDto | null
  }>({ open: false, row: null })

  const [blueprintFormModal, setBlueprintFormModal] = useState<{
    open: boolean
    row: string | null
  }>({ open: false, row: null })
  const [blueprintDetailModal, setBlueprintDetailModal] = useState<{
    open: boolean
    row: string | null
  }>({ open: false, row: null })

  const options = optionsQuery.data
  const canManage = options?.canManage ?? role === USER_ROLES.TEACHER
  const isHeadmaster = role === USER_ROLES.HEADMASTER
  const assignments = options?.assignments ?? []
  const subjects = options?.subjects ?? []
  const teachers = options?.teachers ?? []
  const objectiveSuggestions = options?.learningObjectives ?? []
  const activeAcademicYear = options?.activeAcademicYear ?? null

  const updateSearch = (patch: Partial<QuestionBankSearchParams>) => {
    onSearchStateChange({
      ...searchState,
      ...patch,
    })
  }

  const handleTableSearchChange = (tableNext: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      search: tableNext.search,
      sortBy: tableNext.sortBy as QuestionBankSearchParams['sortBy'],
      sortDir: tableNext.sortDir,
      page: tableNext.page,
      pageSize: tableNext.pageSize,
    })
  }

  const handleTabChange = (nextTab: QuestionBankTab) => {
    onSearchStateChange({
      ...searchState,
      tab: nextTab,
      page: 1,
      sortBy: 'updatedAt',
      sortDir: 'desc',
    })
  }

  const hasActiveFilters =
    searchState.subjectId !== 'all' ||
    searchState.subjectAssignmentId !== 'all' ||
    (isQuestionsTab &&
      (searchState.difficulty !== 'all' ||
        searchState.questionType !== 'all' ||
        searchState.learningObjective.trim().length > 0)) ||
    (isHeadmaster && searchState.teacherId !== 'all')

  const handleResetFilters = () => {
    onSearchStateChange({
      ...searchState,
      subjectId: 'all',
      subjectAssignmentId: 'all',
      difficulty: 'all',
      questionType: 'all',
      learningObjective: '',
      teacherId: 'all',
      page: 1,
    })
  }

  const handleDeleteQuestion = useCallback(
    async (item: QuestionItemDto) => {
      const confirmed = await confirm({
        variant: 'danger',
        title: 'Hapus Butir Soal?',
        description:
          item.blueprintUsageCount > 0
            ? `Butir soal ini sedang terpasang pada ${item.blueprintUsageCount} kisi-kisi. Jika dihapus, soal akan ikut terlepas dari kisi-kisi tersebut.`
            : 'Butir soal yang dihapus tidak dapat dikembalikan.',
        confirmLabel: 'Ya, Hapus Soal',
      })
      if (!confirmed) return

      try {
        await deleteQuestionMutation.mutateAsync(item.id)
        toast.success('Butir soal berhasil dihapus.', 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus butir soal.'), 'Gagal')
      }
    },
    [confirm, deleteQuestionMutation, toast],
  )

  const handleDeleteBlueprint = useCallback(
    async (item: QuestionBlueprintListItemDto) => {
      const confirmed = await confirm({
        variant: 'danger',
        title: 'Hapus Kisi-Kisi?',
        description: `Kisi-kisi "${item.title}" akan dihapus. Butir soal di Bank Soal tetap tersimpan dan tidak ikut terhapus.`,
        confirmLabel: 'Ya, Hapus Kisi-Kisi',
      })
      if (!confirmed) return

      try {
        await deleteBlueprintMutation.mutateAsync(item.id)
        toast.success('Kisi-kisi berhasil dihapus.', 'Terhapus')
      } catch (err) {
        toast.error(getErrorMessage(err, 'Gagal menghapus kisi-kisi.'), 'Gagal')
      }
    },
    [confirm, deleteBlueprintMutation, toast],
  )

  const handleViewQuestion = useCallback((item: QuestionItemDto) => {
    setQuestionDetailModal({ open: true, row: item })
  }, [])

  const handleEditQuestion = useCallback((item: QuestionItemDto) => {
    setQuestionFormModal({ open: true, row: item })
  }, [])

  const handleViewBlueprint = useCallback((blueprintId: string) => {
    setBlueprintDetailModal({ open: true, row: blueprintId })
  }, [])

  const handleEditBlueprint = useCallback((blueprintId: string) => {
    setBlueprintFormModal({ open: true, row: blueprintId })
  }, [])

  const questionColumns = useMemo(
    () =>
      createQuestionItemsColumns({
        canManage,
        isHeadmaster,
        isDeleting: deleteQuestionMutation.isPending,
        onView: handleViewQuestion,
        onEdit: handleEditQuestion,
        onDelete: (item) => void handleDeleteQuestion(item),
      }),
    [
      canManage,
      deleteQuestionMutation.isPending,
      handleDeleteQuestion,
      handleEditQuestion,
      handleViewQuestion,
      isHeadmaster,
    ],
  )

  const blueprintColumns = useMemo(
    () =>
      createQuestionBlueprintsColumns({
        canManage,
        isHeadmaster,
        isDeleting: deleteBlueprintMutation.isPending,
        onView: handleViewBlueprint,
        onEdit: handleEditBlueprint,
        onDelete: (item) => void handleDeleteBlueprint(item),
      }),
    [
      canManage,
      deleteBlueprintMutation.isPending,
      handleDeleteBlueprint,
      handleEditBlueprint,
      handleViewBlueprint,
      isHeadmaster,
    ],
  )

  const headerActions = canManage ? (
    <div className="flex flex-wrap items-center gap-2">
      {isQuestionsTab ? (
        <HeaderButton
          icon={Plus}
          disabled={!activeAcademicYear || assignments.length === 0}
          onClick={() => setQuestionFormModal({ open: true, row: null })}
        >
          Tambah Butir Soal
        </HeaderButton>
      ) : (
        <HeaderButton
          icon={Plus}
          disabled={!activeAcademicYear || assignments.length === 0}
          onClick={() => setBlueprintFormModal({ open: true, row: null })}
        >
          Susun Kisi-Kisi
        </HeaderButton>
      )}
    </div>
  ) : (
    <Badge variant="info" size="md">
      Mode Pantau (Baca Saja)
    </Badge>
  )

  return (
    <div className="space-y-5">
      <PageHeader
        title="Bank Soal & Kisi-Kisi"
        description={
          canManage
            ? 'Kelola koleksi butir soal Pilihan Ganda dan Uraian beserta kunci jawaban, lalu susun kisi-kisi lengkap dengan ringkasan sebaran Tujuan Pembelajaran.'
            : 'Pantau koleksi butir soal dan kisi-kisi penilaian yang disusun oleh para guru pada tahun ajaran aktif.'
        }
        actions={headerActions}
      />

      {optionsQuery.isLoading ? (
        <LoadingState variant="card" rows={3} label="Memuat data Bank Soal..." />
      ) : optionsQuery.isError ? (
        <FormErrorAlert
          message={getErrorMessage(optionsQuery.error, 'Gagal memuat opsi Bank Soal.')}
        />
      ) : !activeAcademicYear ? (
        <EmptyState
          icon={BookOpen}
          title="Belum ada Tahun Ajaran aktif"
          description="Admin perlu mengaktifkan Tahun Ajaran terlebih dahulu sebelum fitur Bank Soal dan Kisi-Kisi dapat digunakan."
        />
      ) : canManage && assignments.length === 0 ? (
        <EmptyState
          icon={FileQuestion}
          title="Belum ada penugasan mengajar"
          description="Anda belum terdaftar pada penugasan mengajar untuk tahun ajaran aktif. Hubungi Admin sekolah untuk mengatur jadwal dan kelas yang Anda ampu."
        />
      ) : (
        <div className="space-y-4">
          {/* Pilihan Tab: Butir Soal vs Kisi-Kisi */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs<QuestionBankTab>
              ariaLabel="Bagian Bank Soal dan Kisi-Kisi"
              value={searchState.tab}
              onChange={handleTabChange}
              size="md"
              items={[
                {
                  value: QUESTION_BANK_TABS.QUESTIONS,
                  label: 'Butir Soal',
                  icon: FileQuestion,
                },
                {
                  value: QUESTION_BANK_TABS.BLUEPRINTS,
                  label: 'Kisi-Kisi',
                  icon: ClipboardList,
                },
              ]}
            />

            <span className="text-xs text-base-content/65">
              Tahun Ajaran Aktif: <strong>{activeAcademicYear.name}</strong>
            </span>
          </div>

          {/* Bar Filter Tersinkron ke URL */}
          <Card padding="sm">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <Select
                label="Mata Pelajaran"
                value={searchState.subjectId}
                onChange={(val) => updateSearch({ subjectId: val, page: 1 })}
                options={[
                  { value: 'all', label: 'Semua Mata Pelajaran' },
                  ...subjects.map((subject) => ({
                    value: subject.id,
                    label: `${subject.name} (${subject.code})`,
                  })),
                ]}
              />

              {isQuestionsTab ? (
                <>
                  <Select
                    label="Tingkat Kesulitan"
                    value={searchState.difficulty}
                    onChange={(val) =>
                      updateSearch({
                        difficulty: val as QuestionBankSearchParams['difficulty'],
                        page: 1,
                      })
                    }
                    options={[
                      { value: 'all', label: 'Semua Tingkat' },
                      ...QUESTION_DIFFICULTY_OPTIONS,
                    ]}
                  />

                  <Select
                    label="Bentuk Soal"
                    value={searchState.questionType}
                    onChange={(val) =>
                      updateSearch({
                        questionType: val as QuestionBankSearchParams['questionType'],
                        page: 1,
                      })
                    }
                    options={[
                      { value: 'all', label: 'Semua Bentuk' },
                      ...QUESTION_TYPE_OPTIONS,
                    ]}
                  />

                  <SearchInput
                    label="Tujuan Pembelajaran (TP)"
                    value={searchState.learningObjective}
                    onChange={(val) => updateSearch({ learningObjective: val, page: 1 })}
                    placeholder="Filter kode atau kata kunci TP..."
                    suggestions={objectiveSuggestions}
                  />
                </>
              ) : null}

              {isHeadmaster ? (
                <Select
                  label="Guru Pengampu"
                  value={searchState.teacherId}
                  onChange={(val) => updateSearch({ teacherId: val, page: 1 })}
                  options={[
                    { value: 'all', label: 'Semua Guru' },
                    ...teachers.map((teacher) => ({
                      value: teacher.id,
                      label: teacher.name,
                    })),
                  ]}
                />
              ) : null}
            </div>

            {hasActiveFilters ? (
              <div className="mt-3 flex justify-end border-t border-base-300/70 pt-2.5">
                <Button variant="ghost" size="xs" icon={FilterX} onClick={handleResetFilters}>
                  Reset Filter
                </Button>
              </div>
            ) : null}
          </Card>

          {/* Konten Tab Aktif */}
          {isQuestionsTab ? (
            questionsQuery.isError ? (
              <FormErrorAlert
                message={getErrorMessage(questionsQuery.error, 'Gagal memuat daftar butir soal.')}
              />
            ) : (
              <DataTable<QuestionItemDto>
                data={questionsQuery.data?.items ?? []}
                columns={questionColumns}
                searchState={searchState}
                onSearchStateChange={handleTableSearchChange}
                isLoading={questionsQuery.isLoading}
                manualMode
                totalRows={questionsQuery.data?.total ?? 0}
                searchPlaceholder="Cari isi soal, kode TP, atau kunci..."
                emptyTitle="Belum ada butir soal"
                emptyDescription={
                  canManage
                    ? 'Mulai simpan butir soal Pilihan Ganda atau Uraian Anda agar mudah dipakai kembali untuk menyusun kisi-kisi.'
                    : 'Belum ada butir soal yang disimpan oleh guru pada filter yang dipilih.'
                }
                emptyAction={
                  canManage ? (
                    <Button
                      variant="primary"
                      size="sm"
                      icon={Plus}
                      onClick={() => setQuestionFormModal({ open: true, row: null })}
                    >
                      Tambah Butir Soal Pertama
                    </Button>
                  ) : undefined
                }
              />
            )
          ) : blueprintsQuery.isError ? (
            <FormErrorAlert
              message={getErrorMessage(blueprintsQuery.error, 'Gagal memuat daftar kisi-kisi.')}
            />
          ) : (
            <DataTable<QuestionBlueprintListItemDto>
              data={blueprintsQuery.data?.items ?? []}
              columns={blueprintColumns}
              searchState={searchState}
              onSearchStateChange={handleTableSearchChange}
              isLoading={blueprintsQuery.isLoading}
              manualMode
              totalRows={blueprintsQuery.data?.total ?? 0}
              searchPlaceholder="Cari judul kisi-kisi atau asesmen..."
              emptyTitle="Belum ada kisi-kisi tersusun"
              emptyDescription={
                canManage
                  ? 'Susun kisi-kisi dari butir soal yang sudah tersimpan untuk melihat ringkasan per Tujuan Pembelajaran dan mengekspornya ke PDF/Excel.'
                  : 'Belum ada kisi-kisi penilaian yang disusun oleh guru pada filter yang dipilih.'
              }
              emptyAction={
                canManage ? (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Plus}
                    onClick={() => setBlueprintFormModal({ open: true, row: null })}
                  >
                    Susun Kisi-Kisi Pertama
                  </Button>
                ) : undefined
              }
            />
          )}
        </div>
      )}

      {/* Modal-modal Butir Soal & Kisi-Kisi */}
      {canManage ? (
        <>
          <QuestionFormModal
            open={questionFormModal.open}
            editingItem={questionFormModal.row}
            assignments={assignments}
            defaultAssignmentId={
              searchState.subjectAssignmentId !== 'all'
                ? searchState.subjectAssignmentId
                : assignments[0]?.id
            }
            onClose={() => setQuestionFormModal({ open: false, row: null })}
          />

          <BlueprintFormModal
            open={blueprintFormModal.open}
            editingBlueprintId={blueprintFormModal.row}
            assignments={assignments}
            defaultAssignmentId={
              searchState.subjectAssignmentId !== 'all'
                ? searchState.subjectAssignmentId
                : assignments[0]?.id
            }
            onClose={() => setBlueprintFormModal({ open: false, row: null })}
          />
        </>
      ) : null}

      <QuestionDetailModal
        open={questionDetailModal.open}
        item={questionDetailModal.row}
        onClose={() => setQuestionDetailModal({ open: false, row: null })}
      />

      <BlueprintDetailModal
        open={blueprintDetailModal.open}
        blueprintId={blueprintDetailModal.row}
        onClose={() => setBlueprintDetailModal({ open: false, row: null })}
        renderExportActions={renderBlueprintExport}
      />
    </div>
  )
}
