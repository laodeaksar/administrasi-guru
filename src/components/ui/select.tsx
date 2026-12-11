import { type ReactNode, useId } from 'react'

export interface SelectOption<TValue extends string = string> {
  value: TValue
  label: string
  disabled?: boolean
}

export type SelectSize = 'xs' | 'sm' | 'md'

export interface SelectProps<TValue extends string = string> {
  value: TValue
  onChange: (value: TValue) => void
  options: ReadonlyArray<SelectOption<TValue>>
  label?: ReactNode
  placeholder?: string
  placeholderDisabled?: boolean
  helperText?: ReactNode
  error?: string
  required?: boolean
  disabled?: boolean
  ariaLabel?: string
  size?: SelectSize
  // Jika false, lebar mengikuti isi (cocok untuk bilah filter sejajar atau pemilih baris tabel)
  fullWidth?: boolean
  className?: string
  selectClassName?: string
  id?: string
  name?: string
}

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

// Komponen dropdown Select biasa yang reusable (mandiri tanpa field TanStack React Form).
// Dapat dipakai untuk bilah filter, pemilih cepat, pemilih jumlah baris tabel, maupun dropdown di dalam form/modal.
export function Select<TValue extends string = string>({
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
  id,
  name,
}: SelectProps<TValue>) {
  const generatedId = useId()
  const selectId = id ?? generatedId
  const errorId = `${selectId}-error`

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
      className={`select bg-base-100 text-base-content ${borderClass} ${SIZE_CLASSES[size]} ${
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
