import { Eye, EyeOff } from 'lucide-react'
import { type FocusEventHandler, useId, useState } from 'react'
import { extractFieldError, FieldError } from './field-error'

// Kontrak minimal field TanStack React Form agar tidak tergantung pada generik form tertentu
export interface TextFieldApi {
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

export interface TextFieldProps {
  field: TextFieldApi
  label: string
  type?: 'text' | 'email' | 'password' | 'tel' | 'search' | 'time'
  placeholder?: string
  helperText?: string
  required?: boolean
  disabled?: boolean
  autoComplete?: string
  showErrorAlways?: boolean
  onFocus?: FocusEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
}

// Kolom isian teks/email/kata sandi standar yang terhubung ke TanStack React Form
export function TextField({
  field,
  label,
  type = 'text',
  placeholder,
  helperText,
  required = false,
  disabled = false,
  autoComplete,
  showErrorAlways = false,
  onFocus,
  onBlur,
}: TextFieldProps) {
  const inputId = useId()
  const errorId = `${inputId}-error`
  const [showPassword, setShowPassword] = useState(false)

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined
  const isPassword = type === 'password'
  const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type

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

      <div className="relative">
        <input
          id={inputId}
          name={field.name}
          type={effectiveType}
          value={field.state.value ?? ''}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete={autoComplete}
          aria-invalid={Boolean(errorMessage)}
          aria-describedby={errorMessage ? errorId : undefined}
          onChange={(event) => field.handleChange(event.target.value)}
          onFocus={onFocus}
          onBlur={(event) => {
            field.handleBlur()
            onBlur?.(event)
          }}
          className={`input w-full min-h-11 bg-base-100 text-base-content sm:min-h-10 ${
            isPassword ? 'pr-11' : ''
          } ${errorMessage ? 'input-error' : 'border-base-300 focus:border-primary'}`}
        />

        {isPassword ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setShowPassword((prev) => !prev)}
            className="btn btn-ghost btn-xs btn-square absolute top-1/2 right-2 -translate-y-1/2 text-base-content/60 hover:text-base-content"
            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        ) : null}
      </div>

      {errorMessage ? (
        <FieldError id={errorId} message={errorMessage} />
      ) : helperText ? (
        <p className="mt-1.5 text-xs text-base-content/65">{helperText}</p>
      ) : null}
    </div>
  )
}
