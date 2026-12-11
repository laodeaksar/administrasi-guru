// Fungsi format nilai dan indeks statistik untuk fitur Analisis Butir Soal, Remedial, & Pengayaan

export function formatIndexValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return value.toFixed(2).replace('.', ',')
}

export function formatScoreValue(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—'
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace('.', ',')
}
