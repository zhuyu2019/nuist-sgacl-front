import { AppRouteRecord } from '@/types/router'
import { dashboardRoutes } from './dashboard'
import { aiRoutes } from './ai'
import { studySpaceRoutes } from './study-space'
import { userCenterRoutes } from './user-center'

/**
 * 导出应用实际使用的前端静态菜单。
 *
 * 模板示例、组件示例、日志管理、系统管理等后台模板能力不再进入主导航。
 */
export const routeModules: AppRouteRecord[] = [
  dashboardRoutes,
  studySpaceRoutes,
  aiRoutes,
  userCenterRoutes
]
