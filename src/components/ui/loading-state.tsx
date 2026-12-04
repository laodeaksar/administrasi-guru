export type LoadingStateVariant = 'table' | 'card' | 'form' | 'list' | 'page'

export interface LoadingStateProps {
  variant?: LoadingStateVariant
  rows?: number
  columns?: number
  label?: string
}

// Tampilan kerangka abu-abu (skeleton) standar saat data sedang dimuat
export function LoadingState({
  variant = 'list',
  rows = 5,
  columns = 4,
  label = 'Memuat data...',
}: LoadingStateProps) {
  if (variant === 'table') {
    return (
      <div
        className="w-full overflow-hidden rounded-box border border-base-300 bg-base-100"
        role="status"
        aria-label={label}
      >
        <div className="border-b border-base-300 bg-base-200/70 px-4 py-3">
          <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((_, colIdx) => (
              <div key={colIdx} className="skeleton h-4 w-24" />
            ))}
          </div>
        </div>
        <div className="divide-y divide-base-300">
          {Array.from({ length: rows }).map((_, rowIdx) => (
            <div
              key={rowIdx}
              className="grid items-center gap-4 px-4 py-3.5"
              style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: columns }).map((__, colIdx) => (
                <div
                  key={colIdx}
                  className={`skeleton h-4 ${colIdx === 0 ? 'w-3/4' : 'w-2/3'}`}
                />
              ))}
            </div>
          ))}
        </div>
        <span className="sr-only">{label}</span>
      </div>
    )
  }

  if (variant === 'card') {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label={label}>
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="space-y-3 rounded-box border border-base-300 bg-base-100 p-5"
          >
            <div className="skeleton h-4 w-1/3" />
            <div className="skeleton h-7 w-1/2" />
            <div className="skeleton h-3 w-4/5" />
          </div>
        ))}
        <span className="sr-only">{label}</span>
      </div>
    )
  }

  if (variant === 'form') {
    return (
      <div
        className="space-y-4 rounded-box border border-base-300 bg-base-100 p-5"
        role="status"
        aria-label={label}
      >
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="space-y-2">
            <div className="skeleton h-4 w-32" />
            <div className="skeleton h-10 w-full" />
          </div>
        ))}
        <div className="flex justify-end pt-2">
          <div className="skeleton h-10 w-28" />
        </div>
        <span className="sr-only">{label}</span>
      </div>
    )
  }

  if (variant === 'page') {
    return (
      <div className="space-y-6" role="status" aria-label={label}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="skeleton h-7 w-52" />
            <div className="skeleton h-4 w-72" />
          </div>
          <div className="skeleton h-10 w-36" />
        </div>
        <LoadingState variant="table" rows={rows} columns={columns} label={label} />
      </div>
    )
  }

  return (
    <div
      className="divide-y divide-base-300 rounded-box border border-base-300 bg-base-100"
      role="status"
      aria-label={label}
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-3 w-3/4" />
          </div>
          <div className="skeleton h-8 w-20" />
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  )
}
