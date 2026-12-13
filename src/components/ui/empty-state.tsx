import { Inbox, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './card'

export interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: ReactNode
  compact?: boolean
}

// Tampilan standar saat data masih kosong atau pencarian tidak menemukan hasil
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  compact = false,
}: EmptyStateProps) {
  return (
    <Card
      padding="none"
      className={`flex flex-col items-center justify-center text-center ${
        compact ? 'px-4 py-8' : 'px-6 py-12'
      }`}
    >
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-box bg-base-200 text-base-content/60">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-base-content">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-base-content/70">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </Card>
  )
}
