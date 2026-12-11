import { columnHelperFor, type DataTableColumnDef } from '@/components/ui/data-table'
import {
  SupervisionDocumentActionsCell,
  SupervisionDocumentDateCell,
  SupervisionDocumentNotesCell,
  SupervisionDocumentStatusCell,
  SupervisionDocumentSummaryCell,
  SupervisionDocumentTeacherCell,
} from '@/features/supervision/components/cells/supervision-document-cells'
import type { SupervisionDocumentQueueItemDto } from '@/shared/types/supervision'

const columnHelper = columnHelperFor<SupervisionDocumentQueueItemDto>()

export interface SupervisionDocumentsColumnOptions {
  canReview: boolean
  onReview: (documentId: string) => void
}

// Definisi kolom tabel Antrean Review Perangkat Ajar pada fitur Supervisi Digital
export function createSupervisionDocumentsColumns({
  canReview,
  onReview,
}: SupervisionDocumentsColumnOptions): DataTableColumnDef<SupervisionDocumentQueueItemDto>[] {
  return columnHelper.columns([
    columnHelper.accessor('title', {
      header: 'Perangkat Ajar',
      enableSorting: false,
      meta: { wrap: true },
      cell: ({ row }) => (
        <SupervisionDocumentSummaryCell
          type={row.original.type}
          title={row.original.title}
          className={row.original.className}
          subjectCode={row.original.subjectCode}
          subjectName={row.original.subjectName}
        />
      ),
    }),
    columnHelper.accessor('teacherName', {
      header: 'Guru',
      enableSorting: true,
      cell: ({ row }) => (
        <SupervisionDocumentTeacherCell
          teacherName={row.original.teacherName}
          teacherNip={row.original.teacherNip}
        />
      ),
    }),
    columnHelper.display({
      id: 'status',
      header: 'Status',
      enableSorting: false,
      cell: ({ row }) => (
        <SupervisionDocumentStatusCell
          status={row.original.status}
          reviewHistoryCount={row.original.reviewHistoryCount}
        />
      ),
    }),
    columnHelper.accessor('submittedAt', {
      header: 'Diajukan / Diperbarui',
      enableSorting: true,
      cell: ({ row }) => (
        <SupervisionDocumentDateCell
          submittedAt={row.original.submittedAt}
          updatedAt={row.original.updatedAt}
        />
      ),
    }),
    columnHelper.display({
      id: 'notes',
      header: 'Catatan Terakhir',
      enableSorting: false,
      cell: ({ row }) => <SupervisionDocumentNotesCell reviewNotes={row.original.reviewNotes} />,
    }),
    columnHelper.display({
      id: 'actions',
      header: 'Aksi',
      enableSorting: false,
      cell: ({ row }) => (
        <SupervisionDocumentActionsCell
          documentId={row.original.id}
          status={row.original.status}
          canReview={canReview}
          onReview={onReview}
        />
      ),
    }),
  ])
}
