// Pembantu format respons error validasi Zod agar seragam di seluruh endpoint Hono
export function formatZodValidationResponse(
  issues: ReadonlyArray<{ path: PropertyKey[]; message: string }>,
) {
  const fieldErrors: Record<string, string[]> = {}
  for (const issue of issues) {
    const fieldName = issue.path.map(String).join('.') || '_form'
    if (!fieldErrors[fieldName]) {
      fieldErrors[fieldName] = []
    }
    fieldErrors[fieldName].push(issue.message)
  }

  return {
    code: 'VALIDATION_ERROR',
    message: issues[0]?.message ?? 'Data yang dikirim tidak valid.',
    fieldErrors,
  }
}
