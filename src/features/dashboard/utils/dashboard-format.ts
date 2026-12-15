// Memformat tanggal ISO (YYYY-MM-DD) menjadi format Indonesia lengkap (mis. Jumat, 4 Desember 2026)
export function formatDashboardDateLong(isoDate: string): string {
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
  if (Number.isNaN(date.getTime())) return isoDate
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

// Memformat bulan (YYYY-MM) menjadi nama bulan dan tahun Indonesia (mis. Desember 2026)
export function formatDashboardMonthLabel(yearMonth: string): string {
  const parts = yearMonth.split('-')
  if (parts.length !== 2) return yearMonth
  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, 1)
  if (Number.isNaN(date.getTime())) return yearMonth
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date)
}

// Memformat angka persentase atau nilai dengan rapi tanpa nol berlebih
export function formatMetricNumber(value: number | null | undefined, suffix = ''): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1)
  return `${text}${suffix}`
}

// Memformat stempel waktu ISO menjadi format tanggal dan jam Indonesia ringkas (mis. 15 Des, 14.00)
export function formatDashboardDateTimeShort(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return 'Tanpa tenggat'
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}
