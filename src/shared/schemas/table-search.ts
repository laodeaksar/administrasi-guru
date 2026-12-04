import { z } from 'zod'
import type { SortDirection, TableSearchParams } from '../types/common'

export const DEFAULT_TABLE_SEARCH: TableSearchParams = {
  search: '',
  sortBy: '',
  sortDir: 'asc',
  page: 1,
  pageSize: 10,
}

export const TABLE_PAGE_SIZE_OPTIONS = [5, 10, 20, 50] as const

// Membuat skema Zod untuk validateSearch pada halaman yang memuat DataTable.
// Nilai URL yang tidak valid otomatis diganti ke nilai bawaan (tidak memicu error halaman).
export function createTableSearchSchema(defaults?: Partial<TableSearchParams>) {
  const fallback: TableSearchParams = {
    ...DEFAULT_TABLE_SEARCH,
    ...defaults,
  }

  const sortDirFallback: SortDirection = fallback.sortDir

  return z.object({
    search: z.string().optional().default(fallback.search).catch(fallback.search),
    sortBy: z.string().optional().default(fallback.sortBy).catch(fallback.sortBy),
    sortDir: z.enum(['asc', 'desc']).optional().default(fallback.sortDir).catch(sortDirFallback),
    page: z.coerce.number().int().min(1).optional().default(fallback.page).catch(fallback.page),
    pageSize: z.coerce
      .number()
      .int()
      .min(5)
      .max(100)
      .optional()
      .default(fallback.pageSize)
      .catch(fallback.pageSize),
  })
}

export const tableSearchSchema = createTableSearchSchema()
