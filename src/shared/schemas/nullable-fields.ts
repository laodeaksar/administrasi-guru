import { z } from 'zod'

// Helper Zod untuk kolom teks opsional yang idempoten terhadap validasi ganda (client -> JSON null -> server)
export function optionalNullableText(maxLength?: number, maxMessage?: string) {
  const base =
    maxLength !== undefined ? z.string().trim().max(maxLength, maxMessage) : z.string().trim()

  return base.nullish().transform((val) => (val && val.length > 0 ? val : null))
}

// Helper Zod untuk referensi ID UUID opsional yang menerima string kosong, undefined, maupun null
export function optionalNullableUuid(invalidMessage: string) {
  return z
    .string()
    .trim()
    .nullish()
    .transform((val) => (val && val.length > 0 ? val : null))
    .refine((val) => val === null || z.string().uuid().safeParse(val).success, invalidMessage)
}
