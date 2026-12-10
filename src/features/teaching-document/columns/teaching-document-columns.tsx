import {
  CheckCircle2,
  Clock,
  Eye,
  FilePenLine,
  Lock,
  Paperclip,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
} from 'lucide-react'
import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
import { type TableRowActionItem, TableRowActions } from '@/components/ui/table-row-actions'
import { formatDate } from '@/lib/format'
import {
  TEACHING_DOCUMENT_STATUS_LABELS,
  TEACHING_DOCUMENT_TYPE_LABELS,
  type TeachingDocumentStatus,
  type TeachingDocumentType,
} from '@/shared/constants/teaching-document'
import type { TeachingDocumentListItemDto } from '@/shared/types/teaching-document'

const columnHelper = columnHelperFor<TeachingDocumentListItemDto>()

export const TEACHING_DOCUMENT_STATUS_BADGE: Record<TeachingDocumentStatus, BadgeVariant> = {
  draft: 'neutral',
  menunggu_review: 'warning',
  disetujui: 'success',
}

export const TEACHING_DOCUMENT_TYPE_BADGE: Record<TeachingDocumentType, BadgeVariant> = {
  cp_atp: 'info',
  modul_ajar: 'primary',
  prota: 'neutral',
  prosem: 'neutral',
  lkpd: 'neutral',
}

function formatUpdatedDateTime(isoString: string): string {
  return formatDate(isoString, 'medium')
}

export interface CreateTeachingDocumentColumnsParams {
  showTeacherColumn: boolean
  isHeadmaster: boolean
  onView: (item: TeachingDocumentListItemDto) => void
  onEdit: (item: TeachingDocumentListItemDto) => void
  onSubmitForReview: (item: TeachingDocumentListItemDto) => void
  onRecallToDraft: (item: TeachingDocumentListItemDto) => void
  onDelete: (item: TeachingDocumentListItemDto) => void
}

// Definisi kolom tabel Perangkat Ajar memakai TanStack React Table v9
export function createTeachingDocumentColumns({
  showTeacherColumn,
  isHeadmaster,
  onView,
  onEdit,
  onSubmitForReview,
  onRecallToDraft,
  onDelete,
}: CreateTeachingDocumentColumnsParams): DataTableColumnDef<TeachingDocumentListItemDto>[] {
  const columns: DataTableColumnDef<TeachingDocumentListItemDto>[] = [
    columnHelper.accessor('title', {
      id: 'title',
      header: 'Dokumen & Penugasan',
      enableSorting: true,
      meta: { wrap: true },
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className="min-w-[200px] space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onView(item)}
                className="text-left font-medium text-base-content hover:text-primary hover:underline"
              >
                {item.title}
              </button>
              {item.attachment ? (
                <span
                  className="inline-flex items-center gap-1 text-xs text-base-content/65"
                  title={`Lampiran: ${item.attachment.fileName}`}
                >
                  <Paperclip className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-base-content/70">
              <span>{item.className}</span>
              <span aria-hidden="true">·</span>
              <SubjectLabel
                code={item.subjectCode}
                name={item.subjectName}
                nameClassName="font-medium text-base-content/80"
              />
            </div>
            {item.reviewNotes ? (
              <p className="line-clamp-1 text-xs text-base-content/65">
                Catatan review: {item.reviewNotes}
              </p>
            ) : null}
          </div>
        )
      },
    }),
    columnHelper.accessor('type', {
      id: 'type',
      header: 'Jenis',
      enableSorting: true,
      cell: ({ row }) => {
        const item = row.original
        return (
          <Badge variant={TEACHING_DOCUMENT_TYPE_BADGE[item.type]} size="sm">
            {TEACHING_DOCUMENT_TYPE_LABELS[item.type]}
          </Badge>
        )
      },
    }),
  ]

  if (showTeacherColumn) {
    columns.push(
      columnHelper.accessor('teacherName', {
        id: 'teacherName',
        header: 'Guru Penyusun',
        enableSorting: true,
        cell: ({ row }) => (
          <span className="text-sm font-medium text-base-content">{row.original.teacherName}</span>
        ),
      }),
    )
  }

  columns.push(
    columnHelper.accessor('status', {
      id: 'status',
      header: 'Status Review',
      enableSorting: true,
      cell: ({ row }) => {
        const item = row.original
        const statusIcon =
          item.status === 'disetujui'
            ? CheckCircle2
            : item.status === 'menunggu_review'
              ? Clock
              : FilePenLine
        return (
          <div className="space-y-1">
            <Badge variant={TEACHING_DOCUMENT_STATUS_BADGE[item.status]} size="sm" icon={statusIcon}>
              {TEACHING_DOCUMENT_STATUS_LABELS[item.status]}
            </Badge>
            {item.status === 'disetujui' ? (
              <p className="flex items-center gap-1 text-[11px] text-base-content/60">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Terkunci</span>
              </p>
            ) : null}
          </div>
        )
      },
    }),
    columnHelper.accessor('updatedAt', {
      id: 'updatedAt',
      header: 'Diperbarui',
      enableSorting: true,
      cell: ({ row }) => (
        <span className="text-xs text-base-content/75 tabular-nums">
          {formatUpdatedDateTime(row.original.updatedAt)}
        </span>
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      meta: { align: 'right' },
      cell: ({ row }) => {
        const item = row.original
        const isPendingReviewForHeadmaster = isHeadmaster && item.status === 'menunggu_review'
        const actions: TableRowActionItem[] = [
          {
            key: 'view',
            label: isPendingReviewForHeadmaster ? 'Review' : 'Lihat',
            icon: Eye,
            variant: isPendingReviewForHeadmaster ? 'primary' : 'default',
            singleButtonVariant: isPendingReviewForHeadmaster ? 'primary' : 'outline',
            onClick: () => onView(item),
          },
        ]

        if (item.canEdit) {
          actions.push({
            key: 'edit',
            label: 'Ubah',
            icon: Pencil,
            onClick: () => onEdit(item),
          })
        }

        if (item.canSubmit) {
          actions.push({
            key: 'submit',
            label: 'Ajukan',
            icon: Send,
            variant: 'primary',
            onClick: () => onSubmitForReview(item),
          })
        }

        if (item.canRecall) {
          actions.push({
            key: 'recall',
            label: 'Tarik Draft',
            icon: RotateCcw,
            onClick: () => onRecallToDraft(item),
          })
        }

        if (item.canDelete) {
          actions.push({
            key: 'delete',
            label: 'Hapus',
            icon: Trash2,
            variant: 'danger',
            ariaLabel: `Hapus ${item.title}`,
            onClick: () => onDelete(item),
          })
        }

        return (
          <TableRowActions actions={actions} menuLabel={`Aksi perangkat ajar ${item.title}`} />
        )
      },
    }),
  )

  return columns
}
