import { CheckCircle2, Circle } from 'lucide-react'
import { evaluatePasswordRules } from '@/shared/schemas/password'

export type PasswordPopoverPlacement = 'top' | 'bottom'

export interface PasswordRequirementsPopoverProps {
  password: string
  open: boolean
  placement?: PasswordPopoverPlacement
  inline?: boolean
}

// Daftar syarat kata sandi yang muncul saat kolom kata sandi dipilih.
// Mendukung mode melayang (bawaan) maupun mode inline di dalam modal agar tidak terpotong oleh scroll.
export function PasswordRequirementsPopover({
  password,
  open,
  placement = 'top',
  inline = false,
}: PasswordRequirementsPopoverProps) {
  if (!open) {
    return null
  }

  const rules = evaluatePasswordRules(password)
  const positionClass = placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
  const containerClass = inline
    ? 'mt-2 rounded-field border border-base-300 bg-base-200/50 p-3 text-base-content'
    : `animate-modal-center absolute right-0 left-0 z-30 rounded-box border border-base-300 bg-base-100 p-3.5 text-base-content ${positionClass}`

  return (
    <div role="status" aria-live="polite" className={containerClass}>
      <p className="mb-2 text-xs font-semibold text-base-content/80">
        Syarat kata sandi:
      </p>
      <ul className="space-y-1.5">
        {rules.map((rule) => (
          <li key={rule.id} className="flex items-center gap-2 text-xs">
            {rule.met ? (
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-success transition-colors"
                aria-hidden="true"
              />
            ) : (
              <Circle
                className="h-4 w-4 shrink-0 text-base-content/40 transition-colors"
                aria-hidden="true"
              />
            )}
            <span className={rule.met ? 'font-medium text-base-content' : 'text-base-content/70'}>
              {rule.label}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
