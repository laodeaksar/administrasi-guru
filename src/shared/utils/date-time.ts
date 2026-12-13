// Fungsi bantu tanggal dan jam murni (tanpa ketergantungan lingkungan) untuk layar dan server

// Mendapatkan tanggal hari ini dalam format YYYY-MM-DD sesuai zona waktu lokal perangkat
export function getTodayIsoDate(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Mendapatkan tanggal hari ini dalam format YYYY-MM-DD pada zona waktu tertentu (misalnya Asia/Jakarta)
export function getTodayIsoDateInTimeZone(timeZone: string, now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now)
    const year = parts.find((p) => p.type === 'year')?.value
    const month = parts.find((p) => p.type === 'month')?.value
    const day = parts.find((p) => p.type === 'day')?.value
    if (year && month && day) {
      return `${year}-${month}-${day}`
    }
  } catch {
    // Fallback ke tanggal lokal bila zona waktu tidak didukung runtime
  }
  return getTodayIsoDate()
}

// Mendapatkan bulan berjalan dalam format YYYY-MM sesuai zona waktu lokal perangkat
export function getCurrentYearMonth(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  return `${year}-${month}`
}

// Mengambil nomor hari ISO (1 = Senin .. 7 = Minggu) dari objek Date berbasis UTC
export function getIsoWeekdayFromUtcDate(date: Date): number {
  const day = date.getUTCDay()
  return day === 0 ? 7 : day
}

// Mengambil nomor hari ISO (1 = Senin .. 7 = Minggu) dari string tanggal YYYY-MM-DD tanpa geser zona waktu
export function getIsoWeekdayFromDateString(isoDate: string): number {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return 1
  return getIsoWeekdayFromUtcDate(new Date(Date.UTC(y, m - 1, d)))
}

// Menghitung tanggal (YYYY-MM-DD) untuk nomor hari ISO (1 = Senin .. 7 = Minggu)
// pada minggu berjalan (Senin–Minggu) berdasarkan zona waktu lokal perangkat
export function getDateForWeekdayInCurrentWeek(dayOfWeek: number): string {
  const now = new Date()
  const jsDay = now.getDay()
  const todayIsoWeekday = jsDay === 0 ? 7 : jsDay
  const targetDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + (dayOfWeek - todayIsoWeekday),
  )
  const year = targetDate.getFullYear()
  const month = String(targetDate.getMonth() + 1).padStart(2, '0')
  const day = String(targetDate.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Menyeragamkan format jam dari kolom TIME database (HH:mm:ss -> HH:mm)
export function normalizeTimeHHMM(rawTime: string): string {
  return rawTime.trim().slice(0, 5)
}
