import type { StudentGender } from '../constants/academic'
import type { AcademicYearDto } from './settings'

type SemesterType = AcademicYearDto['semester']

// Tipe data bersama untuk modul Data Dasar (kelas, siswa, mata pelajaran, penugasan mengajar)

export interface ActiveAcademicYearSummary {
  id: string
  name: string
  semester: SemesterType
  label: string
}

export interface AcademicYearOptionDto extends ActiveAcademicYearSummary {
  isActive: boolean
}

export interface TeacherOptionDto {
  id: string
  name: string
  email: string
  nip: string | null
}

export interface ClassOptionDto {
  id: string
  name: string
  gradeLevel: string
  academicYearId: string
}

export interface SubjectOptionDto {
  id: string
  code: string
  name: string
}

export interface MasterDataOptionsResponse {
  activeAcademicYear: ActiveAcademicYearSummary | null
  academicYears: AcademicYearOptionDto[]
  teachers: TeacherOptionDto[]
  activeClasses: ClassOptionDto[]
  subjects: SubjectOptionDto[]
}

export interface ClassDto {
  id: string
  name: string
  gradeLevel: string
  academicYearId: string
  academicYearName: string
  academicYearSemester: SemesterType
  academicYearIsActive: boolean
  homeroomTeacherId: string | null
  homeroomTeacherName: string | null
  studentCount: number
  createdAt: string
}

export interface ClassListResponse {
  items: ClassDto[]
  total: number
  activeAcademicYear: ActiveAcademicYearSummary | null
}

export interface StudentDto {
  id: string
  nisn: string
  name: string
  gender: StudentGender
  isActive: boolean
  classId: string | null
  className: string | null
  userId: string | null
  hasAccount: boolean
  mustChangePassword: boolean | null
  createdAt: string
}

export interface StudentListResponse {
  items: StudentDto[]
  total: number
  activeAcademicYear: ActiveAcademicYearSummary | null
}

export interface SubjectDto {
  id: string
  code: string
  name: string
  assignmentCount: number
  createdAt: string
}

export interface SubjectListResponse {
  items: SubjectDto[]
  total: number
}

export interface SubjectAssignmentDto {
  id: string
  teacherId: string
  teacherName: string
  teacherNip: string | null
  classId: string
  className: string
  classGradeLevel: string
  subjectId: string
  subjectCode: string
  subjectName: string
  academicYearId: string
  scheduleCount: number
  createdAt: string
}

export interface SubjectAssignmentListResponse {
  items: SubjectAssignmentDto[]
  total: number
  activeAcademicYear: ActiveAcademicYearSummary | null
}
