/**
 * 组件加载器
 *
 * 负责动态加载 Vue 组件
 *
 * @module router/core/ComponentLoader
 * @author Art Design Pro Team
 */

import { h } from 'vue'

type RouteComponentLoader = () => Promise<unknown>

export class ComponentLoader {
  private modules: Record<string, RouteComponentLoader>
  private componentAliases: Record<string, string> = {
    '/workbench/index': '/study-space/projectRep'
  }

  constructor() {
    this.modules = import.meta.glob('../../views/**/*.vue')
  }

  /**
   * 加载组件
   */
  load(componentPath: string): RouteComponentLoader {
    if (!componentPath) {
      return this.createEmptyComponent()
    }

    const resolvedPath = this.componentAliases[componentPath] || componentPath
    const fullPath = `../../views${resolvedPath}.vue`
    const fullPathWithIndex = `../../views${resolvedPath}/index.vue`

    const module = this.modules[fullPath] || this.modules[fullPathWithIndex]

    if (!module) {
      console.error(
        `[ComponentLoader] 未找到组件: ${componentPath}，尝试过的路径: ${fullPath} 和 ${fullPathWithIndex}`
      )
      return this.createErrorComponent(componentPath)
    }

    return module
  }

  /**
   * 加载布局组件
   */
  loadLayout(): RouteComponentLoader {
    return () => import('@/views/index/index.vue')
  }

  /**
   * 加载 iframe 组件
   */
  loadIframe(): RouteComponentLoader {
    return () => import('@/views/outside/Iframe.vue')
  }

  /**
   * 创建空组件
   */
  private createEmptyComponent(): RouteComponentLoader {
    return () =>
      Promise.resolve({
        render(): ReturnType<typeof h> {
          return h('div', {})
        }
      })
  }

  /**
   * 延迟预加载所有视图组件
   * 在浏览器空闲时执行，避免抢占首屏渲染资源
   */
  preloadAll(): void {
    const doPreload = (): void => {
      const loaders = Object.values(this.modules)
      Promise.all(loaders.map((loader) => loader())).catch(() => {})
    }

    if (typeof requestIdleCallback !== 'undefined') {
      requestIdleCallback(doPreload, { timeout: 5000 })
    } else {
      setTimeout(doPreload, 2000)
    }
  }

  /**
   * 创建错误提示组件
   */
  private createErrorComponent(componentPath: string): RouteComponentLoader {
    return () =>
      Promise.resolve({
        render(): ReturnType<typeof h> {
          return h('div', { class: 'route-error' }, `组件未找到: ${componentPath}`)
        }
      })
  }
}
