import {
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Pencil,
  Presentation,
  Trash2,
  Video,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/format'
import {
  formatMaterialFileSize,
  MATERIAL_SOURCE_TYPES,
  MATERIAL_TYPE_LABELS,
  MATERIAL_TYPES,
  type TeachingMaterialType,
} from '@/shared/constants/material'
import { sanitizeExternalHttpUrl } from '@/shared/schemas/material'
import type { TeachingMaterialDto } from '@/shared/types/material'

export function MaterialTypeBadge({ type }: { type: TeachingMaterialType }) {
  switch (type) {
    case MATERIAL_TYPES.PRESENTATION:
      return (
        <Badge variant="primary" size="sm" icon={Presentation}>
          {MATERIAL_TYPE_LABELS.presentasi}
        </Badge>
      )
    case MATERIAL_TYPES.PDF_MODULE:
      return (
        <Badge variant="secondary" size="sm" icon={FileText}>
          {MATERIAL_TYPE_LABELS.modul_pdf}
        </Badge>
      )
    case MATERIAL_TYPES.VIDEO_LINK:
      return (
        <Badge variant="info" size="sm" icon={Video}>
          {MATERIAL_TYPE_LABELS.tautan_video}
        </Badge>
      )
    case MATERIAL_TYPES.WORKSHEET:
    default:
      return (
        <Badge variant="accent" size="sm" icon={ClipboardList}>
          {MATERIAL_TYPE_LABELS.lkpd}
        </Badge>
      )
  }
}

export function MaterialTitleCell({ item }: { item: TeachingMaterialDto }) {
  return (
    <div className="max-w-md min-w-0 space-y-1">
      <p className="font-medium text-base-content">{item.title}</p>
      {item.description ? (
        <p className="line-clamp-2 text-xs text-base-content/70">{item.description}</p>
      ) : null}
      <p className="text-[11px] text-base-content/55 tabular-nums">
        Diperbarui {formatDate(item.updatedAt, 'medium')}
      </p>
    </div>
  )
}

export function MaterialSubjectCell({ item }: { item: TeachingMaterialDto }) {
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-sm font-medium text-base-content">{item.subjectName}</p>
      <Badge variant="neutral" size="xs">
        {item.subjectCode}
      </Badge>
    </div>
  )
}

export function MaterialSourceCell({ item }: { item: TeachingMaterialDto }) {
  if (item.sourceType === MATERIAL_SOURCE_TYPES.LINK) {
    const safeUrl = sanitizeExternalHttpUrl(item.externalUrl)
    return (
      <div className="min-w-0 space-y-1">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-info">
          <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Tautan Online</span>
        </div>
        {safeUrl ? (
          <p className="max-w-[220px] truncate text-xs text-base-content/65" title={safeUrl}>
            {safeUrl}
          </p>
        ) : null}
      </div>
    )
  }

  const sizeLabel = formatMaterialFileSize(item.fileSizeBytes)
  return (
    <div className="min-w-0 space-y-1">
      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-success">
        <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>File Unggahan</span>
      </div>
      <p
        className="max-w-[220px] truncate text-xs text-base-content/75"
        title={item.fileName ?? undefined}
      >
        {item.fileName ?? 'Lampiran materi'}
        {sizeLabel ? ` (${sizeLabel})` : ''}
      </p>
    </div>
  )
}

export function MaterialOwnerCell({ item }: { item: TeachingMaterialDto }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <span className="text-sm text-base-content">{item.teacherName}</span>
      {item.isOwner ? (
        <Badge variant="success" size="xs">
          Milik Saya
        </Badge>
      ) : null}
    </div>
  )
}

export interface MaterialActionsCellProps {
  item: TeachingMaterialDto
  canManageOwn: boolean
  isDeleting: boolean
  onEdit: (item: TeachingMaterialDto) => void
  onDelete: (item: TeachingMaterialDto) => void
}

export function MaterialActionsCell({
  item,
  canManageOwn,
  isDeleting,
  onEdit,
  onDelete,
}: MaterialActionsCellProps) {
  const safeExternalUrl =
    item.sourceType === MATERIAL_SOURCE_TYPES.LINK
      ? sanitizeExternalHttpUrl(item.externalUrl)
      : null

  return (
    <div className="flex items-center justify-end gap-1">
      {safeExternalUrl ? (
        <a
          href={safeExternalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost btn-xs gap-1 font-medium text-primary hover:bg-primary/10"
          title="Buka tautan materi di tab baru"
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Buka</span>
        </a>
      ) : null}

      {item.sourceType === MATERIAL_SOURCE_TYPES.FILE ? (
        <a
          href={`/api/bank-materi/${item.id}/unduh`}
          className="btn btn-ghost btn-xs gap-1 font-medium text-primary hover:bg-primary/10"
          title="Unduh file materi"
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Unduh</span>
        </a>
      ) : null}

      {canManageOwn && item.isOwner ? (
        <>
          <Button
            variant="ghost"
            size="xs"
            shape="square"
            icon={Pencil}
            onClick={() => onEdit(item)}
            aria-label={`Ubah materi ${item.title}`}
            title="Ubah materi"
          />
          <Button
            variant="ghost"
            size="xs"
            shape="square"
            icon={Trash2}
            disabled={isDeleting}
            onClick={() => onDelete(item)}
            aria-label={`Hapus materi ${item.title}`}
            title="Hapus materi"
            className="text-error hover:bg-error/10 hover:text-error"
          />
        </>
      ) : null}
    </div>
  )
}
