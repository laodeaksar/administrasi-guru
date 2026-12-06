import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import {
  BUTTON_ICON_CLASSES,
  type ButtonShape,
  type ButtonSize,
  type ButtonVariant,
  getButtonClasses,
} from './button-styles'

export type { ButtonShape, ButtonSize, ButtonVariant }

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  shape?: ButtonShape
  icon?: LucideIcon
  trailingIcon?: LucideIcon
  loading?: boolean
  loadingLabel?: string
  fullWidth?: boolean
  ref?: Ref<HTMLButtonElement>
  children?: ReactNode
}

// Komponen tombol reusable utama berbasis DaisyUI untuk seluruh aplikasi Kasiaar
export function Button({
  variant = 'primary',
  size = 'md',
  shape = 'default',
  icon: Icon,
  trailingIcon: TrailingIcon,
  loading = false,
  loadingLabel,
  fullWidth = false,
  disabled,
  className = '',
  type = 'button',
  ref,
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading)
  const iconClass = BUTTON_ICON_CLASSES[size]
  const label = loading && loadingLabel ? loadingLabel : children

  return (
    <button
      ref={ref}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={getButtonClasses({ variant, size, shape, fullWidth, className })}
      {...rest}
    >
      {loading ? (
        <span className="loading loading-spinner loading-xs" aria-hidden="true" />
      ) : Icon ? (
        <Icon className={iconClass} aria-hidden="true" />
      ) : null}
      {label != null && label !== false ? (
        typeof label === 'string' || typeof label === 'number' || Array.isArray(label) ? (
          <span>{label}</span>
        ) : (
          label
        )
      ) : null}
      {!loading && TrailingIcon ? (
        <TrailingIcon className={iconClass} aria-hidden="true" />
      ) : null}
    </button>
  )
}
