import type { AttitudeCategory } from '@/shared/constants/attitude'

export interface AttitudeAcademicYearDto {
  id: string
  name: string
  semester: 'ganjil' | 'genap'
}

export interface AttitudeClassOptionDto {
  id: string
  name: string
  gradeLevel: string
  isHomeroomClass: boolean
  isTaughtClass: boolean
}

export interface AttitudeStudentOptionDto {
  id: string
  nisn: string
  name: string
  classId: string
  className: string
}

export interface AttitudeNoteDto {
  id: string
  studentId: string
  studentName: string
  studentNisn: string
  classId: string | null
  className: string | null
  teacherId: string
  teacherName: string
  date: string
  category: AttitudeCategory
  description: string
  canEdit: boolean
  isHomeroomOnly: boolean
  createdAt: string
  updatedAt: string
}

export interface AttitudeNoteOptionsResponse {
  activeAcademicYear: AttitudeAcademicYearDto | null
  canCreate: boolean
  isHomeroomTeacher: boolean
  classes: AttitudeClassOptionDto[]
  recordableStudents: AttitudeStudentOptionDto[]
}

export interface AttitudeNoteListResponse {
  activeAcademicYear: AttitudeAcademicYearDto | null
  items: AttitudeNoteDto[]
  total: number
  page: number
  pageSize: number
}
