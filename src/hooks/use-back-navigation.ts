import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useCallback } from 'react'
import { consumeBackTarget, resolveBackTarget } from '@/lib/navigation-history'

export interface UseBackNavigationOptions {
  explicitReturnTo?: string
  fallbackTo: string
}

export interface GoBackOptions {
  replace?: boolean
}

export type NavigateBackFn = (options?: GoBackOptions) => Promise<void>

// Hook seragam untuk tombol Kembali, tombol Batal, dan arah kembali setelah Simpan di seluruh halaman
export function useBackNavigation({ explicitReturnTo, fallbackTo }: UseBackNavigationOptions) {
  const navigate = useNavigate()
  const currentPathname = useRouterState({ select: (state) => state.location.pathname })

  const getBackTarget = useCallback(
    () =>
      resolveBackTarget({
        explicitReturnTo,
        currentPathname,
        fallbackTo,
      }),
    [explicitReturnTo, currentPathname, fallbackTo],
  )

  const goBack: NavigateBackFn = useCallback(
    (options) => {
      const targetHref = consumeBackTarget({
        explicitReturnTo,
        currentPathname,
        fallbackTo,
      })
      return navigate({
        href: targetHref,
        replace: options?.replace ?? false,
      })
    },
    [explicitReturnTo, currentPathname, fallbackTo, navigate],
  )

  return {
    getBackTarget,
    goBack,
  }
}
