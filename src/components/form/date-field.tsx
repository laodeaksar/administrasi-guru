import { useId } from 'react'
import { extractFieldError, FieldError } from './field-error'

export interface DateFieldApi {
  name: string
  state: {
    value: string
    meta: {
      isTouched: boolean
      errors: ReadonlyArray<unknown>
    }
  }
  handleChange: (value: string) => void
  handleBlur: () => void
}

export interface DateFieldProps {
  field: DateFieldApi
  label: string
  helperText?: string
  min?: string
  max?: string
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
}

// Kolom isian tanggal standar yang terhubung ke TanStack React Form
export function DateField({
  field,
  label,
  helperText,
  min,
  max,
  required = false,
  disabled = false,
  showErrorAlways = false,
}: DateFieldProps) {
  const inputId = useId()
  const errorId = `${inputId}-error`

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined

  return (
    <div className="w-full">
      <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-base-content">
        <span>{label}</span>
        {required ? (
          <span className="ml-1 text-error" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <input
        id={inputId}
        name={field.name}
        type="date"
        min={min}
        max={max}
        value={field.state.value ?? ''}
        disabled={disabled}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? errorId : undefined}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        className={`input w-full min-h-11 bg-base-100 tabular-nums text-base-content sm:min-h-10 ${
          errorMessage ? 'input-error' : 'border-base-300 focus:border-primary'
        }`}
      />

      {errorMessage ? (
        <FieldError id={errorId} message={errorMessage} />
      ) : helperText ? (
        <p className="mt-1.5 text-xs text-base-content/65">{helperText}</p>
      ) : null}
    </div>
  )
}
