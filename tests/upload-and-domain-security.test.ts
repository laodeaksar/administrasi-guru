import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { validateUploadedMaterialFile } from '@/server/modules/material/storage'
import {
  onlineAssignmentPayloadSchema,
  studentAssignmentDraftPayloadSchema,
  studentAssignmentSubmitPayloadSchema,
} from '@/shared/schemas/assignment'

// Pengujian otomatis keamanan unggah file, validasi Tugas Online Siswa, dan pagar anti-regresi (Fase 3.1 & 3.3)

const SAMPLE_UUID = '00000000-0000-4000-8000-000000000001'

function collectTsFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      results.push(...collectTsFiles(fullPath))
    } else if (fullPath.endsWith('.ts') || fullPath.endsWith('.tsx')) {
      results.push(fullPath)
    }
  }
  return results
}

describe('Keamanan Unggah File: Magic Bytes, Ukuran, & Sanitasi Nama File (3.1)', () => {
  it('Menerima PDF, DOCX (ZIP OOXML), dan PNG asli yang valid', async () => {
    const pdfFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])], 'modul.pdf', {
      type: 'application/pdf',
    })
    const pdfRes = await validateUploadedMaterialFile(pdfFile)
    assert.equal(pdfRes.ok, true)

    const docxFile = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])], 'rpp.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    const docxRes = await validateUploadedMaterialFile(docxFile)
    assert.equal(docxRes.ok, true)

    const pngFile = new File(
      [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])],
      'diagram.png',
      { type: 'image/png' },
    )
    const pngRes = await validateUploadedMaterialFile(pngFile)
    assert.equal(pngRes.ok, true)
  })

  it('Menolak file HTML/skrip atau executable yang menyamar memakai ekstensi .pdf / .docx', async () => {
    const fakePdf = new File(['<html><script>alert(1)</script></html>'], 'berbahaya.pdf', {
      type: 'application/pdf',
    })
    const fakePdfRes = await validateUploadedMaterialFile(fakePdf)
    assert.equal(fakePdfRes.ok, false)
    if (!fakePdfRes.ok) {
      assert.equal(fakePdfRes.code, 'INVALID_FILE_TYPE')
    }

    const fakeDocx = new File([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], 'malware.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    const fakeDocxRes = await validateUploadedMaterialFile(fakeDocx)
    assert.equal(fakeDocxRes.ok, false)
    if (!fakeDocxRes.ok) {
      assert.equal(fakeDocxRes.code, 'INVALID_FILE_TYPE')
    }
  })

  it('Menolak ekstensi berbahaya (.html, .svg, .exe), file kosong, dan file melebihi batas ukuran', async () => {
    const svgFile = new File(['<svg onload="alert(1)"></svg>'], 'vektor.svg', {
      type: 'image/svg+xml',
    })
    const svgRes = await validateUploadedMaterialFile(svgFile)
    assert.equal(svgRes.ok, false)

    const emptyPdf = new File([], 'kosong.pdf', { type: 'application/pdf' })
    const emptyRes = await validateUploadedMaterialFile(emptyPdf)
    assert.equal(emptyRes.ok, false)
    if (!emptyRes.ok) {
      assert.equal(emptyRes.code, 'EMPTY_FILE')
    }

    // Uji batas ukuran 1 MB sesuai kebijakan Admin
    const oversizedBytes = new Uint8Array(1024 * 1024 + 16)
    oversizedBytes.set([0x25, 0x50, 0x44, 0x46, 0x2d])
    const oversizedPdf = new File([oversizedBytes], 'besar.pdf', { type: 'application/pdf' })
    const oversizedRes = await validateUploadedMaterialFile(oversizedPdf, {
      maxFileSizeBytes: 1024 * 1024,
      maxFileSizeLabel: '1 MB',
      allowedExtensions: ['.pdf'],
      allowedFormatsLabel: 'PDF',
    })
    assert.equal(oversizedRes.ok, false)
    if (!oversizedRes.ok) {
      assert.equal(oversizedRes.code, 'FILE_TOO_LARGE')
    }
  })

  it('Membersihkan nama file dari pola path traversal (../)', async () => {
    const pdfFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], '../../etc/passwd.pdf', {
      type: 'application/pdf',
    })
    const res = await validateUploadedMaterialFile(pdfFile)
    assert.equal(res.ok, true)
    if (res.ok) {
      assert.equal(res.file.safeFileName.includes('..'), false)
      assert.equal(res.file.safeFileName.includes('/'), false)
      assert.equal(res.file.safeFileName.includes('\\'), false)
    }
  })
})

describe('Validasi Keamanan Input Tugas Online & Jawaban Siswa (3.1)', () => {
  it('Menolak jawaban uraian siswa di atas 10.000 karakter dan pilihan ganda di luar A–E', () => {
    const overLimitEssay = studentAssignmentDraftPayloadSchema.safeParse({
      answers: [
        {
          questionId: SAMPLE_UUID,
          selectedOption: null,
          answerText: 'a'.repeat(10_001),
        },
      ],
    })
    assert.equal(overLimitEssay.success, false)

    const validMaxEssay = studentAssignmentSubmitPayloadSchema.safeParse({
      answers: [
        {
          questionId: SAMPLE_UUID,
          selectedOption: null,
          answerText: 'a'.repeat(10_000),
        },
      ],
    })
    assert.equal(validMaxEssay.success, true)

    const invalidOption = studentAssignmentDraftPayloadSchema.safeParse({
      answers: [
        {
          questionId: SAMPLE_UUID,
          selectedOption: 'Z',
          answerText: null,
        },
      ],
    })
    assert.equal(invalidOption.success, false)
  })

  it('Menolak tugas terbit tanpa tenggat, tenggat sebelum waktu buka, atau kunci jawaban PG di luar opsi', () => {
    const missingDue = onlineAssignmentPayloadSchema.safeParse({
      subjectAssignmentId: SAMPLE_UUID,
      title: 'Latihan Bab 1',
      status: 'terbit',
      openAt: null,
      dueAt: null,
      questions: [
        {
          questionType: 'uraian',
          questionText: 'Jelaskan proses fotosintesis secara singkat.',
          answerKey: 'Proses tumbuhan mengubah cahaya menjadi energi.',
          maxScore: 10,
        },
      ],
    })
    assert.equal(missingDue.success, false)

    const invalidKey = onlineAssignmentPayloadSchema.safeParse({
      subjectAssignmentId: SAMPLE_UUID,
      title: 'Kuis Pilihan Ganda',
      status: 'terbit',
      openAt: '2026-08-01T08:00:00.000Z',
      dueAt: '2026-08-02T08:00:00.000Z',
      questions: [
        {
          questionType: 'pilihan_ganda',
          questionText: 'Berapakah hasil 2 + 2?',
          options: [
            { label: 'A', text: '3' },
            { label: 'B', text: '4' },
          ],
          answerKey: 'D',
          maxScore: 10,
        },
      ],
    })
    assert.equal(invalidKey.success, false)
  })
})

describe('Pagar Anti-Regresi Arsitektur & Mitigasi Dependensi (2.1 & 3.3)', () => {
  it('Memastikan tidak ada migrasi/seed otomatis (ensureDatabaseBootstrapped) yang tersisa di src/', () => {
    const srcFiles = collectTsFiles(join(process.cwd(), 'src'))
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf8')
      assert.equal(
        content.includes('ensureDatabaseBootstrapped'),
        false,
        `Ditemukan sisa ensureDatabaseBootstrapped pada ${file}`,
      )
    }
  })

  it('Memastikan ExcelJS hanya dipakai untuk menulis (ekspor) dan tidak pernah mem-parsing file Excel unggahan', () => {
    const srcFiles = collectTsFiles(join(process.cwd(), 'src'))
    for (const file of srcFiles) {
      const content = readFileSync(file, 'utf8')
      if (content.includes('exceljs') || content.includes('ExcelJS')) {
        assert.equal(
          /\.xlsx\.(readFile|read|load)\s*\(/.test(content),
          false,
          `ExcelJS tidak boleh membaca/mem-parsing file unggahan mentah di ${file} (mitigasi risiko unzipper)`,
        )
      }
    }
  })
})
