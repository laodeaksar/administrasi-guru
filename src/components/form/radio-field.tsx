import { type ReactNode, useId } from 'react'
import { extractFieldError } from './field-error'

export interface RadioOption<TOptionValue extends string = string> {
  value: TOptionValue
  label: ReactNode
  description?: ReactNode
  disabled?: boolean
}

// Kontrak minimal field TanStack React Form untuk pilihan radio tunggal
export interface RadioFieldApi<TValue extends string = string> {
  name: string
  state: {
    value: TValue
    meta: {
      isTouched: boolean
      errors: ReadonlyArray<unknown>
    }
  }
  handleChange: (value: TValue) => void
  handleBlur: () => void
}

export interface RadioFieldProps<
  TValue extends string = string,
  TOptionValue extends TValue = TValue,
> {
  field: RadioFieldApi<TValue>
  label: ReactNode
  options: ReadonlyArray<RadioOption<TOptionValue>>
  variant?: 'card' | 'plain'
  columns?: 1 | 2 | 4
  helperText?: string
  validatorHint?: string
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
  onValueChange?: (value: TOptionValue) => void
}

// Grup pilihan radio standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function RadioField<
  TValue extends string = string,
  TOptionValue extends TValue = TValue,
>({
  field,
  label,
  options,
  variant = 'card',
  columns = 1,
  helperText,
  validatorHint,
  required = false,
  disabled = false,
  showErrorAlways = false,
  onValueChange,
}: RadioFieldProps<TValue, TOptionValue>) {
  const groupId = useId()
  const errorId = `${groupId}-error`
  const radioName = `${groupId}-${field.name}`

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined
  const defaultHint =
    typeof label === 'string' && label.trim().length > 0
      ? `${label} wajib dipilih`
      : 'Pilih salah satu opsi yang tersedia'
  const hintMessage = errorMessage ?? validatorHint ?? defaultHint

  const groupLayoutClass =
    columns === 4
      ? 'grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4'
      : columns === 2
        ? variant === 'plain'
          ? 'grid grid-cols-2 gap-x-4 gap-y-2.5'
          : 'grid grid-cols-1 gap-2.5 sm:grid-cols-2'
        : 'space-y-2.5'

  return (
    <fieldset className="w-full">
      <legend className="mb-2.5 text-sm font-medium text-base-content">
        <span>{label}</span>
        {required ? (
          <span className="ml-1 text-error" aria-hidden="true">
            *
          </span>
        ) : null}
      </legend>

      <div
        role="radiogroup"
        aria-describedby={errorMessage ? errorId : undefined}
        className={`validator ${groupLayoutClass}`}
      >
        {options.map((option) => {
          const checked = field.state.value === option.value
          const isOptionDisabled = disabled || Boolean(option.disabled)
          const hasDescription = Boolean(option.description)
          // Opsi 1 baris (tanpa keterangan) disejajarkan tepat di tengah; opsi multi-baris tetap rata atas
          const alignClass = hasDescription ? 'items-start' : 'items-center'

          const optionClassName =
            variant === 'card'
              ? `flex ${alignClass} gap-3 rounded-field border p-3.5 transition-colors ${
                  isOptionDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                } ${
                  checked
                    ? 'border-primary bg-primary/5'
                    : errorMessage
                      ? 'border-error/60 bg-base-100 hover:bg-base-200/40'
                      : 'border-base-300 bg-base-100 hover:bg-base-200/40'
                }`
              : `flex ${alignClass} gap-2.5 ${
                  isOptionDisabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                }`

          return (
            <label key={option.value} className={optionClassName}>
              <input
                type="radio"
                name={radioName}
                value={option.value}
                checked={checked}
                required={required}
                disabled={isOptionDisabled}
                aria-invalid={Boolean(errorMessage)}
                onChange={() => {
                  field.handleChange(option.value)
                  onValueChange?.(option.value)
                }}
                onBlur={field.handleBlur}
                className={`radio radio-primary radio-sm validator shrink-0 ${hasDescription ? 'mt-0.5' : ''}`}
              />
              {hasDescription ? (
                <span className="space-y-0.5 text-sm leading-snug text-base-content">
                  <span className="block">{option.label}</span>
                  <span className="block text-xs text-base-content/70">{option.description}</span>
                </span>
              ) : (
                <span className="text-sm leading-snug text-base-content">{option.label}</span>
              )}
            </label>
          )
        })}
      </div>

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
    </fieldset>
  )
}
