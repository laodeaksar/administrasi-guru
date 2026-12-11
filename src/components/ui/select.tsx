import { type ReactNode, useId } from 'react'
import { extractFieldError } from '@/components/form/field-error'

export interface SelectOption<TValue extends string = string> {
  readonly value: TValue
  readonly label: string
  readonly disabled?: boolean
}

export type SelectSize = 'xs' | 'sm' | 'md'

// Kontrak minimal field TanStack React Form agar Select dapat dipakai langsung di dalam form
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

interface SelectBaseProps<TValue extends string = string> {
  options: ReadonlyArray<SelectOption<TValue>>
  placeholder?: string
  placeholderDisabled?: boolean
  helperText?: ReactNode
  required?: boolean
  disabled?: boolean
  ariaLabel?: string
  size?: SelectSize
  // Jika false, lebar mengikuti isi (cocok untuk bilah filter sejajar atau pemilih baris tabel)
  fullWidth?: boolean
  className?: string
  selectClassName?: string
  id?: string
}

export interface SelectStandaloneProps<TValue extends string = string>
  extends SelectBaseProps<TValue> {
  field?: undefined
  value: TValue
  onChange: (value: TValue) => void
  label?: ReactNode
  error?: string
  name?: string
  validatorHint?: never
  showErrorAlways?: never
  hideLabel?: never
  onValueChange?: never
}

export interface SelectFormFieldProps<TValue extends string = string>
  extends SelectBaseProps<TValue> {
  field: SelectFieldApi<TValue>
  label: string
  value?: never
  onChange?: never
  error?: never
  name?: never
  validatorHint?: string
  showErrorAlways?: boolean
  hideLabel?: boolean
  onValueChange?: (value: TValue) => void
}

export type SelectProps<TValue extends string = string> =
  | SelectStandaloneProps<TValue>
  | SelectFormFieldProps<TValue>

const STANDALONE_SIZE_CLASSES: Record<SelectSize, string> = {
  xs: 'select-xs min-h-8 text-xs',
  sm: 'select-sm min-h-10 text-sm',
  md: 'min-h-11 text-sm sm:min-h-10',
}

const FORM_SIZE_CLASSES: Record<SelectSize, string> = {
  xs: 'select-xs min-h-9 text-xs',
  sm: 'select-sm min-h-10 text-sm',
  md: 'min-h-11 sm:min-h-10',
}

const LABEL_CLASSES: Record<SelectSize, string> = {
  xs: 'mb-1 block text-[11px] font-medium text-base-content/75',
  sm: 'mb-1 block text-xs font-medium text-base-content/80',
  md: 'mb-1.5 block text-sm font-medium text-base-content',
}

// Komponen dropdown Select tunggal untuk seluruh aplikasi:
// - Mode mandiri (tanpa `field`): menerima `value` & `onChange`, ukuran bawaan `sm`.
// - Mode form (dengan `field` TanStack React Form): mendukung validasi DaisyUI, ukuran bawaan `md`.
export function Select<TValue extends string = string>(props: SelectProps<TValue>) {
  const generatedId = useId()
  const selectId = props.id ?? generatedId
  const errorId = `${selectId}-error`

  // Mode Form (terhubung ke TanStack React Form)
  if (props.field) {
    const {
      field,
      label,
      options,
      placeholder = 'Pilih salah satu...',
      placeholderDisabled,
      helperText,
      validatorHint,
      required = false,
      disabled = false,
      showErrorAlways = false,
      hideLabel = false,
      size = 'md',
      fullWidth = true,
      className = '',
      selectClassName = '',
      onValueChange,
    } = props

    const rawError = extractFieldError(field.state.meta.errors)
    const errorMessage = showErrorAlways || field.state.meta.isTouched ? rawError : undefined
    const defaultHint = `${label} wajib dipilih`
    const hintMessage = errorMessage ?? validatorHint ?? defaultHint

    return (
      <div className={`${fullWidth ? 'w-full' : 'inline-block'} ${className}`.trim()}>
        <label htmlFor={selectId} className={hideLabel ? 'sr-only' : LABEL_CLASSES[size]}>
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
          className={`select validator bg-base-100 text-base-content ${FORM_SIZE_CLASSES[size]} ${
            fullWidth ? 'w-full' : 'w-auto'
          } ${selectClassName}`.trim()}
        >
          {placeholder ? (
            <option value="" disabled={placeholderDisabled ?? required}>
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
          className={`validator-hint hidden font-medium ${
            size === 'xs' ? 'mt-1 text-[11px] leading-tight' : 'mt-1.5'
          }`}
        >
          {hintMessage}
        </p>

        {!errorMessage && helperText ? (
          <p className="mt-1.5 text-xs text-base-content/65">{helperText}</p>
        ) : null}
      </div>
    )
  }

  // Mode Mandiri (tanpa field TanStack React Form)
  const {
    value,
    onChange,
    options,
    label,
    placeholder,
    placeholderDisabled,
    helperText,
    error,
    required = false,
    disabled = false,
    ariaLabel,
    size = 'sm',
    fullWidth = true,
    className = '',
    selectClassName = '',
    name,
  } = props

  const hasChrome = Boolean(label || helperText || error)
  const resolvedAriaLabel = ariaLabel ?? (typeof label === 'string' ? label : undefined)
  const borderClass = error ? 'select-error border-error' : 'border-base-300'

  const selectElement = (
    <select
      id={selectId}
      name={name}
      value={value}
      required={required}
      disabled={disabled}
      aria-label={label ? undefined : resolvedAriaLabel}
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      onChange={(event) => onChange(event.target.value as TValue)}
      className={`select bg-base-100 text-base-content ${borderClass} ${STANDALONE_SIZE_CLASSES[size]} ${
        fullWidth ? 'w-full' : 'w-auto'
      } ${hasChrome ? selectClassName : `${className} ${selectClassName}`}`.trim()}
    >
      {placeholder !== undefined ? (
        <option value="" disabled={placeholderDisabled ?? required}>
          {placeholder}
        </option>
      ) : null}
      {options.map((option) => (
        <option key={option.value} value={option.value} disabled={option.disabled}>
          {option.label}
        </option>
      ))}
    </select>
  )

  if (!hasChrome) {
    return selectElement
  }

  return (
    <div className={`${fullWidth ? 'w-full' : 'inline-block'} ${className}`.trim()}>
      {label ? (
        <label htmlFor={selectId} className={LABEL_CLASSES[size]}>
          <span>{label}</span>
          {required ? (
            <span className="ml-1 text-error" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      {selectElement}

      {error ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-error">
          {error}
        </p>
      ) : helperText ? (
        <p className="mt-1 text-xs text-base-content/65">{helperText}</p>
      ) : null}
    </div>
  )
}
