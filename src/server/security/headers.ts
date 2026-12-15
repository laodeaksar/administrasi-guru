import { isProductionRuntime } from '@/server/auth'

// Kebijakan CSP awal dalam mode Report-Only sesuai rencana Fase 2.3 (siap ditegakkan setelah pemantauan tanpa pelanggaran)
export const CSP_REPORT_ONLY_VALUE = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export function buildSecurityHeaders(options?: { isProduction?: boolean }): Record<string, string> {
  const isProd = options?.isProduction ?? isProductionRuntime()
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy-Report-Only': CSP_REPORT_ONLY_VALUE,
  }

  // Keputusan Project Owner: produksi dibuka langsung di browser (tanpa iframe)
  if (isProd) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains'
    headers['X-Frame-Options'] = 'DENY'
  }

  return headers
}
