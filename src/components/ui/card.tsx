import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { type CardPadding, type CardTone, getCardClasses } from './card-styles'

export type CardElement = 'div' | 'section' | 'article' | 'form'

interface CardOwnProps<T extends CardElement> {
  as?: T
  padding?: CardPadding
  tone?: CardTone
  interactive?: boolean
  className?: string
  children?: ReactNode
}

export type CardProps<T extends CardElement = 'div'> = CardOwnProps<T> &
  Omit<ComponentPropsWithoutRef<T>, keyof CardOwnProps<T>>

// Komponen kartu umum reusable dengan ukuran padding baku (none, sm, md, lg) dan warna tema DaisyUI
export function Card<T extends CardElement = 'div'>({
  as,
  padding = 'md',
  tone = 'default',
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps<T>) {
  const Component = (as ?? 'div') as 'div'
  const mergedClassName = getCardClasses({ padding, tone, interactive, className })

  return (
    <Component className={mergedClassName} {...(rest as ComponentPropsWithoutRef<'div'>)}>
      {children}
    </Component>
  )
}
