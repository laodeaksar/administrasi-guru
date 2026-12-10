import { useId } from 'react'

export interface FilterSelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface FilterSelectProps {
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<FilterSelectOption>
  label?: string
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  size?: 'xs' | 'sm' | 'md'
  className?: string
  selectClassName?: string
  id?: string
  name?: string
}

const SIZE_CLASSES: Record<NonNullable<FilterSelectProps['size']>, string> = {
  xs: 'select-xs min-h-9 text-xs',
  sm: 'select-sm min-h-10 text-sm',
  md: 'min-h-11 text-sm sm:min-h-10',
}

// Komponen pilihan dropdown reusable untuk bilah filter daftar dan pemilih cepat (di luar TanStack React Form)
export function FilterSelect({
  value,
  onChange,
  options,
  label,
  placeholder,
  ariaLabel,
  disabled = false,
  size = 'sm',
  className = '',
  selectClassName = '',
  id,
  name,
}: FilterSelectProps) {
  const generatedId = useId()
  const selectId = id ?? generatedId

  return (
    <div className={`w-full space-y-1 ${className}`}>
      {label ? (
        <label htmlFor={selectId} className="block text-xs font-medium text-base-content/75">
          {label}
        </label>
      ) : null}

      <select
        id={selectId}
        name={name}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel ?? label}
        onChange={(event) => onChange(event.target.value)}
        className={`select select-bordered w-full bg-base-100 text-base-content ${SIZE_CLASSES[size]} ${selectClassName}`}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  )
}
