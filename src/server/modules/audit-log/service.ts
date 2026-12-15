import { and, asc, count, desc, eq, gte, ilike, lte, or } from 'drizzle-orm'
import { getDb, isDatabaseConfigured } from '@/server/db/client'
import { auditLogs } from '@/server/db/schema'
import { extractClientIp } from '@/server/modules/auth/rate-limit'
import type { AuditAction } from '@/shared/constants/audit-log'
import type { AuditLogSearchParams } from '@/shared/schemas/audit-log'
import type { AuditLogItemDto, AuditLogListResponseDto } from '@/shared/types/audit-log'
import type { AuthUser } from '@/shared/types/auth'

export interface RecordAuditLogInput {
  actor: Pick<AuthUser, 'id' | 'name' | 'role'>
  action: AuditAction
  entityType: string
  entityId?: string | null
  // Ringkasan non-sensitif (JANGAN pernah menyertakan kata sandi, token sesi, atau isi catatan konseling)
  summary: string
  headers?: Headers
}

// Mencatat aksi sensitif secara append-only ke tabel log_audit (tanpa pernah membocorkan rahasia atau isi konseling)
export async function recordAuditLog(input: RecordAuditLogInput): Promise<void> {
  if (!isDatabaseConfigured()) {
    return
  }

  try {
    const db = getDb()
    const ipAddress = input.headers ? extractClientIp(input.headers) : null
    await db.insert(auditLogs).values({
      actorId: input.actor.id,
      actorName: input.actor.name.slice(0, 160),
      actorRole: input.actor.role,
      action: input.action,
      entityType: input.entityType.slice(0, 64),
      entityId: input.entityId ? input.entityId.slice(0, 120) : null,
      summary: input.summary.trim().slice(0, 400),
      ipAddress: ipAddress && ipAddress !== 'unknown' ? ipAddress : null,
    })
  } catch (error) {
    // Kegagalan pencatatan audit tidak membatalkan aksi yang sudah tersimpan, namun dicatat di log server
    console.error(
      '[AuditLog] Gagal menyimpan catatan audit:',
      error instanceof Error ? error.message : 'Unknown error',
    )
  }
}

// Membaca riwayat log audit secara baca-saja dengan pencarian, filter aksi/peran/tanggal, dan paginasi
export async function listAuditLogs(
  searchState: AuditLogSearchParams,
): Promise<AuditLogListResponseDto> {
  const db = getDb()
  const conditions = []

  if (searchState.action !== 'all') {
    conditions.push(eq(auditLogs.action, searchState.action))
  }

  if (searchState.actorRole !== 'all') {
    conditions.push(eq(auditLogs.actorRole, searchState.actorRole))
  }

  if (searchState.dateFrom) {
    const fromDate = new Date(`${searchState.dateFrom}T00:00:00.000Z`)
    if (!Number.isNaN(fromDate.getTime())) {
      conditions.push(gte(auditLogs.createdAt, fromDate))
    }
  }

  if (searchState.dateTo) {
    const toDate = new Date(`${searchState.dateTo}T23:59:59.999Z`)
    if (!Number.isNaN(toDate.getTime())) {
      conditions.push(lte(auditLogs.createdAt, toDate))
    }
  }

  const trimmedSearch = searchState.search.trim()
  if (trimmedSearch) {
    const pattern = `%${trimmedSearch}%`
    conditions.push(
      or(
        ilike(auditLogs.actorName, pattern),
        ilike(auditLogs.summary, pattern),
        ilike(auditLogs.entityType, pattern),
        ilike(auditLogs.entityId, pattern),
      ),
    )
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined

  const [countRow] = await db
    .select({ total: count() })
    .from(auditLogs)
    .where(whereClause)

  const total = Number(countRow?.total ?? 0)
  const pageSize = searchState.pageSize
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(searchState.page, totalPages)
  const offset = (page - 1) * pageSize

  const sortDirection = searchState.sortDir === 'asc' ? asc : desc
  const orderByColumn =
    searchState.sortBy === 'actorName'
      ? auditLogs.actorName
      : searchState.sortBy === 'action'
        ? auditLogs.action
        : auditLogs.createdAt

  const rows = await db
    .select()
    .from(auditLogs)
    .where(whereClause)
    .orderBy(sortDirection(orderByColumn), desc(auditLogs.createdAt))
    .limit(pageSize)
    .offset(offset)

  const items: AuditLogItemDto[] = rows.map((row) => ({
    id: row.id,
    actorId: row.actorId,
    actorName: row.actorName,
    actorRole: row.actorRole,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    ipAddress: row.ipAddress,
    createdAt:
      row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  }))

  return {
    items,
    total,
    page,
    pageSize,
    totalPages,
  }
}
