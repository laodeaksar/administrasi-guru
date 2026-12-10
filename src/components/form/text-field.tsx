import { Eye, EyeOff } from 'lucide-react'
import { type ChangeEvent, type FocusEvent, type FocusEventHandler, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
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
  type?: 'text' | 'email' | 'password' | 'tel' | 'search' | 'time' | 'url'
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
  hideLabel?: boolean
  size?: 'xs' | 'sm' | 'md'
  className?: string
  inputClassName?: string
  onFocus?: FocusEventHandler<HTMLInputElement>
  onBlur?: FocusEventHandler<HTMLInputElement>
}

const SIZE_CLASSES: Record<NonNullable<TextFieldProps['size']>, string> = {
  xs: 'input-xs min-h-9 text-xs',
  sm: 'input-sm min-h-10 text-sm',
  md: 'min-h-11 sm:min-h-10',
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
  hideLabel = false,
  size = 'md',
  className = '',
  inputClassName = '',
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

      {isPassword ? (
        <div
          className={`input validator w-full bg-base-100 text-base-content ${SIZE_CLASSES[size]} ${inputClassName}`}
        >
          <input {...inputProps} className="grow" />
          <Button
            variant="ghost"
            size="xs"
            shape="square"
            tabIndex={-1}
            disabled={disabled}
            icon={showPassword ? EyeOff : Eye}
            onClick={() => setShowPassword((prev) => !prev)}
            className="-mr-1 h-7 min-h-0! w-7 text-base-content/60 hover:text-base-content"
            aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
          />
        </div>
      ) : (
        <input
          {...inputProps}
          className={`input validator w-full bg-base-100 text-base-content ${SIZE_CLASSES[size]} ${inputClassName}`}
        />
      )}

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
