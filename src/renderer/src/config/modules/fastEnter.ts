/**
 * 快捷入口配置。
 *
 * 主导航已收敛为前端静态业务菜单，避免保留模板示例或已移除路由的快捷入口。
 */
import type { FastEnterConfig } from '@/types/config'

const fastEnterConfig: FastEnterConfig = {
  minWidth: 1200,
  applications: [
    {
      name: 'SSH 工具',
      description: '连接远程服务器终端',
      icon: 'ri:terminal-window-line',
      iconColor: '#0ea5e9',
      enabled: true,
      order: 1,
      action: 'openSshTool'
    }
  ],
  quickLinks: [
    {
      name: '登录',
      enabled: true,
      order: 1,
      action: 'openLoginWindow'
    }
  ]
}

export default Object.freeze(fastEnterConfig)
