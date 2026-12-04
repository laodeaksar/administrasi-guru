import { useNavigate } from '@tanstack/react-router'
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Plus,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react'
import { type FormEvent, useMemo, useState } from 'react'
import { SubmitButton } from '@/components/form'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/ui/empty-state'
import { LoadingState } from '@/components/ui/loading-state'
import { PageHeader } from '@/components/ui/page-header'
import { useToast } from '@/components/ui/toast'
import {
  useAssessmentCategoriesQuery,
  useSaveAssessmentCategoriesMutation,
} from '@/features/assessment/queries/assessment-queries'
import { useConfirm } from '@/hooks/use-confirm'
import { getErrorMessage } from '@/lib/api-error'
import {
  ASSESSMENT_TYPE_OPTIONS,
  ASSESSMENT_TYPES,
  type AssessmentType,
} from '@/shared/constants/academic'
import {
  type AssessmentCategorySearchParams,
  calculateCategoryWeightTotal,
  isTotalWeightExact100,
  saveAssessmentCategoriesSchema,
} from '@/shared/schemas/assessment'
import type {
  AssessmentAssignmentOptionDto,
  AssessmentCategoryDto,
} from '@/shared/types/assessment'
import { sanitizeRedirectPath } from '@/shared/types/auth'

export interface AssessmentCategoriesViewProps {
  searchState: AssessmentCategorySearchParams
  onSearchStateChange: (next: AssessmentCategorySearchParams) => void
}

interface EditableCategoryRow {
  clientKey: string
  id: string | null
  name: string
  type: AssessmentType
  weight: string
  assessmentCount: number
}

let clientKeyCounter = 0
function nextClientKey(): string {
  clientKeyCounter += 1
  return `cat-${clientKeyCounter}`
}

// Halaman Pengaturan Kategori & Bobot Penilaian (/pengaturan/kategori-penilaian) khusus Guru & Wali Kelas
// Total seluruh bobot per penugasan mengajar wajib tepat 100% (diperiksa di layar dan di server)
export function AssessmentCategoriesView({
  searchState,
  onSearchStateChange,
}: AssessmentCategoriesViewProps) {
  const navigate = useNavigate()
  const backTarget = sanitizeRedirectPath(searchState.redirect, '/pengaturan')
  const categoriesQuery = useAssessmentCategoriesQuery(searchState.assignmentId)

  const data = categoriesQuery.data
  const activeAcademicYear = data?.activeAcademicYear ?? null
  const assignments = data?.assignments ?? []
  const selectedAssignment = data?.selectedAssignment ?? null

  const handleBack = () => {
    void navigate({ href: backTarget })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kategori & Bobot Penilaian"
        description="Atur komponen penilaian (formatif dan sumatif) beserta bobot persennya untuk setiap kelas dan mata pelajaran yang Anda ampu."
        onBack={handleBack}
        actions={
          activeAcademicYear ? (
            <Badge variant="primary" size="md" icon={Calendar}>
              {activeAcademicYear.name} · Semester{' '}
              {activeAcademicYear.semester === 'ganjil' ? 'Ganjil' : 'Genap'}
            </Badge>
          ) : undefined
        }
      />

      {categoriesQuery.isLoading ? (
        <LoadingState variant="form" rows={5} label="Memuat kategori penilaian Anda..." />
      ) : categoriesQuery.isError || !data ? (
        <EmptyState
          icon={AlertCircle}
          title="Gagal memuat kategori penilaian"
          description={getErrorMessage(
            categoriesQuery.error,
            'Data kategori penilaian belum dapat diambil.',
          )}
          action={
            <button
              type="button"
              onClick={() => void categoriesQuery.refetch()}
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
          description="Admin sekolah belum mengaktifkan tahun ajaran. Hubungi Admin agar kategori penilaian dapat diatur."
        />
      ) : assignments.length === 0 || !selectedAssignment ? (
        <EmptyState
          icon={BookOpen}
          title="Belum ada penugasan mengajar"
          description="Anda belum memiliki penugasan mengajar pada tahun ajaran aktif. Hubungi Admin sekolah untuk menambahkan penugasan Anda."
        />
      ) : (
        <div className="space-y-5">
          {/* Pemilih Kelas & Mata Pelajaran yang diampu */}
          <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full sm:max-w-md">
                <label
                  htmlFor="category-assignment-select"
                  className="mb-1.5 block text-sm font-medium text-base-content"
                >
                  Pilih Kelas &amp; Mata Pelajaran
                </label>
                <select
                  id="category-assignment-select"
                  value={selectedAssignment.id}
                  onChange={(event) =>
                    onSearchStateChange({
                      ...searchState,
                      assignmentId: event.target.value,
                    })
                  }
                  className="select min-h-11 w-full border-base-300 bg-base-100 text-base-content sm:min-h-10"
                >
                  {assignments.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.label} — {item.isWeightComplete ? 'Lengkap 100%' : `Bobot ${item.totalWeight}%`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-base-content/70">
                <span>Status bobot penugasan ini:</span>
                <Badge
                  variant={selectedAssignment.isWeightComplete ? 'success' : 'warning'}
                  size="sm"
                >
                  {selectedAssignment.isWeightComplete
                    ? 'Sudah 100%'
                    : `${selectedAssignment.totalWeight}% (belum 100%)`}
                </Badge>
              </div>
            </div>
          </section>

          <CategoryEditorForm
            key={`${selectedAssignment.id}-${data.categories.map((c) => `${c.id}:${c.weight}`).join('|')}`}
            assignment={selectedAssignment}
            initialCategories={data.categories}
            backTarget={backTarget}
          />
        </div>
      )}
    </div>
  )
}

function CategoryEditorForm({
  assignment,
  initialCategories,
  backTarget,
}: {
  assignment: AssessmentAssignmentOptionDto
  initialCategories: AssessmentCategoryDto[]
  backTarget: string
}) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const saveMutation = useSaveAssessmentCategoriesMutation()

  const [rows, setRows] = useState<EditableCategoryRow[]>(() => {
    if (initialCategories.length > 0) {
      return initialCategories.map((cat) => ({
        clientKey: cat.id,
        id: cat.id,
        name: cat.name,
        type: cat.type,
        weight: String(cat.weight),
        assessmentCount: cat.assessmentCount,
      }))
    }
    // Baris awal kosong siap diisi guru (tanpa nilai bawaan tersembunyi di server)
    return [
      {
        clientKey: nextClientKey(),
        id: null,
        name: '',
        type: ASSESSMENT_TYPES.FORMATIVE,
        weight: '',
        assessmentCount: 0,
      },
      {
        clientKey: nextClientKey(),
        id: null,
        name: '',
        type: ASSESSMENT_TYPES.SUMMATIVE,
        weight: '',
        assessmentCount: 0,
      },
    ]
  })

  const [formError, setFormError] = useState<string | null>(null)
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({})

  const numericWeights = useMemo(
    () =>
      rows.map((row) => {
        const parsed = Number(row.weight)
        return row.weight.trim() !== '' && Number.isFinite(parsed) ? parsed : 0
      }),
    [rows],
  )

  const totalWeight = useMemo(
    () => calculateCategoryWeightTotal(numericWeights),
    [numericWeights],
  )
  const isWeightValid = useMemo(() => isTotalWeightExact100(numericWeights), [numericWeights])
  const remainingWeight = Number((100 - totalWeight).toFixed(2))

  const handleAddRow = () => {
    setFormError(null)
    setRows((prev) => [
      ...prev,
      {
        clientKey: nextClientKey(),
        id: null,
        name: '',
        type: ASSESSMENT_TYPES.FORMATIVE,
        weight: remainingWeight > 0 ? String(remainingWeight) : '',
        assessmentCount: 0,
      },
    ])
  }

  const handleUpdateRow = (
    clientKey: string,
    patch: Partial<Pick<EditableCategoryRow, 'name' | 'type' | 'weight'>>,
  ) => {
    setFormError(null)
    setRowErrors({})
    setRows((prev) =>
      prev.map((row) => (row.clientKey === clientKey ? { ...row, ...patch } : row)),
    )
  }

  const handleRemoveRow = async (row: EditableCategoryRow) => {
    if (rows.length <= 1) {
      toast.error('Minimal harus ada satu kategori penilaian.', 'Tidak Dapat Dihapus')
      return
    }

    if (row.assessmentCount > 0) {
      toast.error(
        `Kategori "${row.name}" masih memiliki ${row.assessmentCount} asesmen. Hapus asesmen terkait terlebih dahulu.`,
        'Kategori Sedang Dipakai',
      )
      return
    }

    if (row.id || row.name.trim()) {
      const ok = await confirm({
        title: 'Hapus Kategori Penilaian?',
        description: `Kategori "${row.name || 'tanpa nama'}" akan dihapus dari daftar bobot. Pastikan total bobot kategori tersisa tetap 100% sebelum disimpan.`,
        confirmLabel: 'Ya, Hapus',
        cancelLabel: 'Batal',
        variant: 'danger',
      })
      if (!ok) return
    }

    setFormError(null)
    setRowErrors({})
    setRows((prev) => prev.filter((item) => item.clientKey !== row.clientKey))
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    setRowErrors({})

    const candidatePayload = {
      subjectAssignmentId: assignment.id,
      categories: rows.map((row) => ({
        id: row.id ?? undefined,
        name: row.name,
        type: row.type,
        weight: row.weight === '' ? Number.NaN : Number(row.weight),
      })),
    }

    const parsed = saveAssessmentCategoriesSchema.safeParse(candidatePayload)
    if (!parsed.success) {
      const nextRowErrors: Record<number, string> = {}
      let generalMessage: string | null = null

      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'categories' && typeof issue.path[1] === 'number') {
          const rowIndex = issue.path[1]
          if (!nextRowErrors[rowIndex]) {
            nextRowErrors[rowIndex] = issue.message
          }
        } else if (!generalMessage) {
          generalMessage = issue.message
        }
      }

      setRowErrors(nextRowErrors)
      setFormError(
        generalMessage ??
          Object.values(nextRowErrors)[0] ??
          'Periksa kembali isian kategori dan bobot penilaian.',
      )
      toast.error(
        generalMessage ?? 'Total bobot wajib 100% dan semua kolom harus diisi benar.',
        'Validasi Gagal',
      )
      return
    }

    try {
      const result = await saveMutation.mutateAsync(parsed.data)
      toast.success(result.message, 'Tersimpan')
      await navigate({ href: backTarget, replace: true })
    } catch (err) {
      const message = getErrorMessage(err, 'Gagal menyimpan kategori penilaian.')
      setFormError(message)
      toast.error(message, 'Gagal Menyimpan')
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-5" noValidate>
      {/* Indikator real-time total bobot (wajib 100%) */}
      <div
        role="status"
        className={`flex flex-col gap-2 rounded-box border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
          isWeightValid
            ? 'border-success/35 bg-success/10 text-success'
            : 'border-warning/40 bg-warning/10 text-warning'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {isWeightValid ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <div className="text-sm">
            <p className="font-semibold">
              Total Bobot Saat Ini: <span className="tabular-nums">{totalWeight}%</span> / 100%
            </p>
            <p className="text-xs opacity-90">
              {isWeightValid
                ? 'Total bobot sudah tepat 100% dan siap disimpan.'
                : remainingWeight > 0
                  ? `Kurang ${remainingWeight}% lagi agar total bobot tepat 100%.`
                  : `Kelebihan ${Math.abs(remainingWeight)}% — kurangi bobot agar total tepat 100%.`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          className="btn btn-outline btn-sm min-h-9 gap-1.5 border-base-300 bg-base-100 text-base-content"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Kategori</span>
        </button>
      </div>

      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-4 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {/* Daftar baris kategori penilaian */}
      <section className="rounded-box border border-base-300 bg-base-100 p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2 border-b border-base-300 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-base-content">
              Daftar Kategori · {assignment.label}
            </h2>
            <p className="mt-0.5 text-xs text-base-content/65">
              Contoh kategori: Tugas Harian (Formatif 30%), Sumatif Tengah Semester (30%), Sumatif
              Akhir Semester (40%).
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {rows.map((row, index) => {
            const errorText = rowErrors[index]
            return (
              <div
                key={row.clientKey}
                className={`rounded-field border p-3.5 ${
                  errorText ? 'border-error/50 bg-error/5' : 'border-base-300 bg-base-100'
                }`}
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-12 md:items-end">
                  <div className="md:col-span-5">
                    <label
                      htmlFor={`cat-name-${row.clientKey}`}
                      className="mb-1 block text-xs font-medium text-base-content/80"
                    >
                      Nama Kategori <span className="text-error">*</span>
                    </label>
                    <input
                      id={`cat-name-${row.clientKey}`}
                      type="text"
                      value={row.name}
                      onChange={(event) =>
                        handleUpdateRow(row.clientKey, { name: event.target.value })
                      }
                      placeholder="Contoh: Tugas Harian / Kuis / SAS"
                      maxLength={100}
                      className="input min-h-10 w-full border-base-300 bg-base-100 text-sm text-base-content"
                    />
                  </div>

                  <div className="md:col-span-4">
                    <label
                      htmlFor={`cat-type-${row.clientKey}`}
                      className="mb-1 block text-xs font-medium text-base-content/80"
                    >
                      Jenis Penilaian <span className="text-error">*</span>
                    </label>
                    <select
                      id={`cat-type-${row.clientKey}`}
                      value={row.type}
                      onChange={(event) =>
                        handleUpdateRow(row.clientKey, {
                          type: event.target.value as AssessmentType,
                        })
                      }
                      className="select min-h-10 w-full border-base-300 bg-base-100 text-sm text-base-content"
                    >
                      {ASSESSMENT_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <label
                      htmlFor={`cat-weight-${row.clientKey}`}
                      className="mb-1 block text-xs font-medium text-base-content/80"
                    >
                      Bobot (%) <span className="text-error">*</span>
                    </label>
                    <input
                      id={`cat-weight-${row.clientKey}`}
                      type="number"
                      inputMode="decimal"
                      min={0.01}
                      max={100}
                      step="any"
                      value={row.weight}
                      onChange={(event) =>
                        handleUpdateRow(row.clientKey, { weight: event.target.value })
                      }
                      placeholder="0"
                      className="input min-h-10 w-full border-base-300 bg-base-100 text-sm tabular-nums text-base-content"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 md:col-span-1 md:justify-end">
                    {row.assessmentCount > 0 ? (
                      <Badge variant="neutral" size="xs" title="Jumlah asesmen memakai kategori ini">
                        {row.assessmentCount} asesmen
                      </Badge>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void handleRemoveRow(row)}
                      disabled={rows.length <= 1 || row.assessmentCount > 0}
                      title={
                        row.assessmentCount > 0
                          ? 'Tidak dapat dihapus karena masih memiliki asesmen'
                          : 'Hapus kategori'
                      }
                      aria-label={`Hapus kategori ${row.name || index + 1}`}
                      className="btn btn-ghost btn-sm btn-square min-h-10 text-error hover:bg-error/10 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {errorText ? (
                  <p className="mt-2 text-xs font-medium text-error">{errorText}</p>
                ) : null}
              </div>
            )
          })}
        </div>
      </section>

      {/* Tombol aksi simpan & batal */}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => void navigate({ href: backTarget })}
          disabled={saveMutation.isPending}
          className="btn btn-outline min-h-11 border-base-300 text-base-content sm:min-h-10"
        >
          Batal
        </button>

        <SubmitButton
          isSubmitting={saveMutation.isPending}
          loadingLabel="Menyimpan kategori..."
          icon={Save}
        >
          Simpan Kategori &amp; Bobot
        </SubmitButton>
      </div>
    </form>
  )
}
