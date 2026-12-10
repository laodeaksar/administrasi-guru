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
  hideLabel?: boolean
  size?: 'xs' | 'sm' | 'md'
  className?: string
  inputClassName?: string
}

const SIZE_CLASSES: Record<NonNullable<NumberFieldProps['size']>, string> = {
  xs: 'input-xs min-h-8 text-xs',
  sm: 'input-sm min-h-10 text-sm',
  md: 'min-h-11 sm:min-h-10',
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
  hideLabel = false,
  size = 'md',
  className = '',
  inputClassName = '',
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
    <div className={`w-full ${className}`}>
      <label
        htmlFor={inputId}
        className={
          hideLabel
            ? 'sr-only'
            : size === 'xs'
              ? 'mb-1 block text-[11px] font-medium text-base-content/75'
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
        className={`input validator w-full bg-base-100 tabular-nums text-base-content ${SIZE_CLASSES[size]} ${inputClassName}`}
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
