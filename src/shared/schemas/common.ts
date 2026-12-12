import { z } from 'zod'

// Pola regex standar tanggal dan bulan ISO yang dipakai seragam oleh seluruh skema Zod
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/
export const ISO_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

// Skema parameter URL tanggal opsional (nilai tidak valid diganti string kosong, bukan error)
export const optionalIsoDateSchema = z
  .string()
  .optional()
  .default('')
  .transform((val) => (ISO_DATE_REGEX.test(val.trim()) ? val.trim() : ''))
  .catch('')

// Skema parameter URL bulan YYYY-MM opsional (nilai tidak valid diganti string kosong, bukan error)
export const optionalIsoMonthSchema = z
  .string()
  .optional()
  .default('')
  .transform((val) => {
    const trimmed = val.trim()
    return ISO_MONTH_REGEX.test(trimmed) ? trimmed : ''
  })
  .catch('')

// Skema kolom tanggal wajib dalam format YYYY-MM-DD
export function requiredIsoDateSchema(message = 'Tanggal wajib diisi dengan format YYYY-MM-DD') {
  return z.string().trim().regex(ISO_DATE_REGEX, message)
}

// Skema kolom bulan wajib dalam format YYYY-MM
export function requiredIsoMonthSchema(message = 'Format bulan harus YYYY-MM') {
  return z.string().trim().regex(ISO_MONTH_REGEX, message)
}
