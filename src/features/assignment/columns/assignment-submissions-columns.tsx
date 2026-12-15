import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, Eye } from 'lucide-react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
import {
  STUDENT_ATTEMPT_STATUS,
  STUDENT_ATTEMPT_STATUS_LABELS,
  type StudentAttemptStatus,
} from '@/shared/constants/assignment'
import type { AssignmentSubmissionRowDto } from '@/shared/types/assignment'
import { formatIndonesianDateTime } from './assignments-columns'

const columnHelper = columnHelperFor<AssignmentSubmissionRowDto>()

const ATTEMPT_STATUS_BADGE: Record<StudentAttemptStatus, BadgeVariant> = {
  belum_mulai: 'neutral',
  sedang_dikerjakan: 'warning',
  dikumpulkan: 'info',
  sudah_dinilai: 'success',
}

export interface AssignmentSubmissionsColumnOptions {
  canManage: boolean
  hasAssessment: boolean
  hasEssay: boolean
  questionCount: number
  totalMaxScore: number
  passingGrade: number | null
  onOpenAttempt: (row: AssignmentSubmissionRowDto) => void
}

// Definisi kolom tabel Daftar Pengerjaan & Penilaian Siswa (/tugas/$tugasId/pengerjaan)
export function createAssignmentSubmissionsColumns({
  canManage,
  hasAssessment,
  hasEssay,
  questionCount,
  totalMaxScore,
  passingGrade,
  onOpenAttempt,
}: AssignmentSubmissionsColumnOptions): DataTableColumnDef<AssignmentSubmissionRowDto>[] {
  const columns: DataTableColumnDef<AssignmentSubmissionRowDto>[] = [
    columnHelper.accessor('studentName', {
      id: 'studentName',
      header: 'Siswa',
      meta: { wrap: true },
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className="min-w-40 space-y-0.5">
            <div className="font-semibold text-base-content">{item.studentName}</div>
            <div className="text-xs text-base-content/60 tabular-nums">NISN {item.nisn}</div>
          </div>
        )
      },
    }),
    columnHelper.accessor('status', {
      id: 'status',
      header: 'Status',
      meta: { align: 'center' },
      cell: ({ row }) => {
        const item = row.original
        const isNotSubmitted =
          item.status === STUDENT_ATTEMPT_STATUS.NOT_STARTED ||
          item.status === STUDENT_ATTEMPT_STATUS.IN_PROGRESS
        return (
          <div className="flex flex-col items-center gap-1">
            <Badge variant={ATTEMPT_STATUS_BADGE[item.status]} size="xs">
              {STUDENT_ATTEMPT_STATUS_LABELS[item.status]}
            </Badge>
            {isNotSubmitted ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-base-content/55">
                <Clock className="h-3 w-3" />
                <span>Belum mengumpulkan</span>
              </span>
            ) : hasEssay ? (
              <span className="text-[11px] text-base-content/65 tabular-nums">
                Uraian: {item.gradedEssayCount}/{item.totalEssayCount} dinilai
              </span>
            ) : null}
          </div>
        )
      },
    }),
    columnHelper.accessor('submittedAt', {
      id: 'submittedAt',
      header: 'Waktu Kumpul',
      cell: ({ row }) => {
        const item = row.original
        if (!item.submittedAt) {
          return (
            <span className="text-xs text-base-content/50">
              {item.status === STUDENT_ATTEMPT_STATUS.IN_PROGRESS
                ? `Terjawab ${item.answeredCount}/${questionCount} soal`
                : 'Belum dikumpulkan'}
            </span>
          )
        }
        return (
          <div className="space-y-0.5 text-xs">
            <div className="font-medium text-base-content tabular-nums">
              {formatIndonesianDateTime(item.submittedAt)}
            </div>
            <div className="text-[11px] text-base-content/60 tabular-nums">
              Terjawab {item.answeredCount}/{questionCount} soal
            </div>
          </div>
        )
      },
    }),
    columnHelper.accessor('totalScore', {
      id: 'totalScore',
      header: 'Nilai Tugas',
      meta: { align: 'center', numeric: true },
      cell: ({ row }) => {
        const item = row.original
        if (item.totalScore === null) {
          return (
            <div className="text-center text-xs text-base-content/50">
              {item.status === STUDENT_ATTEMPT_STATUS.SUBMITTED ? 'Menunggu nilai' : '—'}
            </div>
          )
        }
        const isBelowPassing = passingGrade !== null && item.totalScore < passingGrade
        return (
          <div className="space-y-0.5 text-center">
            <div
              className={`text-sm font-bold tabular-nums ${
                isBelowPassing ? 'text-error' : 'text-success'
              }`}
            >
              {item.totalScore}
            </div>
            {item.earnedPoints !== null ? (
              <div className="text-[11px] text-base-content/60 tabular-nums">
                Poin {item.earnedPoints}/{totalMaxScore}
              </div>
            ) : null}
          </div>
        )
      },
    }),
  ]

  if (hasAssessment) {
    columns.push(
      columnHelper.display({
        id: 'syncStatus',
        header: 'Status ke Nilai',
        enableSorting: false,
        meta: { align: 'center' },
        cell: ({ row }) => {
          const item = row.original
          if (item.status !== STUDENT_ATTEMPT_STATUS.GRADED || item.totalScore === null) {
            return <span className="text-xs text-base-content/45">—</span>
          }
          if (item.isSyncedToAssessment) {
            return (
              <Badge variant="success" size="xs" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                <span>Tersinkron</span>
              </Badge>
            )
          }
          if (item.hasManualConflict) {
            return (
              <div className="flex flex-col items-center gap-0.5">
                <Badge variant="warning" size="xs" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />
                  <span>Berbeda</span>
                </Badge>
                <span className="text-[11px] text-base-content/65 tabular-nums">
                  Di Nilai: {item.existingAssessmentInitialScore}
                </span>
              </div>
            )
          }
          return (
            <Badge variant="secondary" size="xs">
              Belum Dikirim
            </Badge>
          )
        },
      }),
    )
  }

  columns.push(
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const item = row.original
        const isSubmitted =
          item.attemptId !== null &&
          (item.status === STUDENT_ATTEMPT_STATUS.SUBMITTED ||
            item.status === STUDENT_ATTEMPT_STATUS.GRADED)

        if (!isSubmitted) {
          return <span className="text-xs text-base-content/45">Menunggu siswa</span>
        }

        const needsManualGrading = canManage && hasEssay && item.status === STUDENT_ATTEMPT_STATUS.SUBMITTED
        const actions: TableRowActionItem[] = [
          {
            key: 'grade',
            label: canManage
              ? needsManualGrading
                ? 'Nilai Jawaban'
                : 'Periksa / Ubah'
              : 'Lihat Jawaban',
            icon: canManage ? ClipboardCheck : Eye,
            variant: needsManualGrading ? 'primary' : 'default',
            singleButtonVariant: needsManualGrading ? 'primary' : 'outline',
            ariaLabel: canManage
              ? `Nilai jawaban ${item.studentName}`
              : `Lihat jawaban ${item.studentName}`,
            onClick: () => onOpenAttempt(item),
          },
        ]

        return <TableRowActions actions={actions} />
      },
    }),
  )

  return columns
}
