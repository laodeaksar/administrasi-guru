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
  // Teks satuan opsional di samping kanan kotak isian (misalnya "kali")
  suffix?: ReactNode
  required?: boolean
  disabled?: boolean
  readOnly?: boolean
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
  validatorHint?: never
  showErrorAlways?: never
  hideLabel?: never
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
  validatorHint?: string
  showErrorAlways?: boolean
  hideLabel?: boolean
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
  validatorHint?: string
  showErrorAlways?: boolean
  hideLabel?: boolean
}

export type InputProps = InputStandaloneProps | InputFormTextProps | InputFormNumberProps

const STANDALONE_SIZE_CLASSES: Record<InputSize, string> = {
  xs: 'input-xs min-h-8 text-xs',
  sm: 'input-sm min-h-10 text-sm',
  md: 'min-h-11 text-sm sm:min-h-10',
}

const FORM_TEXT_SIZE_CLASSES: Record<InputSize, string> = {
  xs: 'input-xs min-h-9 text-xs',
  sm: 'input-sm min-h-10 text-sm',
  md: 'min-h-11 sm:min-h-10',
}

const FORM_NUMBER_SIZE_CLASSES: Record<InputSize, string> = {
  xs: 'input-xs min-h-8 text-xs',
  sm: 'input-sm min-h-10 text-sm',
  md: 'min-h-11 sm:min-h-10',
}

const LABEL_CLASSES: Record<InputSize, string> = {
  xs: 'mb-1 block text-[11px] font-medium text-base-content/75',
  sm: 'mb-1 block text-xs font-medium text-base-content/80',
  md: 'mb-1.5 block text-sm font-medium text-base-content',
}

const TABULAR_NUMS_TYPES = new Set<InputType>(['number', 'date', 'month', 'time'])

function isNumberFormProps(
  props: InputFormTextProps | InputFormNumberProps,
): props is InputFormNumberProps {
  return props.type === 'number'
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

// Komponen kotak isian Input tunggal untuk seluruh aplikasi:
// - Mode mandiri (tanpa `field`): menerima `value` & `onChange`, ukuran bawaan `sm`.
// - Mode form (dengan `field` TanStack React Form): menggantikan TextField, NumberField, dan DateField, ukuran bawaan `md`.
export function Input(props: InputProps) {
  const generatedId = useId()
  const inputId = props.id ?? generatedId
  const errorId = `${inputId}-error`
  const [showPassword, setShowPassword] = useState(false)

  // Mode Form (terhubung ke TanStack React Form)
  if (props.field) {
    const type: InputType = props.type ?? 'text'
    const isNumber = isNumberFormProps(props)
    const isPassword = type === 'password'
    const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type

    const {
      label,
      placeholder,
      helperText,
      validatorHint,
      suffix,
      required = false,
      disabled = false,
      readOnly = false,
      showErrorAlways = false,
      hideLabel = false,
      size = 'md',
      fullWidth = true,
      className = '',
      inputClassName = '',
      min,
      max,
      step,
      minLength,
      maxLength,
      pattern,
      inputMode,
      autoComplete,
      title,
      onFocus,
      onBlur,
    } = props

    const rawError = extractFieldError(props.field.state.meta.errors)
    const errorMessage = showErrorAlways || props.field.state.meta.isTouched ? rawError : undefined
    const hintMessage =
      errorMessage ??
      validatorHint ??
      resolveDefaultValidatorHint(type, label, required, min, max)

    const sizeClass = isNumber ? FORM_NUMBER_SIZE_CLASSES[size] : FORM_TEXT_SIZE_CLASSES[size]
    const tabularClass = TABULAR_NUMS_TYPES.has(type) ? 'tabular-nums' : ''
    const widthClass = fullWidth ? 'w-full' : ''

    const currentValue = isNumber
      ? props.field.state.value === '' || Number.isNaN(props.field.state.value)
        ? ''
        : props.field.state.value
      : (props.field.state.value ?? '')

    const handleFormChange = (event: ChangeEvent<HTMLInputElement>) => {
      const raw = event.target.value
      if (isNumber) {
        if (raw === '') {
          props.field.handleChange('')
          return
        }
        const parsed = Number(raw)
        props.field.handleChange(Number.isNaN(parsed) ? '' : parsed)
        return
      }
      props.field.handleChange(raw)
    }

    const handleFormBlur = (event: FocusEvent<HTMLInputElement>) => {
      props.field.handleBlur()
      onBlur?.(event)
    }

    const sharedInputProps = {
      id: inputId,
      name: props.field.name,
      type: effectiveType,
      value: currentValue,
      placeholder,
      title,
      min,
      max,
      step: isNumber ? (step ?? 'any') : step,
      minLength,
      maxLength,
      pattern,
      inputMode: isNumber ? (inputMode ?? 'decimal') : inputMode,
      autoComplete,
      required,
      disabled,
      readOnly,
      'aria-invalid': Boolean(errorMessage),
      'aria-describedby': errorMessage ? errorId : undefined,
      onChange: handleFormChange,
      onFocus,
      onBlur: handleFormBlur,
    }

    const fieldInputElement = isPassword ? (
      <div
        className={`input validator bg-base-100 text-base-content ${sizeClass} ${widthClass} ${inputClassName}`.trim()}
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
        className={`input validator bg-base-100 text-base-content ${sizeClass} ${tabularClass} ${widthClass} ${inputClassName}`.trim()}
      />
    )

    return (
      <div className={`${fullWidth ? 'w-full' : 'inline-block'} ${className}`.trim()}>
        <label htmlFor={inputId} className={hideLabel ? 'sr-only' : LABEL_CLASSES[size]}>
          <span>{label}</span>
          {required ? (
            <span className="ml-1 text-error" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>

        {suffix ? (
          <div className="flex items-center gap-2">
            {fieldInputElement}
            <span className="shrink-0 text-xs text-base-content/65">{suffix}</span>
          </div>
        ) : (
          fieldInputElement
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

  // Mode Mandiri (tanpa field TanStack React Form)
  const {
    value,
    onChange,
    type = 'text',
    label,
    placeholder,
    helperText,
    error,
    invalid = false,
    suffix,
    required = false,
    disabled = false,
    readOnly = false,
    ariaLabel,
    title,
    size = 'sm',
    fullWidth = true,
    className = '',
    inputClassName = '',
    name,
    min,
    max,
    step,
    minLength,
    maxLength,
    pattern,
    inputMode,
    autoComplete,
    onBlur,
    onFocus,
  } = props

  const hasChrome = Boolean(label || helperText || error || suffix)
  const isInvalid = Boolean(error || invalid)
  const isPassword = type === 'password'
  const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type
  const resolvedAriaLabel = ariaLabel ?? (typeof label === 'string' ? label : undefined)
  const borderClass = isInvalid ? 'input-error border-error' : 'border-base-300'
  const tabularClass = TABULAR_NUMS_TYPES.has(type) ? 'tabular-nums' : ''
  const widthClass = fullWidth ? 'w-full' : ''
  const extraClass = hasChrome ? inputClassName : `${className} ${inputClassName}`

  const standaloneInputProps = {
    id: inputId,
    name,
    type: effectiveType,
    value,
    placeholder,
    title,
    min,
    max,
    step,
    minLength,
    maxLength,
    pattern,
    inputMode,
    autoComplete,
    required,
    disabled,
    readOnly,
    'aria-label': label ? undefined : resolvedAriaLabel,
    'aria-invalid': isInvalid ? true : undefined,
    'aria-describedby': error ? errorId : undefined,
    onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.target.value),
    onBlur,
    onFocus,
  }

  const inputElement = isPassword ? (
    <div
      className={`input bg-base-100 text-base-content ${borderClass} ${STANDALONE_SIZE_CLASSES[size]} ${widthClass} ${extraClass}`.trim()}
    >
      <input {...standaloneInputProps} className="grow" />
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
      {...standaloneInputProps}
      className={`input bg-base-100 text-base-content ${borderClass} ${STANDALONE_SIZE_CLASSES[size]} ${tabularClass} ${widthClass} ${extraClass}`.trim()}
    />
  )

  if (!hasChrome) {
    return inputElement
  }

  return (
    <div className={`${fullWidth ? 'w-full' : 'inline-block'} ${className}`.trim()}>
      {label ? (
        <label htmlFor={inputId} className={LABEL_CLASSES[size]}>
          <span>{label}</span>
          {required ? (
            <span className="ml-1 text-error" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      {suffix ? (
        <div className="flex items-center gap-2">
          {inputElement}
          <span className="shrink-0 text-xs text-base-content/65">{suffix}</span>
        </div>
      ) : (
        inputElement
      )}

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
