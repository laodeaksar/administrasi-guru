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

export const questionTypeEnum = pgEnum('jenis_butir_soal', ['pilihan_ganda', 'uraian'])

export const questionDifficultyEnum = pgEnum('tingkat_kesulitan_soal', ['mudah', 'sedang', 'sulit'])

// Tabel butir_soal (Tahap 3 — Tahap C): butir soal pilihan ganda & uraian milik guru per penugasan mengajar
export const questionItems = pgTable(
  'butir_soal',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subjectAssignmentId: uuid('pengampu_mapel_id')
      .notNull()
      .references(() => subjectAssignments.id, { onDelete: 'cascade' }),
    teachingDocumentId: uuid('perangkat_ajar_id').references(() => teachingDocuments.id, {
      onDelete: 'set null',
    }),
    learningObjectiveCode: varchar('kode_tp', { length: 40 }),
    learningObjective: text('tujuan_pembelajaran').notNull(),
    questionType: questionTypeEnum('jenis').notNull(),
    difficulty: questionDifficultyEnum('tingkat_kesulitan').notNull(),
    questionText: text('isi_soal').notNull(),
    options: jsonb('pilihan_jawaban').$type<Array<{ label: string; text: string }> | null>(),
    answerKey: text('kunci_jawaban').notNull(),
    scoringRubric: text('pedoman_penskoran'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('butir_soal_pengampu_idx').on(table.subjectAssignmentId),
    index('butir_soal_perangkat_idx').on(table.teachingDocumentId),
    index('butir_soal_jenis_idx').on(table.questionType),
    index('butir_soal_tingkat_idx').on(table.difficulty),
    index('butir_soal_diperbarui_idx').on(table.updatedAt),
  ],
)

// Tabel kisi_kisi (Tahap 3 — Tahap C): dokumen kisi-kisi penilaian yang disusun dari butir soal pilihan guru
export const questionBlueprints = pgTable(
  'kisi_kisi',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subjectAssignmentId: uuid('pengampu_mapel_id')
      .notNull()
      .references(() => subjectAssignments.id, { onDelete: 'cascade' }),
    title: varchar('judul', { length: 200 }).notNull(),
    assessmentLabel: varchar('nama_asesmen', { length: 120 }),
    notes: text('catatan'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('kisi_kisi_pengampu_idx').on(table.subjectAssignmentId),
    index('kisi_kisi_diperbarui_idx').on(table.updatedAt),
  ],
)

// Tabel butir_kisi_kisi (Tahap 3 — Tahap C): daftar butir soal terpilih beserta nomor soal, indikator, dan bobot skor dalam satu kisi-kisi
export const questionBlueprintItems = pgTable(
  'butir_kisi_kisi',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    blueprintId: uuid('kisi_kisi_id')
      .notNull()
      .references(() => questionBlueprints.id, { onDelete: 'cascade' }),
    questionItemId: uuid('butir_soal_id')
      .notNull()
      .references(() => questionItems.id, { onDelete: 'cascade' }),
    questionNumber: integer('nomor_soal').notNull(),
    indicator: text('indikator_soal'),
    scoreWeight: integer('bobot_skor').notNull().default(1),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('butir_kisi_kisi_unik_idx').on(table.blueprintId, table.questionItemId),
    index('butir_kisi_kisi_kisi_nomor_idx').on(table.blueprintId, table.questionNumber),
    index('butir_kisi_kisi_soal_idx').on(table.questionItemId),
    check('butir_kisi_kisi_nomor_positif_check', sql`${table.questionNumber} >= 1`),
    check('butir_kisi_kisi_bobot_positif_check', sql`${table.scoreWeight} >= 1`),
  ],
)

// Tabel butir_analisis_asesmen (Tahap 3 — Tahap D): daftar nomor butir soal & skor maksimal untuk analisis per asesmen
export const assessmentAnalysisItems = pgTable(
  'butir_analisis_asesmen',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assessmentId: uuid('asesmen_id')
      .notNull()
      .references(() => assessments.id, { onDelete: 'cascade' }),
    questionItemId: uuid('butir_soal_id').references(() => questionItems.id, {
      onDelete: 'set null',
    }),
    questionNumber: integer('nomor_soal').notNull(),
    label: varchar('label_butir', { length: 255 }),
    maxScore: numeric('skor_maksimal', { precision: 6, scale: 2 }).notNull().default('1.00'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('butir_analisis_asesmen_nomor_unik_idx').on(
      table.assessmentId,
      table.questionNumber,
    ),
    index('butir_analisis_asesmen_asesmen_idx').on(table.assessmentId),
    index('butir_analisis_asesmen_soal_idx').on(table.questionItemId),
    check('butir_analisis_asesmen_nomor_positif_check', sql`${table.questionNumber} >= 1`),
    check('butir_analisis_asesmen_skor_maks_positif_check', sql`${table.maxScore} > 0`),
  ],
)

// Tabel hasil_butir_siswa (Tahap 3 — Tahap D): skor yang diperoleh setiap siswa pada setiap butir soal di asesmen terkait
export const studentItemScores = pgTable(
  'hasil_butir_siswa',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    analysisItemId: uuid('butir_analisis_id')
      .notNull()
      .references(() => assessmentAnalysisItems.id, { onDelete: 'cascade' }),
    studentId: uuid('siswa_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    score: numeric('skor_diperoleh', { precision: 6, scale: 2 }).notNull(),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('hasil_butir_siswa_butir_siswa_unik_idx').on(
      table.analysisItemId,
      table.studentId,
    ),
    index('hasil_butir_siswa_butir_idx').on(table.analysisItemId),
    index('hasil_butir_siswa_siswa_idx').on(table.studentId),
    check('hasil_butir_siswa_skor_non_negatif_check', sql`${table.score} >= 0`),
  ],
)

export const supervisionActionEnum = pgEnum('aksi_supervisi', ['disetujui', 'dikembalikan'])

// Tabel catatan_supervisi (Tahap 3 — Tahap E): riwayat persetujuan dan pengembalian perangkat ajar oleh Kepala Sekolah (tanpa skor kinerja guru)
export const supervisionNotes = pgTable(
  'catatan_supervisi',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    teachingDocumentId: uuid('perangkat_ajar_id')
      .notNull()
      .references(() => teachingDocuments.id, { onDelete: 'cascade' }),
    reviewerId: text('peninjau_id').references(() => users.id, { onDelete: 'set null' }),
    action: supervisionActionEnum('aksi').notNull(),
    notes: text('catatan'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('catatan_supervisi_perangkat_waktu_idx').on(table.teachingDocumentId, table.createdAt),
    index('catatan_supervisi_peninjau_idx').on(table.reviewerId),
  ],
)

export const onlineAssignmentStatusEnum = pgEnum('status_tugas', ['draft', 'terbit'])

export const studentAssignmentAttemptStatusEnum = pgEnum('status_pengerjaan_tugas', [
  'belum_mulai',
  'sedang_dikerjakan',
  'dikumpulkan',
  'sudah_dinilai',
])

// Tabel tugas (Tahap 4 — Tahap A): tugas online per penugasan mengajar, dapat terhubung opsional ke asesmen di menu Nilai
export const onlineAssignments = pgTable(
  'tugas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    subjectAssignmentId: uuid('pengampu_mapel_id')
      .notNull()
      .references(() => subjectAssignments.id, { onDelete: 'cascade' }),
    assessmentId: uuid('asesmen_id').references(() => assessments.id, { onDelete: 'set null' }),
    title: varchar('judul', { length: 200 }).notNull(),
    instructions: text('petunjuk'),
    status: onlineAssignmentStatusEnum('status').notNull().default('draft'),
    openAt: timestamp('waktu_buka', { withTimezone: true }),
    dueAt: timestamp('waktu_tutup', { withTimezone: true }),
    publishedAt: timestamp('diterbitkan_pada', { withTimezone: true }),
    resultPublishedAt: timestamp('hasil_diterbitkan_pada', { withTimezone: true }),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('tugas_pengampu_idx').on(table.subjectAssignmentId),
    index('tugas_status_idx').on(table.status),
    index('tugas_asesmen_idx').on(table.assessmentId),
    index('tugas_diperbarui_idx').on(table.updatedAt),
  ],
)

// Tabel soal_tugas (Tahap 4 — Tahap A): daftar soal pilihan ganda/uraian dalam satu tugas (salinan mandiri, boleh merujuk ke butir_soal)
export const onlineAssignmentQuestions = pgTable(
  'soal_tugas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assignmentId: uuid('tugas_id')
      .notNull()
      .references(() => onlineAssignments.id, { onDelete: 'cascade' }),
    questionItemId: uuid('butir_soal_id').references(() => questionItems.id, {
      onDelete: 'set null',
    }),
    orderNumber: integer('urutan').notNull(),
    questionType: questionTypeEnum('jenis').notNull(),
    questionText: text('isi_soal').notNull(),
    options: jsonb('pilihan_jawaban').$type<Array<{ label: string; text: string }> | null>(),
    answerKey: text('kunci_jawaban').notNull(),
    scoringRubric: text('pedoman_penskoran'),
    maxScore: numeric('skor_maksimal', { precision: 6, scale: 2 }).notNull().default('10.00'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('soal_tugas_tugas_urutan_unik_idx').on(table.assignmentId, table.orderNumber),
    index('soal_tugas_tugas_idx').on(table.assignmentId),
    index('soal_tugas_butir_soal_idx').on(table.questionItemId),
    check('soal_tugas_urutan_positif_check', sql`${table.orderNumber} >= 1`),
    check('soal_tugas_skor_maks_positif_check', sql`${table.maxScore} > 0`),
  ],
)

// Tabel pengerjaan_tugas (Tahap 4 — siap untuk Tahap B & C): 1 pengerjaan unik per siswa per tugas
export const studentAssignmentAttempts = pgTable(
  'pengerjaan_tugas',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assignmentId: uuid('tugas_id')
      .notNull()
      .references(() => onlineAssignments.id, { onDelete: 'cascade' }),
    studentId: uuid('siswa_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    status: studentAssignmentAttemptStatusEnum('status').notNull().default('belum_mulai'),
    startedAt: timestamp('waktu_mulai', { withTimezone: true }),
    submittedAt: timestamp('waktu_kumpul', { withTimezone: true }),
    totalScore: numeric('nilai_total', { precision: 6, scale: 2 }),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('pengerjaan_tugas_tugas_siswa_unik_idx').on(table.assignmentId, table.studentId),
    index('pengerjaan_tugas_tugas_status_idx').on(table.assignmentId, table.status),
    index('pengerjaan_tugas_siswa_idx').on(table.studentId),
    check(
      'pengerjaan_tugas_nilai_non_negatif_check',
      sql`${table.totalScore} IS NULL OR ${table.totalScore} >= 0`,
    ),
  ],
)

// Tabel jawaban_siswa (Tahap 4 — siap untuk Tahap B & C): jawaban siswa per soal tugas beserta skor & catatan guru
export const studentAssignmentAnswers = pgTable(
  'jawaban_siswa',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    attemptId: uuid('pengerjaan_tugas_id')
      .notNull()
      .references(() => studentAssignmentAttempts.id, { onDelete: 'cascade' }),
    questionId: uuid('soal_tugas_id')
      .notNull()
      .references(() => onlineAssignmentQuestions.id, { onDelete: 'cascade' }),
    answerText: text('isi_jawaban'),
    selectedOption: varchar('pilihan_dipilih', { length: 10 }),
    score: numeric('skor', { precision: 6, scale: 2 }),
    teacherNotes: text('catatan_guru'),
    createdAt: timestamp('dibuat_pada', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('diperbarui_pada', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('jawaban_siswa_pengerjaan_soal_unik_idx').on(table.attemptId, table.questionId),
    index('jawaban_siswa_pengerjaan_idx').on(table.attemptId),
    index('jawaban_siswa_soal_idx').on(table.questionId),
    check('jawaban_siswa_skor_non_negatif_check', sql`${table.score} IS NULL OR ${table.score} >= 0`),
  ],
)



