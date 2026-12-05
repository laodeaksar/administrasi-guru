import { useId } from 'react'
import { extractFieldError } from './field-error'

export interface SelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface SelectFieldApi {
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

export interface SelectFieldProps {
  field: SelectFieldApi
  label: string
  options: ReadonlyArray<SelectOption>
  placeholder?: string
  helperText?: string
  validatorHint?: string
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
}

// Kolom pilihan dropdown standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function SelectField({
  field,
  label,
  options,
  placeholder = 'Pilih salah satu...',
  helperText,
  validatorHint,
  required = false,
  disabled = false,
  showErrorAlways = false,
}: SelectFieldProps) {
  const selectId = useId()
  const errorId = `${selectId}-error`

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined
  const defaultHint = `${label} wajib dipilih`
  const hintMessage = errorMessage ?? validatorHint ?? defaultHint

  return (
    <div className="w-full">
      <label htmlFor={selectId} className="mb-1.5 block text-sm font-medium text-base-content">
        <span>{label}</span>
        {required ? (
          <span className="ml-1 text-error" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <select
        id={selectId}
        name={field.name}
        required={required}
        value={field.state.value ?? ''}
        disabled={disabled}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? errorId : undefined}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        className="select validator w-full min-h-11 bg-base-100 text-base-content sm:min-h-10"
      >
        {placeholder ? (
          <option value="" disabled={required}>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>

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
