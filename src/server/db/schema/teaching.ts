import { sql } from 'drizzle-orm'
import {
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core'
import { academicYears, students, subjectAssignments, subjects } from './academic'
import { users } from './auth'

export const attendanceStatusEnum = pgEnum('status_presensi', ['hadir', 'sakit', 'izin', 'alpa'])

export const assessmentTypeEnum = pgEnum('jenis_penilaian', ['formatif', 'sumatif'])

export const attitudeCategoryEnum = pgEnum('kategori_catatan_sikap', [
  'positif',
  'pelanggaran',
  'konseling',
])

export const academicCalendarTypeEnum = pgEnum('jenis_kalender_akademik', [
  'libur_nasional',
  'libur_sekolah',
  'kegiatan_non_belajar',
])

export const materialTypeEnum = pgEnum('jenis_materi_ajar', [
  'presentasi',
  'modul_pdf',
  'tautan_video',
  'lkpd',
])

export const materialSourceTypeEnum = pgEnum('sumber_materi_ajar', ['tautan', 'file'])

export const teachingDocumentTypeEnum = pgEnum('jenis_perangkat_ajar', [
  'cp_atp',
  'modul_ajar',
  'prota',
  'prosem',
  'lkpd',
])

export const teachingDocumentStatusEnum = pgEnum('status_perangkat_ajar', [
  'draft',
  'menunggu_review',
  'disetujui',
])

// Tabel perangkat_ajar (Tahap 3 — Tahap A): CP/ATP, Modul Ajar, Prota, Prosem, LKPD dengan isi terstruktur fleksibel (JSONB) dan alur review Kepala Sekolah
export const teachingDocuments = pgTable(
  'perangkat_ajar',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subjectAssignmentId: uuid('pengampu_mapel_id')
      .notNull()
      .references(() => subjectAssignments.id, { onDelete: 'cascade' }),
    type: teachingDocumentTypeEnum('jenis').notNull(),
    title: varchar('judul', { length: 200 }).notNull(),
    content: jsonb('isi').$type<Record<string, unknown>>().notNull(),
    status: teachingDocumentStatusEnum('status').notNull().default('draft'),
    reviewNotes: text('catatan_review'),
    reviewedById: text('direview_oleh_id').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('direview_pada', { withTimezone: true }),
    submittedAt: timestamp('diajukan_pada', { withTimezone: true }),
    storageProvider: varchar('penyedia_penyimpanan', { length: 30 }),
    storageKey: text('lokasi_file'),
    fileName: varchar('nama_file', { length: 255 }),
    fileMimeType: varchar('tipe_file', { length: 150 }),
    fileSizeBytes: integer('ukuran_file'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('perangkat_ajar_pengampu_idx').on(table.subjectAssignmentId),
    index('perangkat_ajar_jenis_idx').on(table.type),
    index('perangkat_ajar_status_idx').on(table.status),
    index('perangkat_ajar_pengampu_jenis_status_idx').on(
      table.subjectAssignmentId,
      table.type,
      table.status,
    ),
    index('perangkat_ajar_diperbarui_pada_idx').on(table.updatedAt),
  ],
)

// Tabel jadwal_mengajar: hari (1=Senin..7=Minggu), jam mulai, jam selesai per penugasan mengajar
export const teachingSchedules = pgTable(
  'jadwal_mengajar',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subjectAssignmentId: uuid('pengampu_mapel_id')
      .notNull()
      .references(() => subjectAssignments.id, { onDelete: 'cascade' }),
    dayOfWeek: smallint('hari').notNull(),
    startTime: time('jam_mulai').notNull(),
    endTime: time('jam_selesai').notNull(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('jadwal_mengajar_pengampu_idx').on(table.subjectAssignmentId),
    check('jadwal_mengajar_hari_valid_check', sql`${table.dayOfWeek} >= 1 AND ${table.dayOfWeek} <= 7`),
  ],
)

// Tabel jurnal_mengajar: perangkat_ajar_id bersifat opsional (ON DELETE SET NULL agar jurnal lama tetap aman)
export const teachingJournals = pgTable(
  'jurnal_mengajar',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subjectAssignmentId: uuid('pengampu_mapel_id')
      .notNull()
      .references(() => subjectAssignments.id, { onDelete: 'cascade' }),
    date: date('tanggal').notNull(),
    meetingNumber: integer('pertemuan_ke').notNull(),
    topic: text('materi').notNull(),
    incidentNotes: text('catatan_kejadian'),
    reflection: text('refleksi'),
    teachingMaterialId: uuid('perangkat_ajar_id').references(() => teachingDocuments.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('jurnal_mengajar_pengampu_tanggal_idx').on(table.subjectAssignmentId, table.date),
    index('jurnal_mengajar_tanggal_idx').on(table.date),
    index('jurnal_mengajar_perangkat_ajar_idx').on(table.teachingMaterialId),
  ],
)

// Tabel presensi_siswa: menempel pada jurnal_mengajar, unik per kombinasi (jurnal_mengajar_id, siswa_id)
export const studentAttendances = pgTable(
  'presensi_siswa',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    teachingJournalId: uuid('jurnal_mengajar_id')
      .notNull()
      .references(() => teachingJournals.id, { onDelete: 'cascade' }),
    studentId: uuid('siswa_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    status: attendanceStatusEnum('status').notNull(),
    notes: text('keterangan'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    // Pengaman database: satu siswa hanya punya satu catatan presensi per jurnal
    uniqueIndex('presensi_siswa_jurnal_siswa_unik_idx').on(
      table.teachingJournalId,
      table.studentId,
    ),
    index('presensi_siswa_siswa_idx').on(table.studentId),
    index('presensi_siswa_jurnal_status_idx').on(table.teachingJournalId, table.status),
    index('presensi_siswa_siswa_status_idx').on(table.studentId, table.status),
  ],
)

// Tabel kategori_penilaian: jenis penilaian dan bobot persen per penugasan mengajar (total 100% dijaga service)
export const assessmentCategories = pgTable(
  'kategori_penilaian',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subjectAssignmentId: uuid('pengampu_mapel_id')
      .notNull()
      .references(() => subjectAssignments.id, { onDelete: 'cascade' }),
    name: varchar('nama', { length: 100 }).notNull(),
    type: assessmentTypeEnum('jenis').notNull(),
    weight: numeric('bobot', { precision: 5, scale: 2 }).notNull(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('kategori_penilaian_pengampu_idx').on(table.subjectAssignmentId),
    index('kategori_penilaian_pengampu_jenis_nama_idx').on(
      table.subjectAssignmentId,
      table.type,
      table.name,
    ),
  ],
)

// Tabel asesmen: sesi tugas atau ulangan di bawah kategori_penilaian
export const assessments = pgTable(
  'asesmen',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    categoryId: uuid('kategori_penilaian_id')
      .notNull()
      .references(() => assessmentCategories.id, { onDelete: 'cascade' }),
    title: varchar('judul', { length: 150 }).notNull(),
    date: date('tanggal').notNull(),
    passingThreshold: numeric('batas_ketercapaian', { precision: 5, scale: 2 }),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('asesmen_kategori_idx').on(table.categoryId),
    index('asesmen_kategori_tanggal_idx').on(table.categoryId, table.date),
    index('asesmen_tanggal_idx').on(table.date),
  ],
)

// Tabel nilai_siswa: nilai awal, nilai remedial, nilai akhir, dan catatan per siswa
export const studentScores = pgTable(
  'nilai_siswa',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assessmentId: uuid('asesmen_id')
      .notNull()
      .references(() => assessments.id, { onDelete: 'cascade' }),
    studentId: uuid('siswa_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    initialScore: numeric('nilai_awal', { precision: 6, scale: 2 }).notNull(),
    remedialScore: numeric('nilai_remedial', { precision: 6, scale: 2 }),
    finalScore: numeric('nilai_akhir', { precision: 6, scale: 2 }).notNull(),
    notes: text('catatan'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('nilai_siswa_asesmen_siswa_unik_idx').on(table.assessmentId, table.studentId),
    index('nilai_siswa_siswa_idx').on(table.studentId),
    index('nilai_siswa_siswa_asesmen_idx').on(table.studentId, table.assessmentId),
    index('nilai_siswa_asesmen_nilai_akhir_idx').on(table.assessmentId, table.finalScore),
  ],
)

// Tabel catatan_sikap (Tahap 2 Aktif): catatan karakter positif, pelanggaran tata tertib, dan konseling siswa
export const attitudeNotes = pgTable(
  'catatan_sikap',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    studentId: uuid('siswa_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    teacherId: text('guru_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    academicYearId: uuid('tahun_ajaran_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'restrict' }),
    date: date('tanggal').notNull(),
    category: attitudeCategoryEnum('kategori').notNull(),
    description: text('deskripsi').notNull(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('catatan_sikap_tahun_tanggal_idx').on(table.academicYearId, table.date),
    index('catatan_sikap_siswa_idx').on(table.studentId),
    index('catatan_sikap_guru_idx').on(table.teacherId),
    index('catatan_sikap_kategori_idx').on(table.category),
  ],
)

// Tabel kalender_akademik (Tahap 2 Aktif): hari libur nasional, libur sekolah, dan kegiatan non-belajar per tahun ajaran
export const academicCalendar = pgTable(
  'kalender_akademik',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    academicYearId: uuid('tahun_ajaran_id')
      .notNull()
      .references(() => academicYears.id, { onDelete: 'cascade' }),
    startDate: date('tanggal_mulai').notNull(),
    endDate: date('tanggal_selesai').notNull(),
    type: academicCalendarTypeEnum('jenis').notNull(),
    description: text('keterangan').notNull(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('kalender_akademik_tahun_tanggal_idx').on(
      table.academicYearId,
      table.startDate,
      table.endDate,
    ),
    index('kalender_akademik_jenis_idx').on(table.type),
    check(
      'kalender_akademik_rentang_tanggal_check',
      sql`${table.endDate} >= ${table.startDate}`,
    ),
  ],
)

// Tabel materi_ajar (Tahap 2 Aktif): bank materi guru (presentasi, modul PDF, tautan video, LKPD)
export const teachingMaterials = pgTable(
  'materi_ajar',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    teacherId: text('guru_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    subjectId: uuid('mata_pelajaran_id')
      .notNull()
      .references(() => subjects.id, { onDelete: 'restrict' }),
    title: varchar('judul', { length: 200 }).notNull(),
    type: materialTypeEnum('jenis').notNull(),
    sourceType: materialSourceTypeEnum('sumber').notNull(),
    externalUrl: text('tautan_url'),
    storageProvider: varchar('penyedia_penyimpanan', { length: 30 }),
    storageKey: text('lokasi_file'),
    fileName: varchar('nama_file', { length: 255 }),
    fileMimeType: varchar('tipe_file', { length: 150 }),
    fileSizeBytes: integer('ukuran_file'),
    description: text('keterangan'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('materi_ajar_guru_idx').on(table.teacherId),
    index('materi_ajar_mapel_idx').on(table.subjectId),
    index('materi_ajar_jenis_idx').on(table.type),
    index('materi_ajar_dibuat_pada_idx').on(table.createdAt),
  ],
)
