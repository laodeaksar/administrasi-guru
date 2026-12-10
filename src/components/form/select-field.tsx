import { useId } from 'react'
import { extractFieldError } from './field-error'

export interface SelectOption<TOptionValue extends string = string> {
  value: TOptionValue
  label: string
  disabled?: boolean
}

export interface SelectFieldApi<TValue extends string = string> {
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

export interface SelectFieldProps<
  TValue extends string = string,
  TOptionValue extends TValue = TValue,
> {
  field: SelectFieldApi<TValue>
  label: string
  options: ReadonlyArray<SelectOption<TOptionValue>>
  placeholder?: string
  helperText?: string
  validatorHint?: string
  required?: boolean
  disabled?: boolean
  showErrorAlways?: boolean
  hideLabel?: boolean
  size?: 'xs' | 'sm' | 'md'
  className?: string
  selectClassName?: string
  onValueChange?: (value: TValue) => void
}

const SIZE_CLASSES: Record<NonNullable<SelectFieldProps['size']>, string> = {
  xs: 'select-xs min-h-9 text-xs',
  sm: 'select-sm min-h-10 text-sm',
  md: 'min-h-11 sm:min-h-10',
}

// Kolom pilihan dropdown standar berbasis DaisyUI validator yang terhubung ke TanStack React Form
export function SelectField<
  TValue extends string = string,
  TOptionValue extends TValue = TValue,
>({
  field,
  label,
  options,
  placeholder = 'Pilih salah satu...',
  helperText,
  validatorHint,
  required = false,
  disabled = false,
  showErrorAlways = false,
  hideLabel = false,
  size = 'md',
  className = '',
  selectClassName = '',
  onValueChange,
}: SelectFieldProps<TValue, TOptionValue>) {
  const selectId = useId()
  const errorId = `${selectId}-error`

  const rawError = extractFieldError(field.state.meta.errors)
  const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined
  const defaultHint = `${label} wajib dipilih`
  const hintMessage = errorMessage ?? validatorHint ?? defaultHint

  return (
    <div className={`w-full ${className}`}>
      <label
        htmlFor={selectId}
        className={
          hideLabel
            ? 'sr-only'
            : size === 'xs'
              ? 'mb-1 block text-[11px] font-medium text-base-content/75'
              : size === 'sm'
                ? 'mb-1 block text-xs font-medium text-base-content'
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

      <select
        id={selectId}
        name={field.name}
        required={required}
        value={field.state.value ?? ''}
        disabled={disabled}
        aria-invalid={Boolean(errorMessage)}
        aria-describedby={errorMessage ? errorId : undefined}
        onChange={(event) => {
          const nextValue = event.target.value as TValue
          field.handleChange(nextValue)
          onValueChange?.(nextValue)
        }}
        onBlur={field.handleBlur}
        className={`select validator w-full bg-base-100 text-base-content ${SIZE_CLASSES[size]} ${selectClassName}`}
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
