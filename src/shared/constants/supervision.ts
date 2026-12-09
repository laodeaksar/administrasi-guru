// Konstanta bersama untuk fitur Supervisi Digital Kepala Sekolah (Tahap 3 — Tahap E)
// Tanpa skor atau nilai kinerja guru (sesuai PRD & arahan Project Owner).

export const SUPERVISION_TABS = {
  COMPLETENESS: 'kelengkapan',
  REVIEW_QUEUE: 'antrean',
} as const

export type SupervisionTab = (typeof SUPERVISION_TABS)[keyof typeof SUPERVISION_TABS]

export const SUPERVISION_COMPLETENESS_FILTERS = ['all', 'complete', 'incomplete'] as const

export type SupervisionCompletenessFilter = (typeof SUPERVISION_COMPLETENESS_FILTERS)[number]

// Status ringkasan perangkat ajar per guru pada tabel kelengkapan supervisi
export const SUPERVISION_DOCUMENT_AGGREGATE_STATUSES = [
  'belum_ada',
  'draft',
  'menunggu_review',
  'disetujui',
] as const

export type SupervisionDocumentAggregateStatus =
  (typeof SUPERVISION_DOCUMENT_AGGREGATE_STATUSES)[number]

export const SUPERVISION_DOCUMENT_AGGREGATE_LABELS: Record<
  SupervisionDocumentAggregateStatus,
  string
> = {
  belum_ada: 'Belum Ada',
  draft: 'Draft',
  menunggu_review: 'Menunggu Review',
  disetujui: 'Disetujui',
}

export const SUPERVISION_DOCUMENT_STATUS_FILTERS = [
  'all',
  'menunggu_review',
  'draft',
  'disetujui',
] as const

export type SupervisionDocumentStatusFilter = (typeof SUPERVISION_DOCUMENT_STATUS_FILTERS)[number]

export const SUPERVISION_ACTION_LABELS = {
  disetujui: 'Disetujui',
  dikembalikan: 'Dikembalikan ke Draft',
} as const
