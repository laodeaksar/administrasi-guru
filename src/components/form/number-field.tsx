import { useId } from 'react'
import { extractFieldError, FieldError } from './field-error'

export interface NumberFieldApi {
  name: string
  state: {
    value: number | ''
    meta: {
      isTouched: boolean
      errors: ReadonlyArray<unknown>
    }
  }
  handleChange: (value: number | '') => void
  handleBlur: () => void
}

export interface NumberFieldProps {
  field: NumberFieldApi
  label: string
  placeholder?: string
  helperText?: string
  min?: number
  max?: number
  step?: number | 'any'
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
}

// Kolom isian angka standar yang terhubung ke TanStack React Form
export function NumberField({
  field,
  label,
  placeholder,
  helperText,
  min,
  max,
  step = 'any',
  required = false,
  disabled = false,
  showErrorAlways = false,
}: NumberFieldProps) {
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
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={field.state.value === '' || Number.isNaN(field.state.value) ? '' : field.state.value}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? errorId : undefined}
        onChange={(event) => {
          const raw = event.target.value
          if (raw === '') {
            field.handleChange('')
            return
          }
          const parsed = Number(raw)
          field.handleChange(Number.isNaN(parsed) ? '' : parsed)
        }}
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
