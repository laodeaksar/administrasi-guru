import { getPasswordStrength, type PasswordStrengthLevel } from '@/shared/schemas/password'

export interface PasswordStrengthIndicatorProps {
  password: string
}

const LEVEL_CONFIG: Record<
  PasswordStrengthLevel,
  { activeSegments: number; barClass: string; textClass: string }
> = {
  weak: {
    activeSegments: 1,
    barClass: 'bg-error',
    textClass: 'text-error',
  },
  medium: {
    activeSegments: 2,
    barClass: 'bg-warning',
    textClass: 'text-warning',
  },
  strong: {
    activeSegments: 3,
    barClass: 'bg-success',
    textClass: 'text-success',
  },
}

// Indikator kekuatan kata sandi (Lemah, Sedang, Kuat) dengan warna murni dari tema DaisyUI
export function PasswordStrengthIndicator({ password }: PasswordStrengthIndicatorProps) {
  if (!password) {
    return null
  }

  const strength = getPasswordStrength(password)
  const config = LEVEL_CONFIG[strength.level]

  return (
    <div className="mt-2 space-y-1.5" aria-live="polite">
      <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((segment) => (
          <div
            key={segment}
            className={`h-1.5 rounded-full transition-colors duration-200 ${
              segment <= config.activeSegments ? config.barClass : 'bg-base-300'
            }`}
          />
        ))}
      </div>

      <div className="flex items-center justify-between text-xs">
        <span className="text-base-content/70">Kekuatan kata sandi</span>
        <span className={`font-semibold tabular-nums ${config.textClass}`}>
          {strength.label} ({strength.metCount}/{strength.totalCount})
        </span>
      </div>
    </div>
  )
}
