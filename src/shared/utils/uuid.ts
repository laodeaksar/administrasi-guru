// Pola validasi UUID (v1–v5) terpusat agar dipakai seragam di layar, rute, dan server
export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Memeriksa apakah nilai bertipe string merupakan UUID valid
export function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_REGEX.test(value))
}
