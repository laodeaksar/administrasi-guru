import { Eye, EyeOff } from 'lucide-react'
import {
  type ChangeEvent,
  type FocusEvent,
  type FocusEventHandler,
  type InputHTMLAttributes,
  type ReactNode,
  useId,
  useState,
} from 'react'
import { extractFieldError } from '@/components/form/field-error'
import { Button } from '@/components/ui/button'

export type TextInputType =
  | 'text'
  | 'email'
  | 'password'
  | 'tel'
  | 'search'
  | 'time'
  | 'url'
  | 'date'
  | 'datetime-local'
  | 'month'

export type InputType = TextInputType | 'number'

export type InputSize = 'xs' | 'sm' | 'md'

// Kontrak minimal field teks/tanggal TanStack React Form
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

// Alias tipe agar tetap jelas untuk pemakaian tanggal
export type DateFieldApi = TextFieldApi

// Kontrak minimal field angka TanStack React Form
export interface NumberFieldApi {
  name: string
  state: {
    value: number | ''
    meta: {
      isTouched: boolean
      errors: ReadonlyArray<unknown>
    }
  }
  handleChange: (value: number | '') => void
  handleBlur: () => void
}

interface InputBaseProps {
  placeholder?: string
  helperText?: ReactNode
  validatorHint?: string
  // Teks satuan opsional di samping kanan kotak isian (misalnya "kali")
  suffix?: ReactNode
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
  hideLabel?: boolean
  ariaLabel?: string
  title?: string
  size?: InputSize
  // Jika false, w-full dilepas agar lebar bisa diatur manual (misalnya w-28, w-36, w-44)
  fullWidth?: boolean
  className?: string
  inputClassName?: string
  id?: string
  min?: number | string
  max?: number | string
  step?: number | 'any'
  minLength?: number
  maxLength?: number
  pattern?: string
  inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode']
  autoComplete?: string
  onBlur?: FocusEventHandler<HTMLInputElement>
  onFocus?: FocusEventHandler<HTMLInputElement>
}

export interface InputStandaloneProps extends InputBaseProps {
  field?: undefined
  type?: InputType
  value: string
  onChange: (value: string) => void
  label?: ReactNode
  error?: string
  // Menandai garis tepi merah saat pesan error ditampilkan di tempat lain (misalnya sel tabel input nilai)
  invalid?: boolean
  name?: string
  showErrorAlways?: never
}

export interface InputFormTextProps extends InputBaseProps {
  field: TextFieldApi
  type?: TextInputType
  label: string
  value?: never
  onChange?: never
  error?: never
  invalid?: never
  name?: never
  showErrorAlways?: boolean
}

export interface InputFormNumberProps extends InputBaseProps {
  field: NumberFieldApi
  type: 'number'
  label: string
  value?: never
  onChange?: never
  error?: never
  invalid?: never
  name?: never
  min?: number
  max?: number
  showErrorAlways?: boolean
}

export type InputProps = InputStandaloneProps | InputFormTextProps | InputFormNumberProps

// Skala ukuran tunggal untuk mode biasa maupun mode formulir
const SIZE_CLASSES: Record<InputSize, string> = {
  xs: 'input-xs min-h-8 text-xs',
  sm: 'input-sm min-h-10 text-sm',
  md: 'min-h-11 text-sm sm:min-h-10',
}

const LABEL_CLASSES: Record<InputSize, string> = {
  xs: 'mb-1 block text-[11px] font-medium text-base-content/75',
  sm: 'mb-1 block text-xs font-medium text-base-content/80',
  md: 'mb-1.5 block text-sm font-medium text-base-content',
}

const TABULAR_NUMS_TYPES = new Set<InputType>([
  'number',
  'date',
  'datetime-local',
  'month',
  'time',
])

function isNumberFormProps(props: InputProps): props is InputFormNumberProps {
  return Boolean(props.field && props.type === 'number')
}

function resolveDefaultValidatorHint(
  type: InputType,
  label: string,
  required: boolean,
  min?: number | string,
  max?: number | string,
): string {
  if (type === 'number') {
    if (min !== undefined && max !== undefined) {
      return `${label} harus di antara ${min} sampai ${max}`
    }
    if (min !== undefined) return `${label} minimal ${min}`
    if (max !== undefined) return `${label} maksimal ${max}`
    return `${label} wajib diisi angka yang valid`
  }
  if (type === 'date' || type === 'month') {
    return required ? `${label} wajib diisi` : `${label} tidak valid`
  }
  if (type === 'email') {
    return 'Masukkan alamat email yang valid'
  }
  return required ? `${label} wajib diisi` : `${label} belum sesuai format`
}

// Komponen kotak isian Input tunggal berbasis DaisyUI + validator untuk seluruh aplikasi:
// - Mode biasa (tanpa `field`): menerima `value` & `onChange`, ukuran bawaan `sm`.
// - Mode formulir (dengan `field` TanStack React Form): mendukung teks, angka, tanggal, dan kata sandi, ukuran bawaan `md`.
export function Input(props: InputProps) {
  const generatedId = useId()
  const inputId = props.id ?? generatedId
  const errorId = `${inputId}-error`
  const [showPassword, setShowPassword] = useState(false)

  const isFormMode = Boolean(props.field)
  const isFormNumber = isNumberFormProps(props)
  const type: InputType = props.type ?? 'text'
  const isPassword = type === 'password'
  const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type

  const size: InputSize = props.size ?? (isFormMode ? 'md' : 'sm')
  const fullWidth = props.fullWidth ?? true
  const required = props.required ?? false
  const disabled = props.disabled ?? false
  const readOnly = props.readOnly ?? false
  const hideLabel = props.hideLabel ?? false
  const className = props.className ?? ''
  const inputClassName = props.inputClassName ?? ''

  const label = props.label
  const helperText = props.helperText
  const suffix = props.suffix
  const name = props.field ? props.field.name : props.name

  const errorMessage = props.field
    ? props.showErrorAlways || props.field.state.meta.isTouched
      ? extractFieldError(props.field.state.meta.errors)
      : undefined
    : props.error
  const isInvalid = Boolean(errorMessage || (!props.field && props.invalid))

  const labelTextForHint =
    typeof label === 'string' ? label : (props.ariaLabel ?? 'Isian')
  const hintMessage =
    errorMessage ??
    props.validatorHint ??
    resolveDefaultValidatorHint(type, labelTextForHint, required, props.min, props.max)

  const hasChrome =
    isFormMode ||
    Boolean(label || helperText || errorMessage || props.validatorHint || suffix || required)
  const resolvedAriaLabel = props.ariaLabel ?? (typeof label === 'string' ? label : undefined)

  const currentValue = isFormNumber
    ? props.field.state.value === '' || Number.isNaN(props.field.state.value)
      ? ''
      : props.field.state.value
    : props.field
      ? (props.field.state.value ?? '')
      : props.value

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const raw = event.target.value
    if (isFormNumber) {
      if (raw === '') {
        props.field.handleChange('')
        return
      }
      const parsed = Number(raw)
      props.field.handleChange(Number.isNaN(parsed) ? '' : parsed)
      return
    }
    if (props.field) {
      props.field.handleChange(raw)
      return
    }
    props.onChange(raw)
  }

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    props.field?.handleBlur()
    props.onBlur?.(event)
  }

  const tabularClass = TABULAR_NUMS_TYPES.has(type) ? 'tabular-nums' : ''
  const widthClass = fullWidth ? 'w-full' : ''
  const extraClass = hasChrome ? inputClassName : `${className} ${inputClassName}`

  const sharedInputProps = {
    id: inputId,
    name,
    type: effectiveType,
    value: currentValue,
    placeholder: props.placeholder,
    title: props.title,
    min: props.min,
    max: props.max,
    step: isFormNumber ? (props.step ?? 'any') : props.step,
    minLength: props.minLength,
    maxLength: props.maxLength,
    pattern: props.pattern,
    inputMode: isFormNumber ? (props.inputMode ?? 'decimal') : props.inputMode,
    autoComplete: props.autoComplete,
    required,
    disabled,
    readOnly,
    'aria-label': label ? undefined : resolvedAriaLabel,
    'aria-invalid': isInvalid,
    'aria-describedby': errorMessage ? errorId : undefined,
    onChange: handleChange,
    onFocus: props.onFocus,
    onBlur: handleBlur,
  }

  const inputElement = isPassword ? (
    <div
      className={`input validator bg-base-100 text-base-content ${SIZE_CLASSES[size]} ${widthClass} ${extraClass}`.trim()}
    >
      <input {...sharedInputProps} className="grow" />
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
      {...sharedInputProps}
      className={`input validator bg-base-100 text-base-content ${SIZE_CLASSES[size]} ${tabularClass} ${widthClass} ${extraClass}`.trim()}
    />
  )

  if (!hasChrome) {
    return inputElement
  }

  return (
    <div className={`${fullWidth ? 'w-full' : 'inline-block'} ${className}`.trim()}>
      {label ? (
        <label htmlFor={inputId} className={hideLabel ? 'sr-only' : LABEL_CLASSES[size]}>
          <span>{label}</span>
          {required ? (
            <span className="ml-1 text-error" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      {suffix ? (
        <div className="validator flex items-center gap-2">
          {inputElement}
          <span className="shrink-0 text-xs text-base-content/65">{suffix}</span>
        </div>
      ) : (
        inputElement
      )}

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
