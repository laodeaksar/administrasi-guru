import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Button, type ButtonSize, type ButtonVariant } from '@/components/ui/button'

export interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  isSubmitting?: boolean
  loadingLabel?: string
  icon?: LucideIcon
  fullWidth?: boolean
  children: ReactNode
}

// Tombol kirim formulir yang otomatis nonaktif saat proses simpan berjalan agar tidak terkirim dua kali
export function SubmitButton({
  variant = 'primary',
  size = 'md',
  isSubmitting = false,
  loadingLabel = 'Menyimpan...',
  type = 'submit',
  ...rest
}: SubmitButtonProps) {
  return (
    <Button
      type={type}
      variant={variant}
      size={size}
      loading={isSubmitting}
      loadingLabel={loadingLabel}
      {...rest}
    />
  )
}
