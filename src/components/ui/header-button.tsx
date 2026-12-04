import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type HeaderButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'error'

export interface HeaderButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: HeaderButtonVariant
  icon?: LucideIcon
  loading?: boolean
  children: ReactNode
}

const VARIANT_CLASSES: Record<HeaderButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  outline: 'btn-outline border-base-300 text-base-content hover:bg-base-200 hover:border-base-300',
  ghost: 'btn-ghost text-base-content',
  error: 'btn-error',
}

// Tombol aksi standar untuk dipasang di slot actions milik PageHeader
export function HeaderButton({
  variant = 'primary',
  icon: Icon,
  loading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: HeaderButtonProps) {
  const isDisabled = disabled || loading

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`btn min-h-11 gap-2 whitespace-nowrap shrink-0 font-medium sm:min-h-10 ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {loading ? (
        <span className="loading loading-spinner loading-xs" aria-hidden="true" />
      ) : Icon ? (
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : null}
      <span>{children}</span>
    </button>
  )
}
