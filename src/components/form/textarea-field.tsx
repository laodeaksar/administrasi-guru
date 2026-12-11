import { useId } from 'react'
import { extractFieldError } from './field-error'

// Kontrak minimal field TanStack React Form untuk kolom teks banyak baris
export interface TextareaFieldApi {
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

export interface TextareaFieldProps {
  field: TextareaFieldApi
  label: string
  placeholder?: string
  helperText?: string
  validatorHint?: string
  rows?: number
  minLength?: number
  maxLength?: number
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
  hideLabel?: boolean
  size?: 'xs' | 'sm' | 'md'
  className?: string
  textareaClassName?: string
}

// Kolom isian teks panjang standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function TextareaField({
  field,
  label,
  placeholder,
  helperText,
  validatorHint,
  rows = 3,
  minLength,
  maxLength,
  required = false,
  disabled = false,
  showErrorAlways = false,
  hideLabel = false,
  size = 'md',
  className = '',
  textareaClassName = '',
}: TextareaFieldProps) {
  const inputId = useId()
  const errorId = `${inputId}-error`

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined
  const defaultHint = required ? `${label} wajib diisi` : `${label} belum sesuai format`
  const hintMessage = errorMessage ?? validatorHint ?? defaultHint

  return (
    <div className={`w-full ${className}`}>
      <label
        htmlFor={inputId}
        className={
          hideLabel
            ? 'sr-only'
            : size === 'xs'
              ? 'mb-1 block text-[11px] font-medium text-base-content/75'
              : size === 'sm'
                ? 'mb-1 block text-xs font-medium text-base-content/80'
                : 'mb-1.5 block text-sm font-medium text-base-content'
        }
      >
        <span>{label}</span>
        {required ? (
          <span className="ml-1 text-error" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>

      <textarea
        id={inputId}
        name={field.name}
        rows={rows}
        minLength={minLength}
        maxLength={maxLength}
        required={required}
        value={field.state.value ?? ''}
        placeholder={placeholder}
        disabled={disabled}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? errorId : undefined}
        onChange={(event) => field.handleChange(event.target.value)}
        onBlur={field.handleBlur}
        className={`textarea validator w-full bg-base-100 text-sm leading-relaxed text-base-content ${textareaClassName}`}
      />

      <p
        id={errorId}
        role={errorMessage ? 'alert' : undefined}
        className={`validator-hint hidden font-medium ${size === 'xs' ? 'mt-1 text-[11px] leading-tight' : 'mt-1.5'}`}
      >
        {hintMessage}
      </p>

      {!errorMessage && helperText ? (
        <p className="mt-1.5 text-xs text-base-content/65">{helperText}</p>
      ) : null}
    </div>
  )
}
