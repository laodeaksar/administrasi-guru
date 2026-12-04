import type { LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  isSubmitting?: boolean
  loadingLabel?: string
  icon?: LucideIcon
  children: ReactNode
}

// Tombol kirim formulir yang otomatis nonaktif saat proses simpan berjalan agar tidak terkirim dua kali
export function SubmitButton({
  isSubmitting = false,
  loadingLabel = 'Menyimpan...',
  icon: Icon,
  disabled,
  className = '',
  children,
  ...rest
}: SubmitButtonProps) {
  const isDisabled = Boolean(disabled || isSubmitting)

  return (
    <button
      type="submit"
      disabled={isDisabled}
      aria-busy={isSubmitting}
      className={`btn btn-primary min-h-11 gap-2 whitespace-nowrap font-medium sm:min-h-10 ${className}`}
      {...rest}
    >
      {isSubmitting ? (
        <>
          <span className="loading loading-spinner loading-xs" aria-hidden="true" />
          <span>{loadingLabel}</span>
        </>
      ) : (
        <>
          {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> : null}
          <span>{children}</span>
        </>
      )}
    </button>
  )
}
