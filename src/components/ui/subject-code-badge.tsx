import { Badge, type BadgeSize } from './badge'

export interface SubjectCodeBadgeProps {
  code: string
  size?: BadgeSize
  className?: string
  title?: string
}

// Badge standar untuk menampilkan kode mata pelajaran dengan warna tema primer lembut
export function SubjectCodeBadge({
  code,
  size = 'xs',
  className = '',
  title,
}: SubjectCodeBadgeProps) {
  return (
    <Badge
      variant="primary"
      size={size}
      className={`shrink-0 ${className}`.trim()}
      title={title ?? `Kode mata pelajaran ${code}`}
    >
      {code}
    </Badge>
  )
}

export interface SubjectLabelProps {
  code?: string | null
  name: string
  badgeSize?: BadgeSize
  // Jika true, nama mata pelajaran yang panjang dipotong rapi (cocok untuk kartu sempit); bawaan false agar utuh satu baris di tabel
  truncate?: boolean
  className?: string
  nameClassName?: string
}

// Menampilkan badge kode mata pelajaran (kiri) dan nama mata pelajaran (kanan) dalam satu baris lurus
export function SubjectLabel({
  code,
  name,
  badgeSize = 'xs',
  truncate = false,
  className = '',
  nameClassName = 'font-medium text-base-content',
}: SubjectLabelProps) {
  const trimmedCode = code?.trim()

  return (
    <span
      className={`inline-flex flex-nowrap items-center gap-1.5 ${
        truncate ? 'min-w-0 max-w-full' : 'whitespace-nowrap'
      } ${className}`.trim()}
      title={truncate ? (trimmedCode ? `${trimmedCode} — ${name}` : name) : undefined}
    >
      {trimmedCode ? <SubjectCodeBadge code={trimmedCode} size={badgeSize} /> : null}
      <span className={`${truncate ? 'truncate' : 'whitespace-nowrap'} ${nameClassName}`.trim()}>
        {name}
      </span>
    </span>
  )
}
