import { useId } from 'react'
import { extractFieldError } from './field-error'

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
  validatorHint?: string
  min?: string
  max?: string
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
}

// Kolom isian tanggal standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function DateField({
  field,
  label,
  helperText,
  validatorHint,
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
  const defaultHint = required ? `${label} wajib diisi` : `${label} tidak valid`
  const hintMessage = errorMessage ?? validatorHint ?? defaultHint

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
        required={required}
        value={field.state.value ?? ''}
        disabled={disabled}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? errorId : undefined}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        className="input validator w-full min-h-11 bg-base-100 tabular-nums text-base-content sm:min-h-10"
      />

      <p
        id={errorId}
        role={errorMessage ? 'alert' : undefined}
        className="validator-hint mt-1.5 hidden font-medium"
      >
        {hintMessage}
      </p>

      {!errorMessage && helperText ? (
        <p className="mt-1.5 text-xs text-base-content/65">{helperText}</p>
      ) : null}
    </div>
  )
}
