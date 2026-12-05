import {
  type ColumnDef,
  type ColumnHelper,
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  flexRender,
  globalFilteringFeature,
  type PaginationState,
  type RowData,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  type SortingState,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { TABLE_PAGE_SIZE_OPTIONS } from '@/shared/schemas/table-search'
import type { TableSearchParams } from '@/shared/types/common'
import { EmptyState } from './empty-state'
import { LoadingState } from './loading-state'
import { SearchInput } from './search-input'

// Fitur standar TanStack Table v9 yang dipakai oleh DataTable di seluruh aplikasi
export const dataTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: {
    includesString: filterFn_includesString,
  },
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    text: sortFn_text,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
  },
  columnMeta: {} as {
    align?: 'left' | 'right' | 'center'
    numeric?: boolean
  },
})

export type DataTableFeatures = typeof dataTableFeatures

// TValue menggunakan any agar kompatibel dengan inferensi tuple dari helper.columns([...]) TanStack Table v9
export type DataTableColumnDef<TData extends RowData> = ColumnDef<
  DataTableFeatures,
  TData,
  // biome-ignore lint/suspicious/noExplicitAny: Diperlukan oleh definisi ColumnHelper.columns di TanStack Table v9
  any
>

// Pembantu pembuatan definisi kolom DataTable dengan inferensi tipe otomatis terhadap dataTableFeatures
export function columnHelperFor<TData extends RowData>(): ColumnHelper<DataTableFeatures, TData> {
  return createColumnHelper<DataTableFeatures, TData>()
}

export interface DataTableProps<TData extends RowData> {
  data: TData[]
  columns: DataTableColumnDef<TData>[]
  // Kondisi tabel yang dibaca dan ditulis ke URL (via validateSearch TanStack Router)
  searchState: TableSearchParams
  onSearchStateChange: (next: TableSearchParams) => void
  isLoading?: boolean
  // Aktifkan manualMode saat pagination/sorting/pencarian diproses di server
  manualMode?: boolean
  totalRows?: number
  searchPlaceholder?: string
  emptyTitle?: string
  emptyDescription?: string
  emptyAction?: ReactNode
  toolbarExtra?: ReactNode
  loadingRows?: number
}

// Tabel data standar dengan pencarian, urutan, dan pembagian halaman yang tersimpan di URL.
// Otomatis menampilkan LoadingState saat memuat dan EmptyState saat data kosong.
export function DataTable<TData extends RowData>({
  data,
  columns,
  searchState,
  onSearchStateChange,
  isLoading = false,
  manualMode = false,
  totalRows,
  searchPlaceholder = 'Cari data...',
  emptyTitle = 'Belum ada data',
  emptyDescription = 'Data akan muncul di sini setelah ditambahkan.',
  emptyAction,
  toolbarExtra,
  loadingRows = 5,
}: DataTableProps<TData>) {
  // Input pencarian lokal agar mengetik terasa mulus lalu disinkronkan ke URL dengan debounce singkat
  const [searchInput, setSearchInput] = useState(searchState.search)
  const [syncedSearch, setSyncedSearch] = useState(searchState.search)

  if (syncedSearch !== searchState.search) {
    setSyncedSearch(searchState.search)
    setSearchInput(searchState.search)
  }

  useEffect(() => {
    if (searchInput === searchState.search) return
    const timer = setTimeout(() => {
      onSearchStateChange({
        ...searchState,
        search: searchInput.trim(),
        page: 1,
      })
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput, searchState, onSearchStateChange])

  const sorting: SortingState = useMemo(
    () =>
      searchState.sortBy
        ? [{ id: searchState.sortBy, desc: searchState.sortDir === 'desc' }]
        : [],
    [searchState.sortBy, searchState.sortDir],
  )

  const pagination: PaginationState = useMemo(
    () => ({
      pageIndex: Math.max(0, searchState.page - 1),
      pageSize: searchState.pageSize,
    }),
    [searchState.page, searchState.pageSize],
  )

  const table = useTable(
    {
      features: dataTableFeatures,
      data,
      columns,
      manualFiltering: manualMode,
      manualSorting: manualMode,
      manualPagination: manualMode,
      rowCount: manualMode ? totalRows : undefined,
      globalFilterFn: 'includesString',
      state: {
        globalFilter: searchState.search,
        sorting,
        pagination,
      },
      onSortingChange: (updater) => {
        const nextSorting = typeof updater === 'function' ? updater(sorting) : updater
        const first = nextSorting[0]
        onSearchStateChange({
          ...searchState,
          sortBy: first?.id ?? '',
          sortDir: first?.desc ? 'desc' : 'asc',
          page: 1,
        })
      },
      onPaginationChange: (updater) => {
        const nextPagination = typeof updater === 'function' ? updater(pagination) : updater
        onSearchStateChange({
          ...searchState,
          page: nextPagination.pageIndex + 1,
          pageSize: nextPagination.pageSize,
        })
      },
    },
    (state) => state,
  )

  const visibleRows = table.getRowModel().rows
  const effectiveTotalRows = manualMode
    ? (totalRows ?? data.length)
    : table.getFilteredRowModel().rows.length
  const pageCount = Math.max(1, Math.ceil(effectiveTotalRows / searchState.pageSize))
  const currentPage = Math.min(searchState.page, pageCount)
  const startItem = effectiveTotalRows === 0 ? 0 : (currentPage - 1) * searchState.pageSize + 1
  const endItem = Math.min(currentPage * searchState.pageSize, effectiveTotalRows)

  const hasActiveSearch = searchState.search.trim().length > 0

  return (
    <div className="space-y-3">
      {/* Bilah pencarian dan filter tambahan */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            onClear={() => {
              setSearchInput('')
              onSearchStateChange({ ...searchState, search: '', page: 1 })
            }}
            placeholder={searchPlaceholder}
            ariaLabel={searchPlaceholder}
          />
        </div>

        {toolbarExtra ? (
          <div className="flex flex-wrap items-center gap-2">{toolbarExtra}</div>
        ) : null}
      </div>

      {/* Isi utama: LoadingState, EmptyState, atau tabel data */}
      {isLoading ? (
        <LoadingState
          variant="table"
          rows={loadingRows}
          columns={Math.max(columns.length, 3)}
        />
      ) : visibleRows.length === 0 ? (
        <EmptyState
          title={hasActiveSearch ? 'Data tidak ditemukan' : emptyTitle}
          description={
            hasActiveSearch
              ? `Tidak ada hasil yang cocok untuk kata kunci "${searchState.search}".`
              : emptyDescription
          }
          action={
            hasActiveSearch ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('')
                  onSearchStateChange({ ...searchState, search: '', page: 1 })
                }}
                className="btn btn-outline btn-sm border-base-300 text-base-content"
              >
                Reset Pencarian
              </button>
            ) : (
              emptyAction
            )
          }
        />
      ) : (
        <div className="overflow-hidden rounded-box border border-base-300 bg-base-100">
          <div className="overflow-x-auto">
            <table className="table w-full">
              <thead className="border-b border-base-300 bg-base-200/70 text-xs font-semibold text-base-content/75">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id} className="border-base-300">
                    {headerGroup.headers.map((header) => {
                      const canSort = header.column.getCanSort()
                      const sortState = header.column.getIsSorted()
                      const meta = header.column.columnDef.meta
                      const alignClass =
                        meta?.align === 'right'
                          ? 'text-right'
                          : meta?.align === 'center'
                            ? 'text-center'
                            : 'text-left'

                      return (
                        <th key={header.id} className={`whitespace-nowrap ${alignClass}`}>
                          {header.isPlaceholder ? null : canSort ? (
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className={`inline-flex items-center gap-1.5 font-semibold text-base-content/80 transition-colors hover:text-primary ${
                                meta?.align === 'right' ? 'flex-row-reverse' : ''
                              }`}
                            >
                              <span>
                                {flexRender(
                                  header.column.columnDef.header,
                                  header.getContext(),
                                )}
                              </span>
                              {sortState === 'asc' ? (
                                <ArrowUp className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                              ) : sortState === 'desc' ? (
                                <ArrowDown className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                              ) : (
                                <ArrowUpDown
                                  className="h-3.5 w-3.5 text-base-content/40"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          ) : (
                            flexRender(header.column.columnDef.header, header.getContext())
                          )}
                        </th>
                      )
                    })}
                  </tr>
                ))}
              </thead>

              <tbody className="divide-y divide-base-300 text-sm">
                {visibleRows.map((row) => (
                  <tr key={row.id} className="border-base-300 transition-colors hover:bg-base-200/50">
                    {row.getAllCells().map((cell) => {
                      const meta = cell.column.columnDef.meta
                      const alignClass =
                        meta?.align === 'right'
                          ? 'text-right'
                          : meta?.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      const numericClass = meta?.numeric ? 'tabular-nums' : ''

                      return (
                        <td
                          key={cell.id}
                          className={`py-3 text-base-content ${alignClass} ${numericClass}`}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Kaki tabel: info jumlah data, pemilih jumlah baris, dan navigasi halaman */}
          <div className="flex flex-col gap-3 border-t border-base-300 bg-base-200/40 px-4 py-3 text-xs text-base-content/75 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <span className="tabular-nums">
                Menampilkan <strong className="text-base-content">{startItem}</strong>–
                <strong className="text-base-content">{endItem}</strong> dari{' '}
                <strong className="text-base-content">{effectiveTotalRows}</strong> data
              </span>

              <label className="inline-flex items-center gap-1.5">
                <span>Baris:</span>
                <select
                  value={searchState.pageSize}
                  onChange={(event) => {
                    const nextSize = Number(event.target.value)
                    onSearchStateChange({
                      ...searchState,
                      pageSize: nextSize,
                      page: 1,
                    })
                  }}
                  aria-label="Jumlah baris per halaman"
                  className="select select-xs border-base-300 bg-base-100 tabular-nums text-base-content"
                >
                  {TABLE_PAGE_SIZE_OPTIONS.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="tabular-nums">
                Halaman <strong className="text-base-content">{currentPage}</strong> / {pageCount}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() =>
                    onSearchStateChange({
                      ...searchState,
                      page: Math.max(1, currentPage - 1),
                    })
                  }
                  className="btn btn-outline btn-xs min-h-8 gap-1 border-base-300 text-base-content"
                  aria-label="Halaman sebelumnya"
                >
                  <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={currentPage >= pageCount}
                  onClick={() =>
                    onSearchStateChange({
                      ...searchState,
                      page: Math.min(pageCount, currentPage + 1),
                    })
                  }
                  className="btn btn-outline btn-xs min-h-8 gap-1 border-base-300 text-base-content"
                  aria-label="Halaman berikutnya"
                >
                  <span className="hidden sm:inline">Berikutnya</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
