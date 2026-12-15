import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { columnHelperFor, DataTable, type DataTableColumnDef } from '@/components/ui/data-table'
import { Input } from '@/components/ui/input'
import { PageHeader } from '@/components/ui/page-header'
import { Select } from '@/components/ui/select'
import { useAuditLogsQuery } from '@/features/audit-log/queries/audit-log-queries'
import { useBackNavigation } from '@/hooks/use-back-navigation'
import {
  AUDIT_ACTION_LABELS,
  AUDIT_ACTION_VALUES,
  type AuditAction,
} from '@/shared/constants/audit-log'
import { USER_ROLE_LABELS, USER_ROLE_VALUES, type UserRole } from '@/shared/constants/roles'
import { AUDIT_LOG_SORT_COLUMNS, type AuditLogSearchParams } from '@/shared/schemas/audit-log'
import type { AuditLogItemDto } from '@/shared/types/audit-log'
import type { TableSearchParams } from '@/shared/types/common'

export interface AuditLogViewProps {
  searchState: AuditLogSearchParams
  onSearchStateChange: (next: AuditLogSearchParams) => void
}

const columnHelper = columnHelperFor<AuditLogItemDto>()

function formatAuditDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date)
}

function resolveActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action as AuditAction] ?? action
}

function resolveRoleLabel(role: string): string {
  return USER_ROLE_LABELS[role as UserRole] ?? role
}

function resolveAuditSortBy(sortBy: string): AuditLogSearchParams['sortBy'] {
  if ((AUDIT_LOG_SORT_COLUMNS as readonly string[]).includes(sortBy)) {
    return sortBy as AuditLogSearchParams['sortBy']
  }
  return 'createdAt'
}

const ACTION_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Aksi' },
  ...AUDIT_ACTION_VALUES.map((action) => ({
    value: action,
    label: AUDIT_ACTION_LABELS[action],
  })),
]

const ROLE_FILTER_OPTIONS = [
  { value: 'all', label: 'Semua Peran' },
  ...USER_ROLE_VALUES.map((role) => ({
    value: role,
    label: USER_ROLE_LABELS[role],
  })),
]

// Halaman baca-saja riwayat Log Audit aksi sensitif (khusus Admin & Kepala Sekolah)
export function AuditLogView({ searchState, onSearchStateChange }: AuditLogViewProps) {
  const { goBack } = useBackNavigation({ fallbackTo: '/pengaturan' })
  const { data, isLoading } = useAuditLogsQuery(searchState)

  const handleTableSearchChange = (next: TableSearchParams) => {
    onSearchStateChange({
      ...searchState,
      ...next,
      sortBy: resolveAuditSortBy(next.sortBy),
    })
  }

  const columns = useMemo<DataTableColumnDef<AuditLogItemDto>[]>(
    () =>
      columnHelper.columns([
        columnHelper.accessor('createdAt', {
          header: 'Waktu',
          enableSorting: true,
          cell: (info) => (
            <span className="whitespace-nowrap text-xs text-base-content/80 tabular-nums">
              {formatAuditDateTime(info.getValue())}
            </span>
          ),
        }),
        columnHelper.accessor('actorName', {
          header: 'Pelaku',
          enableSorting: true,
          cell: (info) => (
            <div className="space-y-0.5">
              <p className="font-medium text-base-content">{info.getValue()}</p>
              <Badge variant="neutral" size="xs">
                {resolveRoleLabel(info.row.original.actorRole)}
              </Badge>
            </div>
          ),
        }),
        columnHelper.accessor('action', {
          header: 'Aksi Sensitif',
          enableSorting: true,
          cell: (info) => (
            <Badge variant="info" size="sm">
              {resolveActionLabel(info.getValue())}
            </Badge>
          ),
        }),
        columnHelper.accessor('summary', {
          header: 'Ringkasan Aktivitas',
          enableSorting: false,
          cell: (info) => (
            <div className="max-w-md space-y-0.5">
              <p className="text-sm text-base-content">{info.getValue()}</p>
              <p className="text-xs text-base-content/60">
                Objek: {info.row.original.entityType}
                {info.row.original.ipAddress ? ` • IP: ${info.row.original.ipAddress}` : ''}
              </p>
            </div>
          ),
        }),
      ]),
    [],
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Log Audit Keamanan"
        description="Riwayat baca-saja aktivitas sensitif (manajemen akun, nilai, catatan sikap, supervisi, penerbitan hasil tugas, dan ekspor data). Catatan ini tidak dapat diubah atau dihapus dari aplikasi."
        onBack={() => void goBack()}
      />

      <DataTable
        data={data?.items ?? []}
        columns={columns}
        searchState={searchState}
        onSearchStateChange={handleTableSearchChange}
        isLoading={isLoading}
        manualMode
        totalRows={data?.total ?? 0}
        searchPlaceholder="Cari nama pelaku atau ringkasan aktivitas..."
        emptyTitle="Belum ada catatan log audit"
        emptyDescription="Aktivitas sensitif yang terjadi pada sistem akan tercatat otomatis di sini."
        toolbarExtra={
          <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:flex lg:w-auto lg:flex-wrap lg:items-center">
            <Select
              ariaLabel="Filter jenis aksi"
              size="sm"
              options={ACTION_FILTER_OPTIONS}
              value={searchState.action}
              onChange={(val) =>
                onSearchStateChange({
                  ...searchState,
                  action: val as AuditLogSearchParams['action'],
                  page: 1,
                })
              }
            />
            <Select
              ariaLabel="Filter peran pelaku"
              size="sm"
              options={ROLE_FILTER_OPTIONS}
              value={searchState.actorRole}
              onChange={(val) =>
                onSearchStateChange({
                  ...searchState,
                  actorRole: val as AuditLogSearchParams['actorRole'],
                  page: 1,
                })
              }
            />
            <Input
              type="date"
              ariaLabel="Dari tanggal"
              size="sm"
              fullWidth={false}
              value={searchState.dateFrom}
              onChange={(val) =>
                onSearchStateChange({
                  ...searchState,
                  dateFrom: val,
                  page: 1,
                })
              }
            />
            <Input
              type="date"
              ariaLabel="Sampai tanggal"
              size="sm"
              fullWidth={false}
              value={searchState.dateTo}
              onChange={(val) =>
                onSearchStateChange({
                  ...searchState,
                  dateTo: val,
                  page: 1,
                })
              }
            />
          </div>
        }
      />
    </div>
  )
}
