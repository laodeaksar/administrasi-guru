import { Eye, EyeOff } from 'lucide-react'
import { type ChangeEvent, type FocusEvent, type FocusEventHandler, useId, useState } from 'react'
import { extractFieldError } from './field-error'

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
  validatorHint?: string
  minLength?: number
  maxLength?: number
  pattern?: string
  required?: boolean
  disabled?: boolean
  autoComplete?: string
  showErrorAlways?: boolean
  onFocus?: FocusEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
}

// Kolom isian teks/email/kata sandi standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function TextField({
  field,
  label,
  type = 'text',
  placeholder,
  helperText,
  validatorHint,
  minLength,
  maxLength,
  pattern,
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

  const defaultHint =
    type === 'email'
      ? 'Masukkan alamat email yang valid'
      : required
        ? `${label} wajib diisi`
        : `${label} belum sesuai format`
  const hintMessage = errorMessage ?? validatorHint ?? defaultHint

  const inputProps = {
    id: inputId,
    name: field.name,
    type: effectiveType,
    value: field.state.value ?? '',
    placeholder,
    required,
    minLength,
    maxLength,
    pattern,
    disabled,
    autoComplete,
    'aria-invalid': Boolean(errorMessage),
    'aria-describedby': errorMessage ? errorId : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement>) => field.handleChange(event.target.value),
    onFocus,
    onBlur: (event: FocusEvent<HTMLInputElement>) => {
      field.handleBlur()
      onBlur?.(event)
    },
  }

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

      {isPassword ? (
        <div className="input validator w-full min-h-11 bg-base-100 text-base-content sm:min-h-10">
          <input {...inputProps} className="grow" />
          <button
            type="button"
            tabIndex={-1}
            disabled={disabled}
            onClick={() => setShowPassword((prev) => !prev)}
            className="btn btn-ghost btn-xs btn-square -mr-1 text-base-content/60 hover:text-base-content"
            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      ) : (
        <input
          {...inputProps}
          className="input validator w-full min-h-11 bg-base-100 text-base-content sm:min-h-10"
        />
      )}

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
