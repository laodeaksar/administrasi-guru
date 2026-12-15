import { createHash } from 'node:crypto'
import { inArray, lt, sql } from 'drizzle-orm'
import { getDb } from '@/server/db/client'
import { loginAttempts } from '@/server/db/schema'

// Aturan pembatasan percobaan masuk berbasis database (berlaku konsisten lintas instance serverless)
const LOGIN_WINDOW_MS = 15 * 60 * 1000 // Jendela pengamatan 15 menit
const CLEANUP_RETENTION_MS = 24 * 60 * 60 * 1000 // Bersihkan catatan lama di atas 24 jam
const CLEANUP_MIN_INTERVAL_MS = 10 * 60 * 1000 // Paling sering 10 menit sekali per instance

// Ambang gagal sebelum jeda bertahap aktif:
// - Kombinasi IP + pengenal (email/NISN): 5 gagal / 15 menit -> mencegah brute-force akun dari satu IP
// - Pengenal saja (lintas IP): 10 gagal / 15 menit -> mencegah serangan terdistribusi tanpa mengunci pengguna sah terlalu cepat
// - IP saja (lintas akun): 15 gagal / 15 menit -> mencegah password spraying lintas NISN/email
const MAX_FAILS_IP_IDENTIFIER = 5
const MAX_FAILS_IDENTIFIER = 10
const MAX_FAILS_IP = 15

// Jeda bertahap (detik): 1 menit -> 2 menit -> 5 menit -> maksimal 15 menit (tidak pernah terkunci permanen)
const BACKOFF_SECONDS = [60, 120, 300, 900] as const

let lastCleanupAt = 0

export type LoginRateLimitScope = 'ip_identifier' | 'identifier' | 'ip'

interface BucketConfig {
  scope: LoginRateLimitScope
  key: string
  threshold: number
}

function hashKey(prefix: string, raw: string): string {
  const digest = createHash('sha256').update(raw).digest('hex')
  return `${prefix}:${digest}`
}

function normalizeIdentifier(identifier: string): string {
  return identifier.trim().toLowerCase()
}

// Mengekstrak IP klien dengan prioritas header reverse proxy tepercaya (Vercel / Cloudflare / X-Real-IP / XFF)
export function extractClientIp(headers: Headers): string {
  const candidates = [
    headers.get('x-vercel-forwarded-for'),
    headers.get('cf-connecting-ip'),
    headers.get('x-real-ip'),
    headers.get('x-forwarded-for'),
  ]

  for (const raw of candidates) {
    if (!raw) continue
    const first = raw.split(',')[0]?.trim()
    if (!first) continue
    const sanitized = first.replace(/[^a-fA-F0-9:.]/g, '').slice(0, 64)
    if (sanitized) {
      return sanitized
    }
  }

  return 'unknown'
}

// Menyamarkan email atau NISN untuk log pemantauan (tanpa pernah mencatat kata sandi atau pengenal utuh)
export function maskLoginIdentifier(identifier: string): string {
  const trimmed = identifier.trim()
  if (!trimmed) return '***'
  const atIndex = trimmed.indexOf('@')
  if (atIndex > 0) {
    const local = trimmed.slice(0, atIndex)
    const domain = trimmed.slice(atIndex + 1)
    const visible = local.slice(0, Math.min(2, local.length))
    return `${visible}***@${domain}`
  }
  if (trimmed.length <= 4) {
    return '***'
  }
  return `***${trimmed.slice(-4)}`
}

export function formatRetryAfterMessage(retryAfterSeconds: number): string {
  const safeSeconds = Math.max(1, Math.ceil(retryAfterSeconds))
  if (safeSeconds < 60) {
    return `Terlalu banyak percobaan masuk yang gagal. Silakan coba lagi dalam ${safeSeconds} detik.`
  }
  const minutes = Math.ceil(safeSeconds / 60)
  return `Terlalu banyak percobaan masuk yang gagal. Silakan coba lagi dalam ${minutes} menit.`
}

function buildBuckets(ip: string, identifier: string): BucketConfig[] {
  const normalizedId = normalizeIdentifier(identifier)
  const buckets: BucketConfig[] = [
    {
      scope: 'ip_identifier',
      key: hashKey('ip_id', `${ip}|${normalizedId}`),
      threshold: MAX_FAILS_IP_IDENTIFIER,
    },
    {
      scope: 'identifier',
      key: hashKey('id', normalizedId),
      threshold: MAX_FAILS_IDENTIFIER,
    },
  ]

  // Hanya aktifkan bucket per-IP jika alamat IP dikenali agar lingkungan tanpa proxy tidak saling mengunci
  if (ip !== 'unknown') {
    buckets.push({
      scope: 'ip',
      key: hashKey('ip', ip),
      threshold: MAX_FAILS_IP,
    })
  }

  return buckets
}

export interface LoginRateLimitCheckResult {
  allowed: boolean
  retryAfterSeconds: number
  blockedScope?: LoginRateLimitScope
}

// Memeriksa apakah IP atau pengenal sedang dalam masa jeda sebelum memproses kredensial
export async function checkLoginRateLimit(params: {
  ip: string
  identifier: string
}): Promise<LoginRateLimitCheckResult> {
  const buckets = buildBuckets(params.ip, params.identifier)
  const keys = buckets.map((b) => b.key)
  const db = getDb()
  const nowMs = Date.now()

  const rows = await db
    .select({
      key: loginAttempts.key,
      scope: loginAttempts.scope,
      blockedUntil: loginAttempts.blockedUntil,
    })
    .from(loginAttempts)
    .where(inArray(loginAttempts.key, keys))

  let maxRetrySeconds = 0
  let blockedScope: LoginRateLimitScope | undefined

  for (const row of rows) {
    if (!row.blockedUntil) continue
    const blockedUntilMs =
      row.blockedUntil instanceof Date
        ? row.blockedUntil.getTime()
        : Date.parse(String(row.blockedUntil))
    if (blockedUntilMs > nowMs) {
      const retrySeconds = Math.ceil((blockedUntilMs - nowMs) / 1000)
      if (retrySeconds > maxRetrySeconds) {
        maxRetrySeconds = retrySeconds
        blockedScope = row.scope as LoginRateLimitScope
      }
    }
  }

  if (maxRetrySeconds > 0) {
    return {
      allowed: false,
      retryAfterSeconds: maxRetrySeconds,
      blockedScope,
    }
  }

  return { allowed: true, retryAfterSeconds: 0 }
}

// Mencatat kegagalan masuk secara atomik di database dengan jeda bertahap saat melewati ambang batas
export async function recordFailedLoginAttempt(params: {
  ip: string
  identifier: string
}): Promise<{ retryAfterSeconds: number }> {
  const buckets = buildBuckets(params.ip, params.identifier)
  const db = getDb()
  const now = new Date()
  const nowIso = now.toISOString()
  const windowCutoffIso = new Date(now.getTime() - LOGIN_WINDOW_MS).toISOString()
  const block0Iso = new Date(now.getTime() + BACKOFF_SECONDS[0] * 1000).toISOString()
  const block1Iso = new Date(now.getTime() + BACKOFF_SECONDS[1] * 1000).toISOString()
  const block2Iso = new Date(now.getTime() + BACKOFF_SECONDS[2] * 1000).toISOString()
  const block3Iso = new Date(now.getTime() + BACKOFF_SECONDS[3] * 1000).toISOString()

  let maxRetrySeconds = 0

  for (const bucket of buckets) {
    const threshold = bucket.threshold
    const thresholdPlus1 = threshold + 1
    const thresholdPlus2 = threshold + 2

    const isWindowExpiredSql = sql`(${loginAttempts.windowStartedAt} < ${windowCutoffIso}::timestamptz AND (${loginAttempts.blockedUntil} IS NULL OR ${loginAttempts.blockedUntil} <= ${nowIso}::timestamptz))`
    const nextCountSql = sql`CASE WHEN ${isWindowExpiredSql} THEN 1 ELSE ${loginAttempts.failedCount} + 1 END`

    const [updated] = await db
      .insert(loginAttempts)
      .values({
        key: bucket.key,
        scope: bucket.scope,
        failedCount: 1,
        windowStartedAt: now,
        blockedUntil: null,
        lastAttemptAt: now,
      })
      .onConflictDoUpdate({
        target: loginAttempts.key,
        set: {
          failedCount: nextCountSql,
          windowStartedAt: sql`CASE WHEN ${isWindowExpiredSql} THEN ${nowIso}::timestamptz ELSE ${loginAttempts.windowStartedAt} END`,
          blockedUntil: sql`CASE
            WHEN (${nextCountSql}) < ${threshold} THEN NULL
            WHEN (${nextCountSql}) = ${threshold} THEN ${block0Iso}::timestamptz
            WHEN (${nextCountSql}) = ${thresholdPlus1} THEN ${block1Iso}::timestamptz
            WHEN (${nextCountSql}) = ${thresholdPlus2} THEN ${block2Iso}::timestamptz
            ELSE ${block3Iso}::timestamptz
          END`,
          lastAttemptAt: now,
        },
      })
      .returning({
        blockedUntil: loginAttempts.blockedUntil,
      })

    if (updated?.blockedUntil) {
      const blockedMs =
        updated.blockedUntil instanceof Date
          ? updated.blockedUntil.getTime()
          : Date.parse(String(updated.blockedUntil))
      const retrySeconds = Math.max(0, Math.ceil((blockedMs - now.getTime()) / 1000))
      if (retrySeconds > maxRetrySeconds) {
        maxRetrySeconds = retrySeconds
      }
    }
  }

  // Bersihkan catatan usang secara berkala agar tabel tetap ringan di paket gratis database
  const nowMs = now.getTime()
  if (nowMs - lastCleanupAt > CLEANUP_MIN_INTERVAL_MS) {
    lastCleanupAt = nowMs
    const retentionCutoff = new Date(nowMs - CLEANUP_RETENTION_MS)
    db.delete(loginAttempts)
      .where(lt(loginAttempts.lastAttemptAt, retentionCutoff))
      .catch(() => {
        // Kegagalan pembersihan ringan tidak boleh mengganggu alur masuk
      })
  }

  return { retryAfterSeconds: maxRetrySeconds }
}

// Menghapus catatan kegagalan untuk pengenal dan kombinasi IP+pengenal saat pengguna berhasil masuk
export async function clearLoginRateLimitOnSuccess(params: {
  ip: string
  identifier: string
}): Promise<void> {
  const normalizedId = normalizeIdentifier(params.identifier)
  const keysToClear = [
    hashKey('ip_id', `${params.ip}|${normalizedId}`),
    hashKey('id', normalizedId),
  ]

  const db = getDb()
  await db.delete(loginAttempts).where(inArray(loginAttempts.key, keysToClear))
}
