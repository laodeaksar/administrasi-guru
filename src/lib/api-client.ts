import { createIsomorphicFn } from '@tanstack/react-start'
import { ApiError, getDefaultErrorMessage, mapStatusToErrorCode } from './api-error'

// Menjalankan permintaan API: di server (SSR) langsung memanggil Hono di memori tanpa loopback HTTP;
// di browser langsung memakai fetch relatif dengan cookie otomatis via credentials: 'include'
const executeApiFetch = createIsomorphicFn()
  .server(async (pathWithQuery: string, init: RequestInit, headersList: [string, string][]) => {
    const { getRequestHeader, getRequestUrl } = await import('@tanstack/react-start/server')
    const url = getRequestUrl()
    const cookieHeader = getRequestHeader('cookie')
    const headers = new Headers(headersList)

    const isAbsoluteUrl = /^https?:\/\//i.test(pathWithQuery)
    const finalUrl = isAbsoluteUrl ? pathWithQuery : `${url.origin}${pathWithQuery}`

    // Hanya teruskan cookie sesi untuk permintaan internal same-origin, jangan pernah ke URL absolut eksternal
    if (!isAbsoluteUrl && cookieHeader && !headers.has('cookie')) {
      headers.set('cookie', cookieHeader)
    }

    // Panggil aplikasi Hono secara in-process untuk rute /api/* agar tidak memutar lewat HTTP loopback
    if (!isAbsoluteUrl && pathWithQuery.startsWith('/api/')) {
      if (!headers.has('sec-fetch-site')) {
        headers.set('sec-fetch-site', 'same-origin')
      }
      const { apiApp } = await import('@/server/app')
      const internalRequest = new Request(finalUrl, {
        method: init.method ?? 'GET',
        headers,
        ...(init.body !== undefined ? { body: init.body } : {}),
      })
      return apiApp.fetch(internalRequest)
    }

    return fetch(finalUrl, {
      ...init,
      headers,
      credentials: 'include',
    })
  })
  .client(async (pathWithQuery: string, init: RequestInit, headersList: [string, string][]) => {
    const headers = new Headers(headersList)
    return fetch(pathWithQuery, {
      ...init,
      headers,
      credentials: 'include',
    })
  })

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown
  query?: Record<string, string | number | boolean | null | undefined>
}

interface ServerErrorPayload {
  message?: string
  error?: string
  code?: string
  fieldErrors?: Record<string, string[]>
  details?: unknown
}

// Menyusun query string URL dengan aman sambil mengabaikan nilai kosong
function appendQueryParams(
  path: string,
  query?: Record<string, string | number | boolean | null | undefined>,
): string {
  if (!query) return path
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value))
    }
  }
  const qs = params.toString()
  if (!qs) return path
  return path.includes('?') ? `${path}&${qs}` : `${path}?${qs}`
}

// Memastikan respons JSON diurai dengan aman tanpa memicu crash saat body kosong
async function parseResponseBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined
  }
  const contentType = response.headers.get('content-type') ?? ''
  if (contentType.includes('application/json')) {
    try {
      return await response.json()
    } catch {
      return undefined
    }
  }
  const text = await response.text()
  return text || undefined
}

// Pemanggil API dasar yang berjalan di SSR maupun browser dengan bentuk error seragam
export async function apiRequest<TResponse>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<TResponse> {
  const { body, query, headers: customHeaders, ...restInit } = options
  const pathWithQuery = appendQueryParams(path, query)

  const headers = new Headers(customHeaders)
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json')
  }

  let serializedBody: BodyInit | undefined
  if (body !== undefined && body !== null) {
    if (body instanceof FormData || body instanceof URLSearchParams || typeof body === 'string') {
      serializedBody = body
    } else {
      if (!headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json')
      }
      serializedBody = JSON.stringify(body)
    }
  }

  const headersList: [string, string][] = []
  headers.forEach((value, key) => {
    headersList.push([key, value])
  })

  let response: Response
  try {
    response = await executeApiFetch(
      pathWithQuery,
      {
        ...restInit,
        body: serializedBody,
      },
      headersList,
    )
  } catch (networkError) {
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.',
      details: networkError,
    })
  }

  const payload = await parseResponseBody(response)

  if (!response.ok) {
    const errorBody =
      payload && typeof payload === 'object' ? (payload as ServerErrorPayload) : undefined

    const message =
      errorBody?.message || errorBody?.error || getDefaultErrorMessage(response.status)

    throw new ApiError({
      status: response.status,
      code: mapStatusToErrorCode(response.status),
      message,
      fieldErrors: errorBody?.fieldErrors,
      details: errorBody?.details ?? payload,
    })
  }

  return payload as TResponse
}

// Pintasan metode HTTP standar untuk dipakai di dalam folder queries/ tiap fitur
export const apiClient = {
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),

  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),

  put: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PUT', body }),

  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),

  delete: <T>(path: string, options?: Omit<ApiRequestOptions, 'method'>) =>
    apiRequest<T>(path, { ...options, method: 'DELETE' }),
}
