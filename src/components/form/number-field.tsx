import { useId } from 'react'
import { extractFieldError } from './field-error'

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
  validatorHint?: string
  min?: number
  max?: number
  step?: number | 'any'
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
}

// Kolom isian angka standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function NumberField({
  field,
  label,
  placeholder,
  helperText,
  validatorHint,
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

  const defaultHint =
    min !== undefined && max !== undefined
      ? `${label} harus di antara ${min} sampai ${max}`
      : min !== undefined
        ? `${label} minimal ${min}`
        : max !== undefined
          ? `${label} maksimal ${max}`
          : `${label} wajib diisi angka yang valid`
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
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        required={required}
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
