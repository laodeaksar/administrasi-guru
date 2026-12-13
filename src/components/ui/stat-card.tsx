import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './card'
import type { CardTone } from './card-styles'

export type StatValueTone = 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info'
export type StatIconTone = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'muted'
export type StatCardSize = 'sm' | 'md'

export interface StatCardProps {
  label: ReactNode
  value: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  iconTone?: StatIconTone
  valueTone?: StatValueTone
  tone?: CardTone
  size?: StatCardSize
  as?: 'div' | 'section' | 'article'
  className?: string
  children?: ReactNode
}

const VALUE_TONE_CLASSES: Record<StatValueTone, string> = {
  default: 'text-base-content',
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  info: 'text-info',
}

const ICON_TONE_CLASSES: Record<StatIconTone, string> = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  info: 'text-info',
  muted: 'text-base-content/60',
}

// Kartu ringkasan angka reusable di atas Card untuk dasbor, rekap presensi, kalender, supervisi, dan analisis soal
export function StatCard({
  label,
  value,
  description,
  icon: Icon,
  iconTone = 'primary',
  valueTone = 'default',
  tone = 'default',
  size = 'sm',
  as = 'div',
  className = '',
  children,
}: StatCardProps) {
  const isMedium = size === 'md'

  return (
    <Card as={as} padding={isMedium ? 'md' : 'sm'} tone={tone} className={className}>
      <div
        className={`flex items-center justify-between gap-2 font-medium text-base-content/70 ${
          isMedium ? 'text-sm' : 'text-xs'
        }`}
      >
        <span>{label}</span>
        {Icon ? (
          <Icon
            className={`shrink-0 ${isMedium ? 'h-5 w-5' : 'h-4 w-4'} ${ICON_TONE_CLASSES[iconTone]}`}
            aria-hidden="true"
          />
        ) : null}
      </div>

      <p
        className={`mt-1.5 font-semibold tabular-nums ${
          isMedium ? 'mt-2 text-3xl' : 'text-2xl font-bold'
        } ${VALUE_TONE_CLASSES[valueTone]}`}
      >
        {value}
      </p>

      {description ? (
        <div className="mt-1 text-xs text-base-content/65">{description}</div>
      ) : null}

      {children}
    </Card>
  )
}
