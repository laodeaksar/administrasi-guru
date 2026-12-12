import { formatDate } from '@/lib/format'

// Helper pemformatan tanggal Indonesia khusus tampilan fitur Jurnal Mengajar

export function formatIndonesianDate(isoDate: string): string {
  const formatted = formatDate(isoDate, 'full')
  return formatted === '-' ? isoDate : formatted
}

export function formatShortIndonesianDate(isoDate: string): string {
  const formatted = formatDate(isoDate, 'medium')
  return formatted === '-' ? isoDate : formatted
}
