export type CardPadding = 'none' | 'sm' | 'md' | 'lg'

export type CardTone =
  | 'default'
  | 'primary'
  | 'primary-outline'
  | 'info'
  | 'warning'
  | 'success'
  | 'error'

export interface CardStyleOptions {
  padding?: CardPadding
  tone?: CardTone
  interactive?: boolean
  className?: string
}

const BASE_CARD_CLASSES = 'rounded-box border'

export const CARD_PADDING_CLASSES: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3.5 sm:p-4',
  md: 'p-4 sm:p-5',
  lg: 'p-5 sm:p-6',
}

export const CARD_TONE_CLASSES: Record<CardTone, string> = {
  default: 'border-base-300 bg-base-100',
  primary: 'border-primary/30 bg-primary/5',
  'primary-outline': 'border-primary/35 bg-base-100',
  info: 'border-info/35 bg-info/10',
  warning: 'border-warning/40 bg-warning/10',
  success: 'border-success/35 bg-success/10',
  error: 'border-error/35 bg-error/10',
}

const INTERACTIVE_CARD_CLASSES =
  'transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-primary'

// Menyusun kelas kartu standar DaisyUI dan Tailwind secara terpusat agar seluruh kartu di aplikasi seragam
export function getCardClasses({
  padding = 'md',
  tone = 'default',
  interactive = false,
  className = '',
}: CardStyleOptions = {}): string {
  return [
    BASE_CARD_CLASSES,
    CARD_TONE_CLASSES[tone],
    CARD_PADDING_CLASSES[padding],
    interactive ? INTERACTIVE_CARD_CLASSES : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}
