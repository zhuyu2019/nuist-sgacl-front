import { useRoute } from 'vue-router'
import { useAppMode } from '@/hooks/core/useAppMode'
import type { AppRouteRecord } from '@/types/router'

type AuthItem = NonNullable<AppRouteRecord['meta']['authList']>[number]

export const useAuth = () => {
  const route = useRoute()
  const { isFrontendMode } = useAppMode()

  const backendAuthList: AuthItem[] = Array.isArray(route.meta.authList)
    ? (route.meta.authList as AuthItem[])
    : []

  const hasAuth = (auth: string): boolean => {
    if (!auth) return true
    if (isFrontendMode.value) return true
    if (backendAuthList.length === 0) return true
    return backendAuthList.some((item) => item?.authMark === auth)
  }

  return {
    hasAuth
  }
}
