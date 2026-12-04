import { useForm } from '@tanstack/react-form'
import { useNavigate } from '@tanstack/react-router'
import { AlertCircle, Layers, Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { DateField, NumberField, SelectField, SubmitButton, TextField } from '@/components/form'
import { Modal } from '@/components/ui/modal'
import { useToast } from '@/components/ui/toast'
import {
  useCreateAssessmentMutation,
  useUpdateAssessmentMutation,
} from '@/features/assessment/queries/assessment-queries'
import { getErrorMessage } from '@/lib/api-error'
import { ASSESSMENT_TYPE_LABELS } from '@/shared/constants/academic'
import { saveAssessmentSchema } from '@/shared/schemas/assessment'
import type {
  AssessmentAssignmentOptionDto,
  AssessmentCategoryDto,
  AssessmentListItemDto,
  GradingRuleSummaryDto,
} from '@/shared/types/assessment'
import { getTodayIsoDate } from '../utils/assessment-format'

export interface AssessmentFormModalProps {
  open: boolean
  onClose: () => void
  editingAssessment: AssessmentListItemDto | null
  defaultAssignmentId?: string
  assignments: AssessmentAssignmentOptionDto[]
  categories: AssessmentCategoryDto[]
  gradingRule: GradingRuleSummaryDto
  currentHref: string
  onCreated?: (assessmentId: string) => void
}

// Modal untuk membuat atau mengubah satu sesi asesmen (tugas, kuis, STS, SAS)
export function AssessmentFormModal({
  open,
  onClose,
  editingAssessment,
  defaultAssignmentId,
  assignments,
  categories,
  gradingRule,
  currentHref,
  onCreated,
}: AssessmentFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={editingAssessment ? 'Ubah Asesmen' : 'Buat Asesmen Baru'}
      description={
        editingAssessment
          ? 'Perbarui judul, tanggal, kategori, atau batas ketercapaian asesmen.'
          : 'Pilih kelas, mata pelajaran, dan kategori penilaian, lalu lanjutkan menginput nilai siswa.'
      }
    >
      {open ? (
        <AssessmentFormModalContent
          key={editingAssessment?.id ?? `new-${defaultAssignmentId ?? ''}`}
          onClose={onClose}
          editingAssessment={editingAssessment}
          defaultAssignmentId={defaultAssignmentId}
          assignments={assignments}
          categories={categories}
          gradingRule={gradingRule}
          currentHref={currentHref}
          onCreated={onCreated}
        />
      ) : null}
    </Modal>
  )
}

function AssessmentFormModalContent({
  onClose,
  editingAssessment,
  defaultAssignmentId,
  assignments,
  categories,
  gradingRule,
  currentHref,
  onCreated,
}: Omit<AssessmentFormModalProps, 'open'>) {
  const navigate = useNavigate()
  const toast = useToast()
  const createMutation = useCreateAssessmentMutation()
  const updateMutation = useUpdateAssessmentMutation()
  const [serverError, setServerError] = useState<string | null>(null)

  const initialAssignmentId =
    editingAssessment?.subjectAssignmentId ??
    (defaultAssignmentId && defaultAssignmentId !== 'all'
      ? defaultAssignmentId
      : assignments[0]?.id ?? '')

  const initialCategories = useMemo(
    () => categories.filter((cat) => cat.subjectAssignmentId === initialAssignmentId),
    [categories, initialAssignmentId],
  )

  const assignmentOptions = useMemo(
    () =>
      assignments.map((item) => ({
        value: item.id,
        label: item.label,
      })),
    [assignments],
  )

  const form = useForm({
    defaultValues: {
      subjectAssignmentId: initialAssignmentId,
      categoryId: editingAssessment?.categoryId ?? initialCategories[0]?.id ?? '',
      title: editingAssessment?.title ?? '',
      date: editingAssessment?.date ?? getTodayIsoDate(),
      passingThreshold:
        editingAssessment?.passingThreshold ??
        gradingRule.passingGrade ??
        ('' as number | ''),
    },
    validators: {
      onSubmit: ({ value }) => {
        const parsed = saveAssessmentSchema.safeParse(value)
        if (!parsed.success) {
          const fields: Record<string, string> = {}
          for (const issue of parsed.error.issues) {
            const key = String(issue.path[0] ?? '')
            if (key && !fields[key]) {
              fields[key] = issue.message
            }
          }
          return { fields }
        }

        if (
          parsed.data.passingThreshold !== null &&
          gradingRule.minScore !== null &&
          gradingRule.maxScore !== null &&
          (parsed.data.passingThreshold < gradingRule.minScore ||
            parsed.data.passingThreshold > gradingRule.maxScore)
        ) {
          return {
            fields: {
              passingThreshold: `Batas ketercapaian harus di antara ${gradingRule.minScore} dan ${gradingRule.maxScore}`,
            },
          }
        }

        return undefined
      },
    },
    onSubmit: async ({ value }) => {
      setServerError(null)
      const parsed = saveAssessmentSchema.safeParse(value)
      if (!parsed.success) return

      try {
        if (editingAssessment) {
          const result = await updateMutation.mutateAsync({
            id: editingAssessment.id,
            payload: parsed.data,
          })
          toast.success(result.message, 'Diperbarui')
          onClose()
        } else {
          const result = await createMutation.mutateAsync(parsed.data)
          toast.success(result.message, 'Asesmen Dibuat')
          onClose()
          onCreated?.(result.id)
        }
      } catch (err) {
        const message = getErrorMessage(err, 'Gagal menyimpan data asesmen.')
        setServerError(message)
        toast.error(message, 'Gagal')
      }
    },
  })

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        event.stopPropagation()
        void form.handleSubmit()
      }}
      className="space-y-4"
      noValidate
    >
      {serverError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <form.Subscribe
        selector={(state) => ({
          hasSubmitted: state.submissionAttempts > 0,
          selectedAssignmentId: state.values.subjectAssignmentId,
        })}
      >
        {({ hasSubmitted, selectedAssignmentId }) => {
          const availableCategories = categories.filter(
            (cat) => cat.subjectAssignmentId === selectedAssignmentId,
          )
          const categoryOptions = availableCategories.map((cat) => ({
            value: cat.id,
            label: `${cat.name} (${ASSESSMENT_TYPE_LABELS[cat.type]} · ${cat.weight}%)`,
          }))

          return (
            <>
              <form.Field name="subjectAssignmentId">
                {(field) => (
                  <SelectField
                    field={{
                      name: field.name,
                      state: field.state,
                      handleBlur: field.handleBlur,
                      handleChange: (nextVal) => {
                        field.handleChange(nextVal)
                        const firstCat = categories.find(
                          (cat) => cat.subjectAssignmentId === nextVal,
                        )
                        form.setFieldValue('categoryId', firstCat?.id ?? '')
                      },
                    }}
                    label="Kelas & Mata Pelajaran"
                    options={assignmentOptions}
                    placeholder="Pilih kelas dan mata pelajaran..."
                    required
                    disabled={Boolean(editingAssessment)}
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              {selectedAssignmentId && availableCategories.length === 0 ? (
                <div className="rounded-field border border-warning/40 bg-warning/10 p-3.5 text-sm text-base-content">
                  <p className="font-semibold text-warning">
                    Kategori penilaian belum diatur untuk penugasan ini
                  </p>
                  <p className="mt-1 text-xs text-base-content/75">
                    Atur dulu kategori penilaian (Formatif/Sumatif) dengan total bobot 100% sebelum
                    membuat asesmen.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                      void navigate({
                        to: '/pengaturan/kategori-penilaian',
                        search: {
                          assignmentId: selectedAssignmentId,
                          redirect: currentHref,
                        },
                      })
                    }}
                    className="btn btn-outline btn-xs mt-2.5 min-h-8 gap-1.5 border-base-300 bg-base-100 text-base-content"
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Atur Kategori &amp; Bobot</span>
                  </button>
                </div>
              ) : (
                <form.Field name="categoryId">
                  {(field) => (
                    <SelectField
                      field={field}
                      label="Kategori Penilaian"
                      options={categoryOptions}
                      placeholder="Pilih kategori penilaian..."
                      required
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>
              )}

              <form.Field name="title">
                {(field) => (
                  <TextField
                    field={field}
                    label="Judul Asesmen"
                    placeholder="Contoh: Ulangan Harian Bab 1 / Tugas Praktik 1"
                    required
                    showErrorAlways={hasSubmitted}
                  />
                )}
              </form.Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <form.Field name="date">
                  {(field) => (
                    <DateField
                      field={field}
                      label="Tanggal Asesmen"
                      required
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>

                <form.Field name="passingThreshold">
                  {(field) => (
                    <NumberField
                      field={field}
                      label="Batas Ketercapaian (Opsional)"
                      placeholder={
                        gradingRule.passingGrade !== null
                          ? `Bawaan sekolah: ${gradingRule.passingGrade}`
                          : 'Contoh: 75'
                      }
                      helperText={
                        gradingRule.minScore !== null && gradingRule.maxScore !== null
                          ? `Rentang ${gradingRule.minScore}–${gradingRule.maxScore}. Kosongkan untuk memakai batas ketuntasan sekolah.`
                          : undefined
                      }
                      min={gradingRule.minScore ?? 0}
                      max={gradingRule.maxScore ?? 1000}
                      step="any"
                      showErrorAlways={hasSubmitted}
                    />
                  )}
                </form.Field>
              </div>
            </>
          )
        }}
      </form.Subscribe>

      <div className="flex flex-col-reverse gap-2 border-t border-base-300 pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onClose}
          disabled={isPending}
          className="btn btn-outline min-h-10 border-base-300 text-base-content"
        >
          Batal
        </button>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <SubmitButton
              isSubmitting={isSubmitting || isPending}
              loadingLabel="Menyimpan..."
              icon={Save}
            >
              {editingAssessment ? 'Simpan Perubahan' : 'Buat Asesmen'}
            </SubmitButton>
          )}
        </form.Subscribe>
      </div>
    </form>
  )
}
