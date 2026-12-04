import { useId } from 'react'
import { extractFieldError, FieldError } from './field-error'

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
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
}

// Kolom pilihan dropdown standar yang terhubung ke TanStack React Form
export function SelectField({
  field,
  label,
  options,
  placeholder = 'Pilih salah satu...',
  helperText,
  required = false,
  disabled = false,
  showErrorAlways = false,
}: SelectFieldProps) {
  const selectId = useId()
  const errorId = `${selectId}-error`

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined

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
        value={field.state.value ?? ''}
        disabled={disabled}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? errorId : undefined}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        className={`select w-full min-h-11 bg-base-100 text-base-content sm:min-h-10 ${
          errorMessage ? 'select-error' : 'border-base-300 focus:border-primary'
        }`}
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

      {errorMessage ? (
        <FieldError id={errorId} message={errorMessage} />
      ) : helperText ? (
        <p className="mt-1.5 text-xs text-base-content/65">{helperText}</p>
      ) : null}
    </div>
  )
}
