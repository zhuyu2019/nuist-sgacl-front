import { AppRouteRecord } from '@/types/router'

export const userCenterRoutes: AppRouteRecord = {
  path: '/user-center',
  name: 'UserCenter',
  component: '/system/user-center',
  meta: {
    title: 'menus.system.userCenter',
    icon: 'ri:user-smile-line',
    isHide: true,
    keepAlive: true,
    isHideTab: false
  }
}
