export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'ghost-error'
  | 'error'
  | 'warning'
  | 'success'

export type ButtonSize = 'xs' | 'sm' | 'md' | 'lg'

export type ButtonShape = 'default' | 'square' | 'circle'

export interface ButtonStyleOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  shape?: ButtonShape
  fullWidth?: boolean
  className?: string
}

const BASE_BUTTON_CLASSES =
  'btn whitespace-nowrap shrink-0 font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

export const BUTTON_VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  outline:
    'btn-outline border-base-300 text-base-content hover:border-base-300 hover:bg-base-200',
  ghost: 'btn-ghost text-base-content hover:bg-base-200',
  'ghost-error': 'btn-ghost text-error hover:bg-error/10 hover:text-error',
  error: 'btn-error',
  warning: 'btn-warning',
  success: 'btn-success',
}

export const BUTTON_SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: 'btn-xs min-h-8 gap-1',
  sm: 'btn-sm min-h-10 gap-1.5',
  md: 'min-h-11 gap-2 sm:min-h-10',
  lg: 'btn-lg min-h-12 gap-2',
}

export const BUTTON_SHAPE_CLASSES: Record<ButtonShape, string> = {
  default: '',
  square: 'btn-square',
  circle: 'btn-circle',
}

export const BUTTON_ICON_CLASSES: Record<ButtonSize, string> = {
  xs: 'h-3.5 w-3.5 shrink-0',
  sm: 'h-4 w-4 shrink-0',
  md: 'h-4 w-4 shrink-0',
  lg: 'h-5 w-5 shrink-0',
}

// Menyusun kelas DaisyUI dan Tailwind secara terpusat agar Button dan LinkButton selalu seragam
export function getButtonClasses({
  variant = 'primary',
  size = 'md',
  shape = 'default',
  fullWidth = false,
  className = '',
}: ButtonStyleOptions = {}): string {
  return [
    BASE_BUTTON_CLASSES,
    BUTTON_VARIANT_CLASSES[variant],
    BUTTON_SIZE_CLASSES[size],
    BUTTON_SHAPE_CLASSES[shape],
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}
