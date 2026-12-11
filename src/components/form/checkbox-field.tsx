import { type ReactNode, useId } from 'react'
import { extractFieldError } from './field-error'

// Kontrak minimal field TanStack React Form untuk kolom centang boolean
export interface CheckboxFieldApi {
  name: string
  state: {
    value: boolean
    meta: {
      isTouched: boolean
      errors: ReadonlyArray<unknown>
    }
  }
  handleChange: (value: boolean) => void
  handleBlur: () => void
}

export interface CheckboxFieldProps {
  field: CheckboxFieldApi
  label: ReactNode
  description?: ReactNode
  variant?: 'card' | 'plain'
  helperText?: string
  validatorHint?: string
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
  className?: string
  onCheckedChange?: (checked: boolean) => void
}

// Kolom centang standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function CheckboxField({
  field,
  label,
  description,
  variant = 'card',
  helperText,
  validatorHint,
  required = false,
  disabled = false,
  showErrorAlways = false,
  className = '',
  onCheckedChange,
}: CheckboxFieldProps) {
  const inputId = useId()
  const errorId = `${inputId}-error`

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined
  const defaultHint =
    typeof label === 'string' && label.trim().length > 0
      ? `${label} wajib dicentang`
      : 'Pilihan ini wajib dicentang'
  const hintMessage = errorMessage ?? validatorHint ?? defaultHint
  const isChecked = Boolean(field.state.value)
  const hasDescription = Boolean(description)
  // Opsi 1 baris (tanpa keterangan) disejajarkan tepat di tengah; opsi multi-baris tetap rata atas
  const alignClass = hasDescription ? 'items-start' : 'items-center'

  const labelClassName =
    variant === 'card'
      ? `validator flex ${alignClass} gap-3 rounded-field border p-3 transition-colors ${
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        } ${
          errorMessage
            ? 'border-error/60 bg-base-200/40'
            : isChecked
              ? 'border-primary bg-primary/10'
              : 'border-base-300 bg-base-100 hover:bg-base-200/40'
        }`
      : `validator flex ${alignClass} gap-2.5 ${
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
        }`

  return (
    <div className={`w-full ${className}`}>
      <label htmlFor={inputId} className={labelClassName}>
        <input
          id={inputId}
          name={field.name}
          type="checkbox"
          checked={Boolean(field.state.value)}
          required={required}
          disabled={disabled}
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={errorMessage ? errorId : undefined}
          onChange={(event) => {
            const nextChecked = event.target.checked
            field.handleChange(nextChecked)
            onCheckedChange?.(nextChecked)
          }}
          onBlur={field.handleBlur}
          className={`checkbox checkbox-primary checkbox-sm validator shrink-0 ${hasDescription ? 'mt-0.5' : ''}`}
        />
        {hasDescription ? (
          <span className="space-y-0.5 text-sm leading-snug">
            <span className="block font-medium text-base-content">
              <span>{label}</span>
              {required ? (
                <span className="ml-1 text-error" aria-hidden="true">
                  *
                </span>
              ) : null}
            </span>
            <span className="block text-xs text-base-content/70">{description}</span>
          </span>
        ) : (
          <span className="text-sm leading-snug font-medium text-base-content">
            <span>{label}</span>
            {required ? (
              <span className="ml-1 text-error" aria-hidden="true">
                *
              </span>
            ) : null}
          </span>
        )}
      </label>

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
