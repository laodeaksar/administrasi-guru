import { Search, X } from 'lucide-react'
import { useId, useRef } from 'react'
import { Button } from './button'

export interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  onClear?: () => void
  label?: string
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  size?: 'xs' | 'sm' | 'md'
  suggestions?: ReadonlyArray<string>
  className?: string
  autoFocus?: boolean
  id?: string
  name?: string
}

const SIZE_CLASSES: Record<NonNullable<SearchInputProps['size']>, string> = {
  xs: 'input-xs min-h-8 text-xs',
  sm: 'input-sm min-h-10 text-sm',
  md: 'min-h-11 text-sm sm:min-h-10',
}

const LABEL_CLASSES: Record<NonNullable<SearchInputProps['size']>, string> = {
  xs: 'mb-1 block text-[11px] font-medium text-base-content/75',
  sm: 'mb-1 block text-xs font-medium text-base-content/80',
  md: 'mb-1.5 block text-sm font-medium text-base-content',
}

// Kolom pencarian reusable berukuran kecil (input-sm DaisyUI) dengan ikon kaca pembesar di kiri
// dan tombol hapus (X) di kanan saat ada teks yang diketik.
export function SearchInput({
  value,
  onChange,
  onClear,
  label,
  placeholder = 'Cari data...',
  ariaLabel,
  disabled = false,
  size = 'sm',
  suggestions,
  className = '',
  autoFocus = false,
  id,
  name,
}: SearchInputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId
  const datalistId = `${inputId}-suggestions`
  const inputRef = useRef<HTMLInputElement>(null)
  const hasValue = value.length > 0
  const hasSuggestions = Boolean(suggestions && suggestions.length > 0)

  const handleClear = () => {
    if (onClear) {
      onClear()
    } else {
      onChange('')
    }
    // Kembalikan fokus ke kolom pencarian agar pengguna bisa langsung mengetik kata kunci baru
    inputRef.current?.focus()
  }

  const inputControl = (
    <label
      className={`input ${SIZE_CLASSES[size]} flex w-full items-center gap-2 bg-base-100 text-base-content ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      } ${label ? '' : className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-base-content/50" aria-hidden="true" />
      <input
        ref={inputRef}
        id={inputId}
        name={name}
        type="search"
        list={hasSuggestions ? datalistId : undefined}
        value={value}
        disabled={disabled}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={ariaLabel ?? label ?? placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full min-w-0 grow bg-transparent text-base-content placeholder:text-base-content/50 focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
      />
      {hasValue && !disabled ? (
        <Button
          variant="ghost"
          size="xs"
          shape="circle"
          icon={X}
          onClick={handleClear}
          className="size-5 p-0 text-base-content/60 hover:text-base-content"
          aria-label="Hapus pencarian"
          title="Hapus pencarian"
        />
      ) : null}
    </label>
  )

  return (
    <div className={label ? `w-full ${className}` : 'w-full'}>
      {label ? (
        <label htmlFor={inputId} className={LABEL_CLASSES[size]}>
          {label}
        </label>
      ) : null}
      {inputControl}
      {hasSuggestions && suggestions ? (
        <datalist id={datalistId}>
          {suggestions.map((item) => (
            <option key={item} value={item} />
          ))}
        </datalist>
      ) : null}
    </div>
  )
}
