import type { AuditAction } from '@/shared/constants/audit-log'

export interface AuditLogItemDto {
  id: string
  actorId: string | null
  actorName: string
  actorRole: string
  action: AuditAction | string
  entityType: string
  entityId: string | null
  summary: string
  ipAddress: string | null
  createdAt: string
}

export interface AuditLogListResponseDto {
  items: AuditLogItemDto[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}
