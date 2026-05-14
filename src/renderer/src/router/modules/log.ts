import { AppRouteRecord } from '@/types/router'

export const logRoutes: AppRouteRecord = {
  path: '/log',
  name: 'Log',
  component: '/index/index',
  meta: {
    title: 'menus.log.title',
    icon: 'ri:file-list-3-line',
    roles: ['R_SUPER', 'R_ADMIN']
  },
  children: [
    {
      path: 'login-log',
      name: 'LoginLog',
      component: '/system/log/login-log',
      meta: {
        title: 'menus.log.loginLog',
        icon: 'ri:login-circle-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    },
    {
      path: 'operation-log',
      name: 'OperationLog',
      component: '/system/log/operation-log',
      meta: {
        title: 'menus.log.operationLog',
        icon: 'ri:history-line',
        keepAlive: true,
        roles: ['R_SUPER', 'R_ADMIN']
      }
    }
  ]
}
