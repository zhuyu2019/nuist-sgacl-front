import { AppRouteRecord } from '@/types/router'

export const dashboardRoutes: AppRouteRecord = {
  name: 'Dashboard',
  path: '/dashboard',
  component: '/index/index',
  meta: {
    title: 'menus.dashboard.title',
    icon: 'ri:pie-chart-line'
  },
  children: [
    {
      path: 'study-stats',
      name: 'StudyStats',
      component: '/dashboard/study-stats',
      meta: {
        title: 'menus.dashboard.studystats',
        icon: 'ri:bar-chart-2-line',
        keepAlive: false
      }
    },
    {
      path: 'token-stats',
      name: 'TokenStats',
      component: '/dashboard/token-stats',
      meta: {
        title: 'menus.dashboard.tokenstats',
        icon: 'ri:coin-line',
        keepAlive: false
      }
    },
    {
      path: 'monitor',
      name: 'DashboardMonitor',
      component: '/system/monitor',
      meta: {
        title: 'menus.dashboard.monitor',
        icon: 'ri:pulse-line',
        keepAlive: true
      }
    }
  ]
}
