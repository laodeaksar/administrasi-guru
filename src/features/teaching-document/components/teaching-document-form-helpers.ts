import { useForm } from '@tanstack/react-form'
import { mapZodIssuesToFormFields } from '@/components/form'
import {
  type ActiveTeachingDocumentType,
  type CurriculumPhase,
  TEACHING_DOCUMENT_TYPES,
} from '@/shared/constants/teaching-document'
import {
  type TeachingDocumentPayload,
  teachingDocumentPayloadSchema,
} from '@/shared/schemas/teaching-document'
import type {
  TeachingDocumentAssignmentOptionDto,
  TeachingDocumentDetailDto,
} from '@/shared/types/teaching-document'

// Nilai angka di formulir mendukung string kosong agar pengguna bebas mengosongkan kolom sebelum mengetik
export type FormNumberValue = number | ''

export interface CpAtpObjectiveFormItem {
  code: string
  objective: string
  jpAllocation: FormNumberValue
  topicScope: string
}

export interface CpAtpFormContent {
  phase: CurriculumPhase
  element: string
  cpStatement: string
  learningObjectives: CpAtpObjectiveFormItem[]
  notes: string
}

export interface ModulAjarFormContent {
  phase: CurriculumPhase
  jpAllocation: FormNumberValue
  initialCompetency: string
  pancasilaProfile: string[]
  facilitiesAndInfrastructure: string
  targetStudents: string
  learningModel: string
  learningObjectives: string
  meaningfulUnderstanding: string
  triggerQuestions: string
  openingActivities: string
  coreActivities: string
  closingActivities: string
  assessment: string
  enrichmentAndRemedial: string
  appendixNotes: string
}

export interface ProtaFormItem {
  semester: 'ganjil' | 'genap'
  code: string
  topic: string
  jpAllocation: FormNumberValue
  notes: string
}

export interface ProtaFormContent {
  phase: CurriculumPhase
  jpPerWeek: FormNumberValue
  meetingsPerWeek: FormNumberValue
  items: ProtaFormItem[]
  notes: string
}

export interface ProsemFormItem {
  code: string
  topic: string
  jpAllocation: FormNumberValue
  plannedMeetings: FormNumberValue
  scheduledWeeks: string[]
  notes: string
}

export interface ProsemFormContent {
  phase: CurriculumPhase
  semester: 'ganjil' | 'genap'
  jpPerWeek: FormNumberValue
  meetingsPerWeek: FormNumberValue
  items: ProsemFormItem[]
  notes: string
}

export interface TeachingDocumentFormValues {
  type: ActiveTeachingDocumentType
  subjectAssignmentId: string
  title: string
  removeAttachment: boolean
  cpAtp: CpAtpFormContent
  modulAjar: ModulAjarFormContent
  prota: ProtaFormContent
  prosem: ProsemFormContent
}

type ActiveBranchKey = 'cpAtp' | 'modulAjar' | 'prota' | 'prosem'

const TYPE_TO_BRANCH_KEY: Record<ActiveTeachingDocumentType, ActiveBranchKey> = {
  [TEACHING_DOCUMENT_TYPES.CP_ATP]: 'cpAtp',
  [TEACHING_DOCUMENT_TYPES.MODUL_AJAR]: 'modulAjar',
  [TEACHING_DOCUMENT_TYPES.PROTA]: 'prota',
  [TEACHING_DOCUMENT_TYPES.PROSEM]: 'prosem',
}

export function toSafeNumber(value: FormNumberValue | null | undefined, fallback = 0): number {
  if (value === '' || value === null || value === undefined) return fallback
  const num = Number(value)
  return Number.isFinite(num) ? num : fallback
}

function normalizeNumberForSchema(value: FormNumberValue): number | undefined {
  if (value === '') return undefined
  return value
}

export function createEmptyCpAtpContent(): CpAtpFormContent {
  return {
    phase: 'Fase D',
    element: '',
    cpStatement: '',
    learningObjectives: [
      {
        code: 'TP-1',
        objective: '',
        jpAllocation: 2,
        topicScope: '',
      },
    ],
    notes: '',
  }
}

export function createEmptyModulAjarContent(): ModulAjarFormContent {
  return {
    phase: 'Fase D',
    jpAllocation: 2,
    initialCompetency: '',
    pancasilaProfile: [],
    facilitiesAndInfrastructure: '',
    targetStudents: 'Peserta didik reguler',
    learningModel: 'Tatap Muka',
    learningObjectives: '',
    meaningfulUnderstanding: '',
    triggerQuestions: '',
    openingActivities: '',
    coreActivities: '',
    closingActivities: '',
    assessment: '',
    enrichmentAndRemedial: '',
    appendixNotes: '',
  }
}

export function createEmptyProtaContent(
  scheduleHint?: TeachingDocumentAssignmentOptionDto['scheduleHint'] | null,
): ProtaFormContent {
  const jpPerWeek =
    scheduleHint?.hasSchedule && scheduleHint.suggestedJpPerWeek > 0
      ? scheduleHint.suggestedJpPerWeek
      : 2
  const meetingsPerWeek =
    scheduleHint?.hasSchedule && scheduleHint.meetingsPerWeek > 0
      ? scheduleHint.meetingsPerWeek
      : 1

  return {
    phase: 'Fase D',
    jpPerWeek,
    meetingsPerWeek,
    items: [
      {
        semester: 'ganjil',
        code: 'ATP-1',
        topic: '',
        jpAllocation: Math.max(2, jpPerWeek),
        notes: '',
      },
    ],
    notes: '',
  }
}

export function createEmptyProsemContent(
  activeSemester: 'ganjil' | 'genap',
  scheduleHint?: TeachingDocumentAssignmentOptionDto['scheduleHint'] | null,
): ProsemFormContent {
  const jpPerWeek =
    scheduleHint?.hasSchedule && scheduleHint.suggestedJpPerWeek > 0
      ? scheduleHint.suggestedJpPerWeek
      : 2
  const meetingsPerWeek =
    scheduleHint?.hasSchedule && scheduleHint.meetingsPerWeek > 0
      ? scheduleHint.meetingsPerWeek
      : 1

  return {
    phase: 'Fase D',
    semester: activeSemester,
    jpPerWeek,
    meetingsPerWeek,
    items: [
      {
        code: 'TP-1',
        topic: '',
        jpAllocation: Math.max(2, jpPerWeek),
        plannedMeetings: Math.max(1, meetingsPerWeek),
        scheduledWeeks: [],
        notes: '',
      },
    ],
    notes: '',
  }
}

export function buildInitialTeachingDocumentFormValues(params: {
  existingDoc: TeachingDocumentDetailDto | null
  defaultType: ActiveTeachingDocumentType
  defaultAssignmentId: string
  activeSemester: 'ganjil' | 'genap'
  initialScheduleHint?: TeachingDocumentAssignmentOptionDto['scheduleHint'] | null
}): TeachingDocumentFormValues {
  const { existingDoc, defaultType, defaultAssignmentId, activeSemester, initialScheduleHint } =
    params

  const cpAtp: CpAtpFormContent =
    existingDoc && existingDoc.type === 'cp_atp'
      ? {
          ...createEmptyCpAtpContent(),
          ...existingDoc.content,
          learningObjectives:
            existingDoc.content.learningObjectives?.length > 0
              ? existingDoc.content.learningObjectives.map((item) => ({ ...item }))
              : createEmptyCpAtpContent().learningObjectives,
        }
      : createEmptyCpAtpContent()

  const modulAjar: ModulAjarFormContent =
    existingDoc && existingDoc.type === 'modul_ajar'
      ? {
          ...createEmptyModulAjarContent(),
          ...existingDoc.content,
          pancasilaProfile: [...(existingDoc.content.pancasilaProfile ?? [])],
        }
      : createEmptyModulAjarContent()

  const prota: ProtaFormContent =
    existingDoc && existingDoc.type === 'prota'
      ? {
          ...createEmptyProtaContent(initialScheduleHint),
          ...existingDoc.content,
          items:
            existingDoc.content.items?.length > 0
              ? existingDoc.content.items.map((item) => ({ ...item }))
              : createEmptyProtaContent(initialScheduleHint).items,
        }
      : createEmptyProtaContent(initialScheduleHint)

  const prosem: ProsemFormContent =
    existingDoc && existingDoc.type === 'prosem'
      ? {
          ...createEmptyProsemContent(activeSemester, initialScheduleHint),
          ...existingDoc.content,
          items:
            existingDoc.content.items?.length > 0
              ? existingDoc.content.items.map((item) => ({
                  ...item,
                  scheduledWeeks: [...(item.scheduledWeeks ?? [])],
                }))
              : createEmptyProsemContent(activeSemester, initialScheduleHint).items,
        }
      : createEmptyProsemContent(activeSemester, initialScheduleHint)

  return {
    type: defaultType,
    subjectAssignmentId: defaultAssignmentId,
    title: existingDoc?.title ?? '',
    removeAttachment: false,
    cpAtp,
    modulAjar,
    prota,
    prosem,
  }
}

// Menyusun kandidat payload sesuai jenis dokumen aktif untuk divalidasi dengan skema Zod bersama
export function buildTeachingDocumentCandidate(value: TeachingDocumentFormValues) {
  if (value.type === TEACHING_DOCUMENT_TYPES.CP_ATP) {
    return {
      subjectAssignmentId: value.subjectAssignmentId,
      type: TEACHING_DOCUMENT_TYPES.CP_ATP,
      title: value.title,
      removeAttachment: value.removeAttachment,
      content: {
        ...value.cpAtp,
        learningObjectives: value.cpAtp.learningObjectives.map((item) => ({
          ...item,
          jpAllocation: normalizeNumberForSchema(item.jpAllocation),
        })),
      },
    }
  }

  if (value.type === TEACHING_DOCUMENT_TYPES.MODUL_AJAR) {
    return {
      subjectAssignmentId: value.subjectAssignmentId,
      type: TEACHING_DOCUMENT_TYPES.MODUL_AJAR,
      title: value.title,
      removeAttachment: value.removeAttachment,
      content: {
        ...value.modulAjar,
        jpAllocation: normalizeNumberForSchema(value.modulAjar.jpAllocation),
      },
    }
  }

  if (value.type === TEACHING_DOCUMENT_TYPES.PROTA) {
    return {
      subjectAssignmentId: value.subjectAssignmentId,
      type: TEACHING_DOCUMENT_TYPES.PROTA,
      title: value.title,
      removeAttachment: value.removeAttachment,
      content: {
        ...value.prota,
        jpPerWeek: normalizeNumberForSchema(value.prota.jpPerWeek),
        meetingsPerWeek: normalizeNumberForSchema(value.prota.meetingsPerWeek),
        items: value.prota.items.map((item) => ({
          ...item,
          jpAllocation: normalizeNumberForSchema(item.jpAllocation),
        })),
      },
    }
  }

  return {
    subjectAssignmentId: value.subjectAssignmentId,
    type: TEACHING_DOCUMENT_TYPES.PROSEM,
    title: value.title,
    removeAttachment: value.removeAttachment,
    content: {
      ...value.prosem,
      jpPerWeek: normalizeNumberForSchema(value.prosem.jpPerWeek),
      meetingsPerWeek: normalizeNumberForSchema(value.prosem.meetingsPerWeek),
      items: value.prosem.items.map((item) => ({
        ...item,
        jpAllocation: normalizeNumberForSchema(item.jpAllocation),
        plannedMeetings: normalizeNumberForSchema(item.plannedMeetings),
      })),
    },
  }
}

// Memvalidasi nilai formulir terhadap skema Zod bersama dan memetakan path error ke kunci field TanStack React Form
export function validateTeachingDocumentFormValues(value: TeachingDocumentFormValues) {
  const candidate = buildTeachingDocumentCandidate(value)
  const parsed = teachingDocumentPayloadSchema.safeParse(candidate)
  if (parsed.success) {
    return { success: true as const, data: parsed.data }
  }

  const branchKey = TYPE_TO_BRANCH_KEY[value.type]
  const remappedIssues = parsed.error.issues.map((issue) => ({
    message: issue.message,
    path: issue.path[0] === 'content' ? [branchKey, ...issue.path.slice(1)] : issue.path,
  }))
  const { fields, firstMessage } = mapZodIssuesToFormFields(remappedIssues)

  return {
    success: false as const,
    formError: firstMessage ?? 'Masih ada kolom wajib yang belum lengkap.',
    fields,
  }
}

// Hook formulir TanStack React Form terpusat untuk Perangkat Ajar (dipakai bersama oleh form utama & Prota/Prosem)
export function useTeachingDocumentForm(params: {
  defaultValues: TeachingDocumentFormValues
  onValidSubmit: (payload: TeachingDocumentPayload) => Promise<void>
  onInvalidSubmit: () => void
}) {
  const { defaultValues, onValidSubmit, onInvalidSubmit } = params

  return useForm({
    defaultValues,
    validators: {
      onSubmit: ({ value }) => {
        const result = validateTeachingDocumentFormValues(value)
        if (!result.success) {
          return {
            form: result.formError,
            fields: result.fields,
          }
        }
        return undefined
      },
    },
    onSubmitInvalid: () => {
      onInvalidSubmit()
    },
    onSubmit: async ({ value }) => {
      const result = validateTeachingDocumentFormValues(value)
      if (!result.success) {
        onInvalidSubmit()
        return
      }
      await onValidSubmit(result.data)
    },
  })
}

export type TeachingDocumentFormApi = ReturnType<typeof useTeachingDocumentForm>
