import { AppRouteRecord } from '@/types/router'
import { routeModules } from '../modules'

/**
 * 动态路由。
 *
 * 当前项目使用前端静态菜单，不再从后端拉取角色菜单。
 */
export const asyncRoutes: AppRouteRecord[] = routeModules
