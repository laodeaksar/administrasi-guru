import { createLink } from '@tanstack/react-router'
import type { LucideIcon } from 'lucide-react'
import type { AnchorHTMLAttributes, ReactNode, Ref } from 'react'
import {
  BUTTON_ICON_CLASSES,
  type ButtonShape,
  type ButtonSize,
  type ButtonVariant,
  getButtonClasses,
} from './button-styles'

export interface LinkButtonAnchorProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  shape?: ButtonShape
  icon?: LucideIcon
  trailingIcon?: LucideIcon
  fullWidth?: boolean
  ref?: Ref<HTMLAnchorElement>
  children?: ReactNode
}

function BasicLinkButton({
  variant = 'primary',
  size = 'md',
  shape = 'default',
  icon: Icon,
  trailingIcon: TrailingIcon,
  fullWidth = false,
  className = '',
  ref,
  children,
  ...rest
}: LinkButtonAnchorProps) {
  const iconClass = BUTTON_ICON_CLASSES[size]

  return (
    <a
      ref={ref}
      className={getButtonClasses({ variant, size, shape, fullWidth, className })}
      {...rest}
    >
      {Icon ? <Icon className={iconClass} aria-hidden="true" /> : null}
      {children != null && children !== false ? (
        typeof children === 'string' || typeof children === 'number' || Array.isArray(children) ? (
          <span>{children}</span>
        ) : (
          children
        )
      ) : null}
      {TrailingIcon ? <TrailingIcon className={iconClass} aria-hidden="true" /> : null}
    </a>
  )
}

// Tombol tautan navigasi bertipe aman berbasis TanStack Router dengan gaya identik Button
export const LinkButton = createLink(BasicLinkButton)
