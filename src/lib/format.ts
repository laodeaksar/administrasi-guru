// Fungsi bantu pemformatan tanggal, waktu, persen, dan angka berbahasa Indonesia
// Dibuat konsisten antara server (SSR) dan browser agar tidak memicu perbedaan hidrasi

export type DateFormatStyle = 'short' | 'medium' | 'long' | 'full'

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/
const NAIVE_DATETIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/

interface ParsedDateResult {
  date: Date
  useUtc: boolean
}

function parseDateValue(value: Date | string | number | null | undefined): ParsedDateResult | null {
  if (value === null || value === undefined || value === '') {
    return null
  }

  if (typeof value === 'string') {
    const trimmed = value.trim()

    // String tanggal saja (YYYY-MM-DD) selalu diurai di UTC agar tidak bergeser hari antar zona waktu
    const dateOnlyMatch = DATE_ONLY_REGEX.exec(trimmed)
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1])
      const month = Number(dateOnlyMatch[2]) - 1
      const day = Number(dateOnlyMatch[3])
      return { date: new Date(Date.UTC(year, month, day)), useUtc: true }
    }

    // String tanggal-waktu tanpa zona waktu (YYYY-MM-DDTHH:mm:ss) juga dijaga di UTC agar identik SSR & browser
    const naiveMatch = NAIVE_DATETIME_REGEX.exec(trimmed)
    if (naiveMatch) {
      const year = Number(naiveMatch[1])
      const month = Number(naiveMatch[2]) - 1
      const day = Number(naiveMatch[3])
      const hour = Number(naiveMatch[4])
      const minute = Number(naiveMatch[5])
      const second = naiveMatch[6] ? Number(naiveMatch[6]) : 0
      return { date: new Date(Date.UTC(year, month, day, hour, minute, second)), useUtc: true }
    }
  }

  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) {
    return null
  }
  return { date, useUtc: false }
}

// Memformat tanggal ke format lokal Indonesia (contoh: 3 Des 2026 atau Kamis, 3 Desember 2026)
export function formatDate(
  value: Date | string | number | null | undefined,
  style: DateFormatStyle = 'medium',
  timeZone?: string,
): string {
  const parsed = parseDateValue(value)
  if (!parsed) {
    return '-'
  }

  const resolvedTimeZone = timeZone ?? (parsed.useUtc ? 'UTC' : 'Asia/Jakarta')

  const optionsMap: Record<DateFormatStyle, Intl.DateTimeFormatOptions> = {
    short: { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: resolvedTimeZone },
    medium: { day: 'numeric', month: 'short', year: 'numeric', timeZone: resolvedTimeZone },
    long: { day: 'numeric', month: 'long', year: 'numeric', timeZone: resolvedTimeZone },
    full: {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: resolvedTimeZone,
    },
  }

  return new Intl.DateTimeFormat('id-ID', optionsMap[style]).format(parsed.date)
}

// Memformat tanggal beserta jam secara deterministik (contoh: 3 Des 2026, 08.30)
export function formatDateTime(
  value: Date | string | number | null | undefined,
  timeZone?: string,
): string {
  const parsed = parseDateValue(value)
  if (!parsed) {
    return '-'
  }

  const resolvedTimeZone = timeZone ?? (parsed.useUtc ? 'UTC' : 'Asia/Jakarta')
  const parts = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: resolvedTimeZone,
  }).formatToParts(parsed.date)

  const partMap = new Map(parts.map((part) => [part.type, part.value]))
  const day = partMap.get('day') ?? ''
  const month = partMap.get('month') ?? ''
  const year = partMap.get('year') ?? ''
  const hour = partMap.get('hour') ?? '00'
  const minute = partMap.get('minute') ?? '00'

  return `${day} ${month} ${year}, ${hour}.${minute}`
}

export interface FormatPercentOptions {
  // Jika true, angka 0.85 dianggap 85%. Jika false (bawaan), angka 85 dianggap 85%.
  fromRatio?: boolean
  // Jumlah angka maksimal di belakang koma (bawaan 1, contoh: 87,5%)
  maximumFractionDigits?: number
}

// Memformat persentase memakai tanda koma Indonesia (contoh: 87,5% atau 100%)
export function formatPercent(
  value: number | null | undefined,
  options: FormatPercentOptions = {},
): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return '-'
  }

  const { fromRatio = false, maximumFractionDigits = 1 } = options
  const ratioValue = fromRatio ? value : value / 100

  return new Intl.NumberFormat('id-ID', {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(ratioValue)
}

// Memformat angka standar Indonesia (contoh: 1.250 atau 85,5)
export function formatNumber(
  value: number | null | undefined,
  maximumFractionDigits = 2,
): string {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return '-'
  }

  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  }).format(value)
}
