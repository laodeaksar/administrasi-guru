import {
  CheckCircle2,
  ClipboardCheck,
  Eye,
  Link2,
  Lock,
  Pencil,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
import {
  ONLINE_ASSIGNMENT_STATUS,
  ONLINE_ASSIGNMENT_STATUS_LABELS,
} from '@/shared/constants/assignment'
import type { OnlineAssignmentListItemDto } from '@/shared/types/assignment'

const columnHelper = columnHelperFor<OnlineAssignmentListItemDto>()

export function formatIndonesianDateTime(iso: string | null): string {
  if (!iso) return 'Belum diatur'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Belum diatur'
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export interface AssignmentsColumnOptions {
  canManage: boolean
  showTeacherColumn: boolean
  isBusy: boolean
  onView: (item: OnlineAssignmentListItemDto) => void
  onOpenSubmissions: (item: OnlineAssignmentListItemDto) => void
  onEdit: (item: OnlineAssignmentListItemDto) => void
  onPublish: (item: OnlineAssignmentListItemDto) => void
  onUnpublish: (item: OnlineAssignmentListItemDto) => void
  onDelete: (item: OnlineAssignmentListItemDto) => void
}

// Definisi kolom tabel Daftar Tugas Online (/tugas)
export function createAssignmentsColumns({
  canManage,
  showTeacherColumn,
  isBusy,
  onView,
  onOpenSubmissions,
  onEdit,
  onPublish,
  onUnpublish,
  onDelete,
}: AssignmentsColumnOptions): DataTableColumnDef<OnlineAssignmentListItemDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('title', {
      id: 'title',
      header: 'Tugas & Kelas',
      meta: { wrap: true },
      cell: ({ row }) => {
        const item = row.original
        const isHomeroomOtherTeacher = canManage && item.canManageItem === false
        return (
          <div className="min-w-48 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-base-content">{item.title}</span>
              {isHomeroomOtherTeacher ? (
                <Badge variant="info" size="xs">
                  Wali Kelas
                </Badge>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/70">
              <span className="font-medium text-base-content/85">{item.className}</span>
              <span>•</span>
              <span>
                {item.subjectName} ({item.subjectCode})
              </span>
              {showTeacherColumn || isHomeroomOtherTeacher ? (
                <>
                  <span>•</span>
                  <span>{item.teacherName}</span>
                </>
              ) : null}
            </div>
            {item.assessmentTitle ? (
              <div className="inline-flex items-center gap-1 text-[11px] text-primary">
                <Link2 className="h-3 w-3 shrink-0" />
                <span>Terhubung ke asesmen: {item.assessmentTitle}</span>
              </div>
            ) : null}
          </div>
        )
      },
    }),
    columnHelper.display({
      id: 'questions',
      header: 'Soal & Skor',
      enableSorting: false,
      meta: { align: 'center', numeric: true },
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className="space-y-0.5 text-center">
            <div className="font-semibold text-base-content tabular-nums">
              {item.questionCount} soal
            </div>
            <div className="text-[11px] text-base-content/65 tabular-nums">
              PG {item.multipleChoiceCount} • Uraian {item.essayCount}
            </div>
            <div className="text-[11px] text-base-content/60 tabular-nums">
              Maks. {item.totalMaxScore}
            </div>
          </div>
        )
      },
    }),
    columnHelper.accessor('dueAt', {
      id: 'dueAt',
      header: 'Tenggat',
      cell: ({ row }) => {
        const item = row.original
        const isPastDue = item.dueAt ? Date.parse(item.dueAt) < Date.now() : false
        return (
          <div className="space-y-0.5 text-xs">
            <div
              className={`font-medium tabular-nums ${
                !item.dueAt
                  ? 'text-base-content/50'
                  : isPastDue
                    ? 'text-error'
                    : 'text-base-content'
              }`}
            >
              {formatIndonesianDateTime(item.dueAt)}
            </div>
            {item.openAt ? (
              <div className="text-[11px] text-base-content/60 tabular-nums">
                Buka: {formatIndonesianDateTime(item.openAt)}
              </div>
            ) : null}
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
        const isPublished = item.status === ONLINE_ASSIGNMENT_STATUS.PUBLISHED
        return (
          <div className="flex flex-col items-center gap-1">
            <Badge variant={isPublished ? 'success' : 'warning'} size="xs">
              {ONLINE_ASSIGNMENT_STATUS_LABELS[item.status]}
            </Badge>
            {item.resultPublishedAt ? (
              <Badge variant="primary" size="xs" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                <span>Hasil Terbit</span>
              </Badge>
            ) : null}
            {item.isQuestionsLocked ? (
              <Badge variant="info" size="xs" className="gap-1">
                <Lock className="h-3 w-3" />
                <span>Kumpul {item.submittedAttemptCount}</span>
              </Badge>
            ) : null}
          </div>
        )
      },
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const item = row.original
        const isDraft = item.status === ONLINE_ASSIGNMENT_STATUS.DRAFT
        const canManageRow = canManage && item.canManageItem !== false

        const actions: TableRowActionItem[] = []

        // Tombol Pengerjaan & Nilai tampil untuk tugas terbit (atau yang sudah memiliki pengerjaan)
        if (!isDraft || item.startedAttemptCount > 0) {
          actions.push({
            key: 'submissions',
            label: canManageRow ? 'Pengerjaan & Nilai' : 'Lihat Hasil',
            icon: ClipboardCheck,
            variant: canManageRow ? 'primary' : 'default',
            ariaLabel: canManageRow
              ? `Buka pengerjaan dan penilaian ${item.title}`
              : `Lihat hasil pengerjaan ${item.title}`,
            onClick: () => onOpenSubmissions(item),
          })
        }

        actions.push({
          key: 'detail',
          label: 'Detail',
          icon: Eye,
          singleButtonVariant: 'ghost',
          ariaLabel: 'Lihat detail tugas',
          onClick: () => onView(item),
        })

        if (canManageRow) {
          actions.push({
            key: 'edit',
            label: item.isQuestionsLocked ? 'Ubah Info' : 'Ubah',
            icon: Pencil,
            ariaLabel: 'Ubah tugas',
            onClick: () => onEdit(item),
          })

          if (isDraft) {
            actions.push({
              key: 'publish',
              label: 'Terbitkan',
              icon: Send,
              variant: 'primary',
              disabled: isBusy,
              ariaLabel: 'Terbitkan tugas ke kelas',
              onClick: () => onPublish(item),
            })
          } else if (!item.isQuestionsLocked) {
            actions.push({
              key: 'unpublish',
              label: 'Tarik ke Draft',
              icon: Undo2,
              disabled: isBusy,
              ariaLabel: 'Tarik tugas kembali ke Draft',
              onClick: () => onUnpublish(item),
            })
          }

          if (!item.isQuestionsLocked) {
            actions.push({
              key: 'delete',
              label: 'Hapus',
              icon: Trash2,
              variant: 'danger',
              disabled: isBusy,
              ariaLabel: 'Hapus tugas',
              onClick: () => onDelete(item),
            })
          }
        }

        return <TableRowActions actions={actions} busy={isBusy} />
      },
    }),
  ])
}
