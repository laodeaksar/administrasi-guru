import { Search, X } from 'lucide-react'
import { useRef } from 'react'

export interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  onClear?: () => void
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  className?: string
  autoFocus?: boolean
  id?: string
  name?: string
}

// Kolom pencarian reusable berukuran kecil (input-sm DaisyUI) dengan ikon kaca pembesar di kiri
// dan tombol hapus (X) di kanan saat ada teks yang diketik.
export function SearchInput({
  value,
  onChange,
  onClear,
  placeholder = 'Cari data...',
  ariaLabel,
  disabled = false,
  className = '',
  autoFocus = false,
  id,
  name,
}: SearchInputProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const hasValue = value.length > 0

  const handleClear = () => {
    if (onClear) {
      onClear()
    } else {
      onChange('')
    }
    // Kembalikan fokus ke kolom pencarian agar pengguna bisa langsung mengetik kata kunci baru
    inputRef.current?.focus()
  }

  return (
    <label
      className={`input input-sm flex w-full items-center gap-2 border-base-300 bg-base-100 text-base-content focus-within:border-primary ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      } ${className}`}
    >
      <Search className="h-4 w-4 shrink-0 text-base-content/50" aria-hidden="true" />
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="search"
        value={value}
        disabled={disabled}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={ariaLabel ?? placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full min-w-0 grow bg-transparent text-sm text-base-content placeholder:text-base-content/50 focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
      />
      {hasValue && !disabled ? (
        <button
          type="button"
          onClick={handleClear}
          className="btn btn-ghost btn-xs btn-circle h-5 min-h-0 w-5 shrink-0 p-0 text-base-content/60 hover:text-base-content"
          aria-label="Hapus pencarian"
          title="Hapus pencarian"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </label>
  )
}
