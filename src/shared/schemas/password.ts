import { z } from 'zod'

// Satu sumber kebenaran untuk syarat kata sandi (dipakai di popover, indicator, form, dan server)
export const PASSWORD_MIN_LENGTH = 8

export interface PasswordRuleDefinition {
  id: 'minLength' | 'uppercase' | 'lowercase' | 'number' | 'symbol'
  label: string
  test: (value: string) => boolean
}

export const PASSWORD_RULES: ReadonlyArray<PasswordRuleDefinition> = [
  {
    id: 'minLength',
    label: `Minimal ${PASSWORD_MIN_LENGTH} karakter`,
    test: (value) => value.length >= PASSWORD_MIN_LENGTH,
  },
  {
    id: 'uppercase',
    label: 'Mengandung huruf besar (A-Z)',
    test: (value) => /[A-Z]/.test(value),
  },
  {
    id: 'lowercase',
    label: 'Mengandung huruf kecil (a-z)',
    test: (value) => /[a-z]/.test(value),
  },
  {
    id: 'number',
    label: 'Mengandung angka (0-9)',
    test: (value) => /[0-9]/.test(value),
  },
  {
    id: 'symbol',
    label: 'Mengandung simbol (!@#$%^&*, dll.)',
    test: (value) => /[^A-Za-z0-9\s]/.test(value),
  },
] as const

// Skema Zod kata sandi untuk validasi di layar dan di server
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Kata sandi minimal ${PASSWORD_MIN_LENGTH} karakter`)
  .regex(/[A-Z]/, 'Kata sandi harus mengandung huruf besar')
  .regex(/[a-z]/, 'Kata sandi harus mengandung huruf kecil')
  .regex(/[0-9]/, 'Kata sandi harus mengandung angka')
  .regex(/[^A-Za-z0-9\s]/, 'Kata sandi harus mengandung simbol')

export interface PasswordRuleEvaluation {
  id: PasswordRuleDefinition['id']
  label: string
  met: boolean
}

// Mengevaluasi tiap syarat kata sandi satu per satu
export function evaluatePasswordRules(password: string): PasswordRuleEvaluation[] {
  return PASSWORD_RULES.map((rule) => ({
    id: rule.id,
    label: rule.label,
    met: rule.test(password),
  }))
}

export type PasswordStrengthLevel = 'weak' | 'medium' | 'strong'

export interface PasswordStrengthResult {
  level: PasswordStrengthLevel
  label: 'Lemah' | 'Sedang' | 'Kuat'
  metCount: number
  totalCount: number
}

// Aturan pemetaan jumlah syarat terpenuhi (dari 5 syarat) ke tingkat kekuatan kata sandi (disetujui Project Owner):
// - 0 sampai 2 syarat terpenuhi => Lemah
// - 3 sampai 4 syarat terpenuhi => Sedang
// - 5 syarat terpenuhi (semua lulus) => Kuat
export function getPasswordStrength(password: string): PasswordStrengthResult {
  const evaluations = evaluatePasswordRules(password)
  const metCount = evaluations.filter((item) => item.met).length
  const totalCount = evaluations.length

  if (metCount >= totalCount) {
    return {
      level: 'strong',
      label: 'Kuat',
      metCount,
      totalCount,
    }
  }

  if (metCount >= 3) {
    return {
      level: 'medium',
      label: 'Sedang',
      metCount,
      totalCount,
    }
  }

  return {
    level: 'weak',
    label: 'Lemah',
    metCount,
    totalCount,
  }
}
