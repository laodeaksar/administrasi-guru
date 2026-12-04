// Mengekstrak pesan error pertama dari array error milik TanStack React Form (mendukung string maupun Standard Schema Zod)
export function extractFieldError(errors: ReadonlyArray<unknown> | undefined): string | undefined {
  if (!errors || errors.length === 0) return undefined

  for (const item of errors) {
    if (!item) continue
    if (typeof item === 'string' && item.trim().length > 0) {
      return item
    }
    if (typeof item === 'object' && 'message' in item) {
      const msg = (item as { message?: unknown }).message
      if (typeof msg === 'string' && msg.trim().length > 0) {
        return msg
      }
    }
  }
  return undefined
}

export interface FormFieldErrorProps {
  message?: string
  id?: string
}

// Pesan error seragam di bawah setiap kolom isian formulir
export function FieldError({ message, id }: FormFieldErrorProps) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-error">
      {message}
    </p>
  )
}
