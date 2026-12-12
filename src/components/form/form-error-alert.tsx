import { AlertCircle } from 'lucide-react'

export interface FormErrorAlertProps {
  message: string | null | undefined
  className?: string
}

// Kotak pesan error server standar pada formulir dan modal berbasis warna tema error DaisyUI
export function FormErrorAlert({ message, className = '' }: FormErrorAlertProps) {
  if (!message) {
    return null
  }

  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-field border border-error/30 bg-error/10 px-3.5 py-3 text-sm text-error ${className}`.trim()}
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  )
}
