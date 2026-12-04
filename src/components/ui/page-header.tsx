import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'

export interface PageHeaderProps {
  title: string
  description?: string
  actions?: ReactNode
  onBack?: () => void
  backLabel?: string
}

// Kepala halaman standar yang wajib dipakai di setiap halaman fitur
export function PageHeader({
  title,
  description,
  actions,
  onBack,
  backLabel = 'Kembali',
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-base-300 pb-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="mb-1 inline-flex items-center gap-1.5 text-sm font-medium text-base-content/70 transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
        ) : null}
        <h1 className="text-xl font-bold tracking-tight text-base-content sm:text-2xl">
          {title}
        </h1>
        {description ? (
          <p className="text-sm text-base-content/70">{description}</p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>
      ) : null}
    </div>
  )
}
