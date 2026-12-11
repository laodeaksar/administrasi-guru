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
  validatorHint?: string
  required?: boolean
  disabled?: boolean
  hideLabel?: boolean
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
  showErrorAlways?: never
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
  showErrorAlways?: boolean
  onValueChange?: (value: TValue) => void
}

export type SelectProps<TValue extends string = string> =
  | SelectStandaloneProps<TValue>
  | SelectFormFieldProps<TValue>

// Skala ukuran tunggal untuk mode biasa maupun mode formulir
const SIZE_CLASSES: Record<SelectSize, string> = {
  xs: 'select-xs min-h-8 text-xs',
  sm: 'select-sm min-h-10 text-sm',
  md: 'min-h-11 text-sm sm:min-h-10',
}

const LABEL_CLASSES: Record<SelectSize, string> = {
  xs: 'mb-1 block text-[11px] font-medium text-base-content/75',
  sm: 'mb-1 block text-xs font-medium text-base-content/80',
  md: 'mb-1.5 block text-sm font-medium text-base-content',
}

// Komponen dropdown Select tunggal berbasis DaisyUI + validator untuk seluruh aplikasi:
// - Mode biasa (tanpa `field`): menerima `value` & `onChange`, ukuran bawaan `sm`.
// - Mode formulir (dengan `field` TanStack React Form): ukuran bawaan `md`.
export function Select<TValue extends string = string>(props: SelectProps<TValue>) {
  const generatedId = useId()
  const selectId = props.id ?? generatedId
  const errorId = `${selectId}-error`

  const isFormMode = Boolean(props.field)
  const size: SelectSize = props.size ?? (isFormMode ? 'md' : 'sm')
  const fullWidth = props.fullWidth ?? true
  const required = props.required ?? false
  const disabled = props.disabled ?? false
  const hideLabel = props.hideLabel ?? false
  const className = props.className ?? ''
  const selectClassName = props.selectClassName ?? ''

  const value = props.field ? (props.field.state.value ?? ('' as TValue)) : props.value
  const name = props.field ? props.field.name : props.name
  const label = props.label
  const helperText = props.helperText
  const placeholder = isFormMode ? (props.placeholder ?? 'Pilih salah satu...') : props.placeholder
  const placeholderDisabled = props.placeholderDisabled ?? required

  const errorMessage = props.field
    ? props.showErrorAlways || props.field.state.meta.isTouched
      ? extractFieldError(props.field.state.meta.errors)
      : undefined
    : props.error

  const labelTextForHint =
    typeof label === 'string' ? label : (props.ariaLabel ?? 'Pilihan')
  const hintMessage = errorMessage ?? props.validatorHint ?? `${labelTextForHint} wajib dipilih`

  const hasChrome =
    isFormMode || Boolean(label || helperText || errorMessage || props.validatorHint || required)
  const resolvedAriaLabel = props.ariaLabel ?? (typeof label === 'string' ? label : undefined)

  const handleChange = (nextValue: TValue) => {
    if (props.field) {
      props.field.handleChange(nextValue)
      props.onValueChange?.(nextValue)
    } else {
      props.onChange(nextValue)
    }
  }

  const selectElement = (
    <select
      id={selectId}
      name={name}
      value={value}
      required={required}
      disabled={disabled}
      aria-label={label ? undefined : resolvedAriaLabel}
      aria-invalid={Boolean(errorMessage)}
      aria-describedby={errorMessage ? errorId : undefined}
      onChange={(event) => handleChange(event.target.value as TValue)}
      onBlur={props.field ? props.field.handleBlur : undefined}
      className={`select validator bg-base-100 text-base-content ${SIZE_CLASSES[size]} ${
        fullWidth ? 'w-full' : 'w-auto'
      } ${hasChrome ? selectClassName : `${className} ${selectClassName}`}`.trim()}
    >
      {placeholder ? (
        <option value="" disabled={placeholderDisabled}>
          {placeholder}
        </option>
      ) : null}
      {props.options.map((option) => (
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
        <label htmlFor={selectId} className={hideLabel ? 'sr-only' : LABEL_CLASSES[size]}>
          <span>{label}</span>
          {required ? (
            <span className="ml-1 text-error" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      {selectElement}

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
