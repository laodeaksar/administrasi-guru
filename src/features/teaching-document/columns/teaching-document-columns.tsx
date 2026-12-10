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
import { Button } from '@/components/ui/button'
import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import { SubjectLabel } from '@/components/ui/subject-code-badge'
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
        return (
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <Button
              variant={isHeadmaster && item.status === 'menunggu_review' ? 'primary' : 'outline'}
              size="xs"
              icon={Eye}
              onClick={() => onView(item)}
            >
              {isHeadmaster && item.status === 'menunggu_review' ? 'Review' : 'Lihat'}
            </Button>

            {item.canEdit ? (
              <Button variant="ghost" size="xs" icon={Pencil} onClick={() => onEdit(item)}>
                Ubah
              </Button>
            ) : null}

            {item.canSubmit ? (
              <Button
                variant="primary"
                size="xs"
                icon={Send}
                onClick={() => onSubmitForReview(item)}
              >
                Ajukan
              </Button>
            ) : null}

            {item.canRecall ? (
              <Button
                variant="outline"
                size="xs"
                icon={RotateCcw}
                onClick={() => onRecallToDraft(item)}
              >
                Tarik Draft
              </Button>
            ) : null}

            {item.canDelete ? (
              <Button
                variant="ghost"
                size="xs"
                icon={Trash2}
                className="text-error hover:bg-error/10 hover:text-error"
                onClick={() => onDelete(item)}
                aria-label={`Hapus ${item.title}`}
              >
                Hapus
              </Button>
            ) : null}
          </div>
        )
      },
    }),
  )

  return columns
}
