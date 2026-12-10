import type { LucideIcon } from 'lucide-react'

export type TabsSize = 'xs' | 'sm' | 'md'

export interface TabItem<TValue extends string = string> {
  value: TValue
  label: string
  icon?: LucideIcon
  disabled?: boolean
}

export interface TabsProps<TValue extends string = string> {
  items: ReadonlyArray<TabItem<TValue>>
  value: TValue
  onChange: (value: TValue) => void
  size?: TabsSize
  ariaLabel?: string
  className?: string
}

const SIZE_CLASSES: Record<TabsSize, string> = {
  xs: 'tabs-xs',
  sm: 'tabs-sm',
  md: 'tabs-md',
}

// Komponen Tab kotak reusable berbasis DaisyUI tabs-box (bawaan ukuran sm)
export function Tabs<TValue extends string = string>({
  items,
  value,
  onChange,
  size = 'sm',
  ariaLabel = 'Pilihan tab',
  className = '',
}: TabsProps<TValue>) {
  return (
    <div className="max-w-full shrink-0 overflow-x-auto">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`tabs tabs-box inline-flex flex-nowrap bg-base-200 ${SIZE_CLASSES[size]} ${className}`}
      >
        {items.map((item) => {
          const Icon = item.icon
          const isActive = item.value === value

          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-disabled={item.disabled}
              disabled={item.disabled}
              onClick={() => {
                if (!item.disabled && !isActive) {
                  onChange(item.value)
                }
              }}
              className={`tab shrink-0 flex-nowrap gap-1.5 whitespace-nowrap font-medium transition-colors ${
                isActive
                  ? 'tab-active [--tab-bg:var(--color-primary)] bg-primary text-primary-content hover:text-primary-content'
                  : 'text-base-content/70 hover:text-base-content'
              } ${item.disabled ? 'tab-disabled cursor-not-allowed opacity-50' : ''}`}
            >
              {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> : null}
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
