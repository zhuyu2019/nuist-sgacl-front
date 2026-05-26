/**
 * 静态菜单处理器
 *
 * 当前项目不再由后端返回菜单树，也不再根据角色过滤菜单。
 * 登录只负责确认用户身份，应用导航统一来自前端 router/modules 中的静态配置。
 */
import type { AppRouteRecord } from '@/types/router'
import { asyncRoutes } from '../routes/asyncRoutes'
import { RoutesAlias } from '../routesAlias'
import { formatMenuTitle } from '@/utils'

export class MenuProcessor {
  /**
   * 获取前端静态菜单。
   */
  async getMenuList(): Promise<AppRouteRecord[]> {
    const menuList = this.cloneRoutes(asyncRoutes)

    this.validateMenuPaths(menuList)

    return this.normalizeMenuPaths(this.filterEmptyMenus(menuList))
  }

  /**
   * 菜单列表是否可用。
   */
  validateMenuList(menuList: AppRouteRecord[]): boolean {
    return Array.isArray(menuList) && menuList.length > 0
  }

  private cloneRoutes(routes: AppRouteRecord[]): AppRouteRecord[] {
    return routes.map((route) => ({
      ...route,
      meta: { ...route.meta },
      children: route.children ? this.cloneRoutes(route.children) : route.children
    }))
  }

  private filterEmptyMenus(menuList: AppRouteRecord[]): AppRouteRecord[] {
    return menuList
      .map((item) => {
        if (item.children && item.children.length > 0) {
          return {
            ...item,
            children: this.filterEmptyMenus(item.children)
          }
        }
        return item
      })
      .filter((item) => {
        if ('children' in item) {
          return true
        }

        if (item.meta?.isIframe === true || item.meta?.link) {
          return true
        }

        return Boolean(
          item.component && item.component !== '' && item.component !== RoutesAlias.Layout
        )
      })
  }

  private normalizeMenuPaths(menuList: AppRouteRecord[], parentPath = ''): AppRouteRecord[] {
    return menuList.map((item) => {
      const fullPath = this.buildFullPath(item.path || '', parentPath)
      const children = item.children?.length
        ? this.normalizeMenuPaths(item.children, fullPath)
        : item.children

      return {
        ...item,
        path: fullPath,
        redirect: item.redirect || this.resolveDefaultRedirect(children),
        children
      }
    })
  }

  private resolveDefaultRedirect(children?: AppRouteRecord[]): string | undefined {
    if (!children?.length) {
      return undefined
    }

    for (const child of children) {
      if (this.isNavigableRoute(child)) {
        return child.path
      }

      const nestedRedirect = this.resolveDefaultRedirect(child.children)
      if (nestedRedirect) {
        return nestedRedirect
      }
    }

    return undefined
  }

  private isNavigableRoute(route: AppRouteRecord): boolean {
    return Boolean(
      route.path &&
      route.path !== '/' &&
      !route.meta?.link &&
      route.meta?.isIframe !== true &&
      route.component &&
      route.component !== ''
    )
  }

  /**
   * 检查非一级菜单是否误用了以 / 开头的绝对路径。
   */
  private validateMenuPaths(menuList: AppRouteRecord[], level = 1): void {
    menuList.forEach((route) => {
      if (!route.children?.length) return

      const parentName = String(route.name || route.path || '未知路由')

      route.children.forEach((child) => {
        const childPath = child.path || ''

        if (this.isValidAbsolutePath(childPath)) return

        if (childPath.startsWith('/')) {
          this.logPathError(child, childPath, parentName, level)
        }
      })

      this.validateMenuPaths(route.children, level + 1)
    })
  }

  private isValidAbsolutePath(path: string): boolean {
    return (
      path.startsWith('http://') ||
      path.startsWith('https://') ||
      path.startsWith('/outside/iframe/')
    )
  }

  private logPathError(
    route: AppRouteRecord,
    path: string,
    parentName: string,
    level: number
  ): void {
    const routeName = String(route.name || path || '未知路由')
    const menuTitle = route.meta?.title || routeName
    const suggestedPath = path.split('/').pop() || path.slice(1)

    console.error(
      `[路由配置错误] 菜单 "${formatMenuTitle(menuTitle)}" (name: ${routeName}, path: ${path}) 配置错误\n` +
        `  位置: ${parentName} > ${routeName}\n` +
        `  问题: ${level + 1} 级菜单的 path 不应以 / 开头\n` +
        `  当前配置: path: '${path}'\n` +
        `  建议改为: path: '${suggestedPath}'`
    )
  }

  private buildFullPath(path: string, parentPath: string): string {
    if (!path) return ''

    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path
    }

    if (path.startsWith('/')) {
      return path
    }

    if (parentPath) {
      const cleanParent = parentPath.replace(/\/$/, '')
      const cleanChild = path.replace(/^\//, '')
      return `${cleanParent}/${cleanChild}`
    }

    return `/${path}`
  }
}
