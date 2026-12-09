import {
  AlertCircle,
  BookOpen,
  ClipboardList,
  Eye,
  FileQuestion,
  FilterX,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { columnHelperFor, DataTable } from '@/components/ui/data-table'
import { EmptyState } from '@/components/ui/empty-state'
import { HeaderButton } from '@/components/ui/header-button'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { Tabs } from '@/components/ui/tabs'
import { useToast } from '@/components/ui/toast'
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
  QUESTION_DIFFICULTY_LABELS,
  QUESTION_DIFFICULTY_OPTIONS,
  QUESTION_TYPE_LABELS,
  QUESTION_TYPE_OPTIONS,
  type QuestionBankTab,
  type QuestionDifficulty,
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

const questionColumnHelper = columnHelperFor<QuestionItemDto>()
const blueprintColumnHelper = columnHelperFor<QuestionBlueprintListItemDto>()

function getDifficultyVariant(difficulty: QuestionDifficulty): 'success' | 'warning' | 'error' {
  if (difficulty === 'mudah') return 'success'
  if (difficulty === 'sedang') return 'warning'
  return 'error'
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

  const [questionModalOpen, setQuestionModalOpen] = useState(false)
  const [editingQuestion, setEditingQuestion] = useState<QuestionItemDto | null>(null)
  const [detailQuestion, setDetailQuestion] = useState<QuestionItemDto | null>(null)

  const [blueprintModalOpen, setBlueprintModalOpen] = useState(false)
  const [editingBlueprintId, setEditingBlueprintId] = useState<string | null>(null)
  const [detailBlueprintId, setDetailBlueprintId] = useState<string | null>(null)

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

  const handleDeleteQuestion = async (item: QuestionItemDto) => {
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
  }

  const handleDeleteBlueprint = async (item: QuestionBlueprintListItemDto) => {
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
  }

  const questionColumns = useMemo(
    () =>
      questionColumnHelper.columns([
        questionColumnHelper.display({
          id: 'questionSummary',
          header: 'Butir Soal & Mapel',
          enableSorting: false,
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="min-w-[220px] max-w-md space-y-1">
                <p className="line-clamp-2 font-medium text-base-content">{item.questionText}</p>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/65">
                  <span className="font-medium text-base-content/80">
                    Kelas {item.className} · {item.subjectName}
                  </span>
                  {isHeadmaster ? <span>· {item.teacherName}</span> : null}
                  {item.teachingDocumentTitle ? (
                    <Badge variant="info" size="xs" icon={Link2}>
                      CP/ATP
                    </Badge>
                  ) : null}
                </div>
              </div>
            )
          },
        }),
        questionColumnHelper.accessor('learningObjective', {
          id: 'learningObjective',
          header: 'Tujuan Pembelajaran',
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="min-w-[180px] max-w-xs text-xs text-base-content/85">
                {item.learningObjectiveCode ? (
                  <span className="mr-1 font-semibold text-primary">
                    [{item.learningObjectiveCode}]
                  </span>
                ) : null}
                <span className="line-clamp-2">{item.learningObjective}</span>
              </div>
            )
          },
        }),
        questionColumnHelper.accessor('questionType', {
          id: 'questionType',
          header: 'Bentuk',
          meta: { align: 'center' },
          cell: ({ getValue }) => (
            <Badge variant="neutral" size="xs">
              {QUESTION_TYPE_LABELS[getValue()]}
            </Badge>
          ),
        }),
        questionColumnHelper.accessor('difficulty', {
          id: 'difficulty',
          header: 'Kesulitan',
          meta: { align: 'center' },
          cell: ({ getValue }) => (
            <Badge variant={getDifficultyVariant(getValue())} size="xs">
              {QUESTION_DIFFICULTY_LABELS[getValue()]}
            </Badge>
          ),
        }),
        questionColumnHelper.accessor('blueprintUsageCount', {
          id: 'blueprintUsageCount',
          header: 'Kisi-Kisi',
          enableSorting: false,
          meta: { align: 'center', numeric: true },
          cell: ({ getValue }) => {
            const count = getValue()
            return count > 0 ? (
              <Badge variant="info" size="xs" className="tabular-nums">
                {count}
              </Badge>
            ) : (
              <span className="text-xs text-base-content/45">0</span>
            )
          },
        }),
        questionColumnHelper.display({
          id: 'actions',
          header: 'Aksi',
          meta: { align: 'right' },
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="flex items-center justify-end gap-1">
                <Button
                  variant="ghost"
                  size="xs"
                  icon={Eye}
                  onClick={() => setDetailQuestion(item)}
                  aria-label="Lihat detail butir soal"
                >
                  <span className="hidden sm:inline">Detail</span>
                </Button>
                {canManage ? (
                  <>
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Pencil}
                      onClick={() => {
                        setEditingQuestion(item)
                        setQuestionModalOpen(true)
                      }}
                      aria-label="Ubah butir soal"
                    >
                      <span className="hidden md:inline">Ubah</span>
                    </Button>
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Trash2}
                      onClick={() => void handleDeleteQuestion(item)}
                      className="text-base-content/70 hover:text-error"
                      aria-label="Hapus butir soal"
                    />
                  </>
                ) : null}
              </div>
            )
          },
        }),
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canManage, isHeadmaster],
  )

  const blueprintColumns = useMemo(
    () =>
      blueprintColumnHelper.columns([
        blueprintColumnHelper.display({
          id: 'title',
          header: 'Judul Kisi-Kisi',
          enableSorting: false,
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="min-w-[200px] max-w-md space-y-1">
                <p className="font-semibold text-base-content">{item.title}</p>
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/65">
                  {item.assessmentLabel ? (
                    <Badge variant="primary" size="xs">
                      {item.assessmentLabel}
                    </Badge>
                  ) : null}
                  <span>
                    Kelas {item.className} · {item.subjectName}
                  </span>
                  {isHeadmaster ? <span>· {item.teacherName}</span> : null}
                </div>
              </div>
            )
          },
        }),
        blueprintColumnHelper.display({
          id: 'counts',
          header: 'Soal & TP',
          enableSorting: false,
          meta: { align: 'center', numeric: true },
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="flex flex-col items-center gap-0.5 text-xs tabular-nums">
                <span className="font-semibold text-base-content">{item.questionCount} soal</span>
                <span className="text-base-content/65">
                  {item.objectiveCount} TP · Bobot {item.totalScoreWeight}
                </span>
              </div>
            )
          },
        }),
        blueprintColumnHelper.display({
          id: 'difficultyBreakdown',
          header: 'Sebaran Kesulitan',
          enableSorting: false,
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="flex flex-wrap items-center gap-1">
                <Badge variant="success" size="xs" className="tabular-nums">
                  M: {item.easyCount}
                </Badge>
                <Badge variant="warning" size="xs" className="tabular-nums">
                  S: {item.mediumCount}
                </Badge>
                <Badge variant="error" size="xs" className="tabular-nums">
                  Su: {item.hardCount}
                </Badge>
              </div>
            )
          },
        }),
        blueprintColumnHelper.display({
          id: 'actions',
          header: 'Aksi',
          meta: { align: 'right' },
          cell: ({ row }) => {
            const item = row.original
            return (
              <div className="flex items-center justify-end gap-1">
                <Button
                  variant="outline"
                  size="xs"
                  icon={Eye}
                  onClick={() => setDetailBlueprintId(item.id)}
                >
                  Lihat &amp; Ekspor
                </Button>
                {canManage ? (
                  <>
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Pencil}
                      onClick={() => {
                        setEditingBlueprintId(item.id)
                        setBlueprintModalOpen(true)
                      }}
                      aria-label="Ubah kisi-kisi"
                    />
                    <Button
                      variant="ghost"
                      size="xs"
                      icon={Trash2}
                      onClick={() => void handleDeleteBlueprint(item)}
                      className="text-base-content/70 hover:text-error"
                      aria-label="Hapus kisi-kisi"
                    />
                  </>
                ) : null}
              </div>
            )
          },
        }),
      ]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canManage, isHeadmaster],
  )

  const headerActions = canManage ? (
    <div className="flex flex-wrap items-center gap-2">
      {isQuestionsTab ? (
        <HeaderButton
          icon={Plus}
          disabled={!activeAcademicYear || assignments.length === 0}
          onClick={() => {
            setEditingQuestion(null)
            setQuestionModalOpen(true)
          }}
        >
          Tambah Butir Soal
        </HeaderButton>
      ) : (
        <HeaderButton
          icon={Plus}
          disabled={!activeAcademicYear || assignments.length === 0}
          onClick={() => {
            setEditingBlueprintId(null)
            setBlueprintModalOpen(true)
          }}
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
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-box border border-error/30 bg-error/10 p-4 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{getErrorMessage(optionsQuery.error, 'Gagal memuat opsi Bank Soal.')}</span>
        </div>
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
          <div className="rounded-box border border-base-300 bg-base-100 p-3.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1">
                <span className="block text-xs font-medium text-base-content/75">Mata Pelajaran</span>
                <select
                  value={searchState.subjectId}
                  onChange={(e) => updateSearch({ subjectId: e.target.value, page: 1 })}
                  className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                >
                  <option value="all">Semua Mata Pelajaran</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {subject.name} ({subject.code})
                    </option>
                  ))}
                </select>
              </label>

              {isQuestionsTab ? (
                <>
                  <label className="space-y-1">
                    <span className="block text-xs font-medium text-base-content/75">
                      Tingkat Kesulitan
                    </span>
                    <select
                      value={searchState.difficulty}
                      onChange={(e) =>
                        updateSearch({
                          difficulty: e.target.value as QuestionBankSearchParams['difficulty'],
                          page: 1,
                        })
                      }
                      className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                    >
                      <option value="all">Semua Tingkat</option>
                      {QUESTION_DIFFICULTY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="block text-xs font-medium text-base-content/75">Bentuk Soal</span>
                    <select
                      value={searchState.questionType}
                      onChange={(e) =>
                        updateSearch({
                          questionType: e.target.value as QuestionBankSearchParams['questionType'],
                          page: 1,
                        })
                      }
                      className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                    >
                      <option value="all">Semua Bentuk</option>
                      {QUESTION_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="block text-xs font-medium text-base-content/75">
                      Tujuan Pembelajaran (TP)
                    </span>
                    <input
                      type="text"
                      list="tp-filter-suggestions"
                      value={searchState.learningObjective}
                      onChange={(e) => updateSearch({ learningObjective: e.target.value, page: 1 })}
                      placeholder="Filter kode atau kata kunci TP..."
                      className="input input-bordered input-sm min-h-10 w-full bg-base-100"
                    />
                    {objectiveSuggestions.length > 0 ? (
                      <datalist id="tp-filter-suggestions">
                        {objectiveSuggestions.map((tp) => (
                          <option key={tp} value={tp} />
                        ))}
                      </datalist>
                    ) : null}
                  </label>
                </>
              ) : null}

              {isHeadmaster ? (
                <label className="space-y-1">
                  <span className="block text-xs font-medium text-base-content/75">Guru Pengampu</span>
                  <select
                    value={searchState.teacherId}
                    onChange={(e) => updateSearch({ teacherId: e.target.value, page: 1 })}
                    className="select select-bordered select-sm min-h-10 w-full bg-base-100"
                  >
                    <option value="all">Semua Guru</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
            </div>

            {hasActiveFilters ? (
              <div className="mt-3 flex justify-end border-t border-base-300/70 pt-2.5">
                <Button variant="ghost" size="xs" icon={FilterX} onClick={handleResetFilters}>
                  Reset Filter
                </Button>
              </div>
            ) : null}
          </div>

          {/* Konten Tab Aktif */}
          {isQuestionsTab ? (
            questionsQuery.isError ? (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-box border border-error/30 bg-error/10 p-4 text-sm text-error"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{getErrorMessage(questionsQuery.error, 'Gagal memuat daftar butir soal.')}</span>
              </div>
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
                      onClick={() => {
                        setEditingQuestion(null)
                        setQuestionModalOpen(true)
                      }}
                    >
                      Tambah Butir Soal Pertama
                    </Button>
                  ) : undefined
                }
              />
            )
          ) : blueprintsQuery.isError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-box border border-error/30 bg-error/10 p-4 text-sm text-error"
            >
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{getErrorMessage(blueprintsQuery.error, 'Gagal memuat daftar kisi-kisi.')}</span>
            </div>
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
                    onClick={() => {
                      setEditingBlueprintId(null)
                      setBlueprintModalOpen(true)
                    }}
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
            open={questionModalOpen}
            editingItem={editingQuestion}
            assignments={assignments}
            defaultAssignmentId={
              searchState.subjectAssignmentId !== 'all'
                ? searchState.subjectAssignmentId
                : assignments[0]?.id
            }
            onClose={() => {
              setQuestionModalOpen(false)
              setEditingQuestion(null)
            }}
          />

          <BlueprintFormModal
            open={blueprintModalOpen}
            editingBlueprintId={editingBlueprintId}
            assignments={assignments}
            defaultAssignmentId={
              searchState.subjectAssignmentId !== 'all'
                ? searchState.subjectAssignmentId
                : assignments[0]?.id
            }
            onClose={() => {
              setBlueprintModalOpen(false)
              setEditingBlueprintId(null)
            }}
          />
        </>
      ) : null}

      <QuestionDetailModal item={detailQuestion} onClose={() => setDetailQuestion(null)} />

      <BlueprintDetailModal
        blueprintId={detailBlueprintId}
        onClose={() => setDetailBlueprintId(null)}
        renderExportActions={renderBlueprintExport}
      />
    </div>
  )
}
