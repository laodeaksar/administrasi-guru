import { sql } from 'drizzle-orm'
import {
  check,
  date,
  index,
  integer,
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
import { students, subjectAssignments } from './academic'

export const attendanceStatusEnum = pgEnum('status_presensi', ['hadir', 'sakit', 'izin', 'alpa'])

export const assessmentTypeEnum = pgEnum('jenis_penilaian', ['formatif', 'sumatif'])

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

// Tabel jurnal_mengajar: perangkat_ajar_id dibiarkan kosong di MVP (tabel perangkat_ajar baru dibuat di Tahap 3)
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
    teachingMaterialId: uuid('perangkat_ajar_id'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('jurnal_mengajar_pengampu_tanggal_idx').on(table.subjectAssignmentId, table.date),
    index('jurnal_mengajar_tanggal_idx').on(table.date),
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
