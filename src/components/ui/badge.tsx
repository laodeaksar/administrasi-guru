import type { LucideIcon } from 'lucide-react'
import type { HTMLAttributes, ReactNode } from 'react'

export type BadgeVariant =
  | 'neutral'
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'info'
  | 'success'
  | 'warning'
  | 'error'

export type BadgeSize = 'xs' | 'sm' | 'md' | 'lg'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  size?: BadgeSize
  icon?: LucideIcon
  // Jika true, teks panjang dapat membungkus ke beberapa baris alih-alih dipotong elipsis
  wrap?: boolean
  children: ReactNode
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'badge-neutral',
  primary: 'badge-primary',
  secondary: 'badge-secondary',
  accent: 'badge-accent',
  info: 'badge-info',
  success: 'badge-success',
  warning: 'badge-warning',
  error: 'badge-error',
}

const SIZE_CLASSES: Record<BadgeSize, string> = {
  xs: 'badge-xs',
  sm: 'badge-sm',
  md: 'badge-md',
  lg: 'badge-lg',
}

const ICON_SIZE_CLASSES: Record<BadgeSize, string> = {
  xs: 'h-3 w-3',
  sm: 'h-3 w-3',
  md: 'h-3.5 w-3.5',
  lg: 'h-4 w-4',
}

// Komponen Badge siap pakai bergaya lembut (badge-soft) DaisyUI dengan pengaman lebar maksimum agar aman di layar HP
export function Badge({
  variant = 'neutral',
  size = 'sm',
  icon: Icon,
  wrap = false,
  children,
  className = '',
  ...rest
}: BadgeProps) {
  const layoutClass = wrap
    ? 'h-auto max-w-full py-1 text-left whitespace-normal'
    : 'max-w-full overflow-hidden whitespace-nowrap'

  return (
    <span
      className={`badge badge-soft gap-1 font-medium ${layoutClass} ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
      {...rest}
    >
      {Icon ? <Icon className={`${ICON_SIZE_CLASSES[size]} shrink-0`} aria-hidden="true" /> : null}
      <span className={wrap ? 'min-w-0 break-words' : 'min-w-0 truncate'}>{children}</span>
    </span>
  )
}
