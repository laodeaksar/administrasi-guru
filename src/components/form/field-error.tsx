export interface FormValidationIssue {
  path: ReadonlyArray<PropertyKey>
  message: string
}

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

// Mengubah path issue Zod menjadi kunci field TanStack React Form (misalnya ['options', 0, 'text'] -> 'options[0].text')
export function formatZodPathToFormKey(path: ReadonlyArray<PropertyKey>): string {
  let result = ''
  for (let i = 0; i < path.length; i += 1) {
    const segment = path[i]
    if (typeof segment === 'number') {
      result += `[${segment}]`
    } else {
      result += (i > 0 ? '.' : '') + String(segment)
    }
  }
  return result
}

// Memetakan daftar issue Zod ke peta field TanStack React Form agar error tampil per kolom
export function mapZodIssuesToFormFields(issues: ReadonlyArray<FormValidationIssue>): {
  fields: Record<string, string>
  firstMessage?: string
} {
  const fields: Record<string, string> = {}
  let firstMessage: string | undefined

  for (const issue of issues) {
    if (!firstMessage) {
      firstMessage = issue.message
    }
    const key = formatZodPathToFormKey(issue.path)
    if (key && !fields[key]) {
      fields[key] = issue.message
    }
  }

  return { fields, firstMessage }
}

export interface FormFieldErrorProps {
  message?: string
  id?: string
  className?: string
}

// Pesan error seragam di bawah setiap kolom isian formulir
export function FieldError({ message, id, className = '' }: FormFieldErrorProps) {
  if (!message) return null
  return (
    <p id={id} role="alert" className={`mt-1.5 text-xs font-medium text-error ${className}`}>
      {message}
    </p>
  )
}
