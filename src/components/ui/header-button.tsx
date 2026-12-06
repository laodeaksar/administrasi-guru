import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Button, type ButtonSize, type ButtonVariant } from './button'

export type HeaderButtonVariant = Extract<
  ButtonVariant,
  'primary' | 'secondary' | 'outline' | 'ghost' | 'error'
>

export interface HeaderButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: HeaderButtonVariant
  size?: ButtonSize
  icon?: LucideIcon
  trailingIcon?: LucideIcon
  loading?: boolean
  loadingLabel?: string
  children: ReactNode
}

// Tombol aksi standar untuk dipasang di slot actions milik PageHeader
export function HeaderButton({
  variant = 'primary',
  size = 'md',
  ...rest
}: HeaderButtonProps) {
  return <Button variant={variant} size={size} {...rest} />
}
