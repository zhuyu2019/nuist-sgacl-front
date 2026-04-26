# nuist-sgacl-front 迁移计划

## 概述

将 `art-design-pro-main`（Vue 3 + TS + Element Plus 网页项目）迁移到 `nuist-sgacl-front`（Electron + Vue 3 + TS 桌面应用）。

### 核心变化

| 项目     | 源项目 (art-design-pro-main) | 目标项目 (nuist-sgacl-front) |
| -------- | ---------------------------- | ---------------------------- |
| 架构     | 纯 Web SPA                   | Electron 桌面应用            |
| 窗口     | 单页面                       | 多窗口（登录窗口 + 主窗口）  |
| 组件前缀 | `art-xxx`                    | `nuist-xxx`                  |
| 菜单类型 | 单列/双列/水平/混合          | 仅支持双列（mixed menu）     |
| 构建工具 | Vite                         | electron-vite                |
| 包管理   | pnpm                         | npm                          |

---

## 总体分阶段计划

### Phase 1: 项目初始化

- [x] 1.1 Git 远程仓库配置并推送
- [x] 1.2 安装核心依赖（vue-router, pinia, element-plus, vue-i18n, axios, echarts, sass 等）
- [x] 1.3 配置 electron.vite.config.ts（添加别名、插件）
- [x] 1.4 配置 tsconfig（路径别名、类型支持）
- [x] 1.5 更换 logo.png

### Phase 2: Electron 多窗口架构

- [x] 2.1 重构 main/index.ts - 登录窗口与主窗口分离
- [x] 2.2 创建 login window（小窗口，无菜单栏）
- [x] 2.3 创建 main window（主应用窗口）
- [x] 2.4 IPC 通信通道（窗口切换、数据传递）
- [x] 2.5 更新 preload 脚本暴露窗口相关 API
- [x] 2.6 更新 preload 类型声明

### Phase 3: 渲染层基础设施

- [x] 3.1 安装并配置 Vue Router（hash 模式）
- [x] 3.2 安装并配置 Pinia + persist 插件
- [x] 3.3 安装并配置 Element Plus（引入全部组件和图标）
- [x] 3.4 安装并配置 vue-i18n（中英文）
- [x] 3.5 安装并配置 Axios + 请求/响应拦截器
- [x] 3.6 安装并配置 TailwindCSS / Sass
- [x] 3.7 添加 unplugin-auto-import + unplugin-vue-components
- [x] 3.8 迁移全局类型声明和环境变量

### Phase 4: 配置系统

- [x] 4.1 迁移 config/index.ts（系统全局配置）
- [x] 4.2 迁移 config/setting.ts（默认设置）
- [x] 4.3 迁移 config/modules/（功能模块配置）
- [x] 4.4 迁移 enums/（枚举定义）

### Phase 5: 路由系统

- [x] 5.1 迁移路由类型定义（types/router）
- [x] 5.2 迁移静态路由（staticRoutes.ts）
- [x] 5.3 迁移异步路由配置（asyncRoutes.ts + routeModules）
- [x] 5.4 迁移路由核心工具（ComponentLoader, RouterProcessor 等）
- [x] 5.5 迁移路由守卫（beforeEach, afterEach）
- [x] 5.6 更换登录路由为独立窗口登录模式

### Phase 6: Store（Pinia）

- [x] 6.1 迁移 userStore（用户、Token、登录状态）
- [x] 6.2 迁移 menuStore（菜单列表、动态路由）
- [x] 6.3 迁移 settingStore（主题、布局设置）
- [x] 6.4 迁移 worktabStore（多标签管理）
- [x] 6.5 迁移 tableStore（表格设置）
- [x] 6.6 调整 persisted state 配置

### Phase 7: 工具函数 / Hooks / 指令

- [x] 7.1 迁移 utils/ 工具库（http, storage, router, form, table 等）
- [x] 7.2 迁移 hooks/（useAuth, useTheme, useTable 等）
- [x] 7.3 迁移 directives/（v-auth, v-roles, v-highlight, v-ripple）
- [x] 7.4 迁移 plugins/（ECharts 配置等）

### Phase 8: 登录/认证模块

- [x] 8.1 迁移 AuthTopBar 组件 → NuistAuthTopBar
- [x] 8.2 迁移 LoginLeftView 组件 → NuistLoginLeftView
- [x] 8.3 创建登录页面视图
- [x] 8.4 认证 API（login, logout, getUserInfo）
- [ ] 8.5 连接登录窗口 IPC 逻辑（登录成功后发送 login-success，关闭登录窗口打开主窗口）

### Phase 9: 布局系统（仅双列菜单）

- [x] 9.1 基础组件：nuist-logo, nuist-svg-icon, nuist-back-to-top
- [x] 9.2 nuist-sidebar-menu（侧边栏菜单，用于双列左侧）
- [x] 9.3 nuist-mixed-menu（双列菜单主体）
- [x] 9.4 nuist-header-bar（顶栏，含用户菜单、面包屑等）
- [x] 9.5 nuist-breadcrumb（面包屑导航）
- [x] 9.6 nuist-page-content（主内容区 + keep-alive）
- [x] 9.7 nuist-work-tab（多标签导航）
- [x] 9.8 nuist-global-component（全局异步组件容器）
- [x] 9.9 nuist-settings-panel（设置面板）
- [x] 9.10 nuist-global-search（全局搜索）
- [x] 9.11 nuist-notification（通知）
- [x] 9.12 nuist-screen-lock（锁屏）
- [x] 9.13 nuist-chat-window（聊天窗口）
- [x] 9.14 nuist-fireworks-effect（烟花效果）
- [x] 9.15 nuist-watermark（水印）
- [x] 9.16 nuist-fast-enter（快捷入口）
- [x] 9.17 AppLayout（主布局容器）

### Phase 10: 业务组件

- [x] 10.1 Banners: nuist-basic-banner, nuist-card-banner
- [x] 10.2 Cards: nuist-bar-chart-card, nuist-data-list-card, nuist-donut-chart-card, nuist-image-card, nuist-line-chart-card, nuist-progress-card, nuist-stats-card, nuist-timeline-list-card
- [x] 10.3 Charts: nuist-bar-chart, nuist-dual-bar-compare-chart, nuist-h-bar-chart, nuist-k-line-chart, nuist-line-chart, nuist-map-chart, nuist-radar-chart, nuist-ring-chart, nuist-scatter-chart
- [x] 10.4 Forms: nuist-button-more, nuist-button-table, nuist-drag-verify, nuist-excel-export, nuist-excel-import, nuist-form, nuist-search-bar, nuist-wang-editor
- [x] 10.5 Media: nuist-cutter-img, nuist-video-player
- [x] 10.6 Others: nuist-menu-right, nuist-watermark
- [x] 10.7 Tables: nuist-table, nuist-table-header
- [x] 10.8 Text Effects: nuist-count-to, nuist-festival-text-scroll, nuist-text-scroll
- [x] 10.9 Widget: nuist-icon-button

### Phase 11: 视图页面

- [x] 11.1 Dashboard 页面（console, analysis, ecommerce）
- [x] 11.2 System 管理页面（user, role, menu, nested）
- [x] 11.3 Template 页面（cards, banners, charts, map, chat, calendar, pricing）
- [x] 11.4 Widgets 页面（icon, count-to, drag, excel, fireworks 等）
- [x] 11.5 Examples 页面（forms, tables, tabs, permission, socket-chat）
- [x] 11.6 Article 页面（list, detail, comment, publish）
- [x] 11.7 Auth 页面（login, register, forget-password）
- [x] 11.8 Exception 页面（403, 404, 500）
- [x] 11.9 Result 页面（success, fail）
- [x] 11.10 Safeguard 页面（server）

### Phase 12: 样式系统

- [x] 12.1 迁移核心样式（reset, mixin, dark/light theme, app.scss）
- [x] 12.2 迁移 Element Plus 主题覆盖（el-light, el-dark）
- [x] 12.3 迁移动画和过渡样式
- [x] 12.4 迁移国际化多语言文件

### Phase 13: API 层

- [x] 13.1 迁移 auth API
- [x] 13.2 迁移 system-manage API

### Phase 14: Mock 数据

- [x] 14.1 迁移 mock 数据文件

### Phase 15: 构建测试与修复

- [x] 15.1 运行 typecheck 检查（vue-tsc）
- [x] 15.2 修复所有类型报错
- [x] 15.3 安装缺失依赖（wangeditor, tailwindcss）
- [x] 15.4 复制图片资源文件
- [x] 15.5 运行 dev 验证多窗口

### Phase 16: 登录窗口优化

- [x] 16.1 登录窗口无边框设计（frame: false）
- [x] 16.2 添加最小化和关闭按钮
- [x] 16.3 IPC 通道实现窗口控制
- [x] 16.4 修复登录页左右布局问题
- [x] 16.5 移除右侧顶部logo和标题（左侧已有）
- [x] 16.6 更换系统名称和logo（Art Design Pro -> Nuist SGACL）
- [x] 16.7 更新登录页左侧文字（南京信息工程大学）
- [x] 16.8 添加顶部拖动区域（10%高度）
- [x] 16.9 登录成功后切换窗口（调用 loginSuccess IPC）

### Phase 17: API 代理配置

- [x] 17.1 添加环境变量文件（.env.development, .env.production）
- [x] 17.2 配置 vite proxy 代理 API 请求到 Mock 服务器

### Phase 18: 主窗口无边框设计

- [x] 18.1 主窗口设置 frame: false
- [x] 18.2 添加窗口最大化 IPC 通道
- [x] 18.3 Header 添加最小化/最大化/关闭按钮
- [x] 18.4 Header 区域设置为可拖动
- [x] 18.5 调整主窗口默认大小为 1600x800（长高比 2:1）
- [x] 18.6 Header 添加分隔线，优化滚动条布局

### Phase 19: 菜单精简与内容调整

- [x] 19.1 移除模板中心定价页面（pricing）
- [x] 19.2 移除组件中心 ElementUI 组件总览（iframe外链）
- [x] 19.3 移除帮助中心官方文档链接
- [x] 19.4 移除帮助中心精简版本链接
- [x] 19.5 移除更新日志页面及快速入口
- [x] 19.6 清理相关本地化翻译和链接常量

### Phase 20: UI 优化与问题修复

- [x] 20.1 系统名称加粗显示（Header、侧边栏、登录页）
- [x] 20.2 移除 Header 左侧全屏按钮，统一使用右侧窗口最大化按钮
- [x] 20.3 窗口最大化按钮图标替换为全屏图标
- [x] 20.4 移除窗口分隔线右侧 margin
- [x] 20.5 修复 ElScrollbar 中图表不显示问题（显式解构 chartRef）
- [x] 20.6 添加 echarts 主包到 optimizeDeps 预优化列表
- [x] 20.7 重构柱状图组件实现方式（bar-chart, h-bar-chart, dual-bar-compare-chart）

### Phase 21: PDF 阅读器 & 个人中心 & 数据字典

- [x] 21.1 迁移 PDF 阅读器组件（nuist-pdf-viewer → nuist-pdf-viewer-new）
- [x] 21.2 新增个人中心路由（user-center）
- [x] 21.3 新增数据字典管理模块（dict 及相关组件）
- [x] 21.4 新增论文管理模块（study-space/paper-manage）
- [x] 21.5 新增用户头像上传功能
- [x] 21.6 修复 PDF 阅读器窗口设置圆角不生效问题
- [x] 21.7 修复 PDF 阅读器因生命周期时序导致加载失败的问题

---

## 完成进度

| Phase    | 状态      | 完成日期   |
| -------- | --------- | ---------- |
| Phase 1  | ✅ 已完成 | 2025-04-25 |
| Phase 2  | ✅ 已完成 | 2025-04-25 |
| Phase 3  | ✅ 已完成 | 2025-04-25 |
| Phase 4  | ✅ 已完成 | 2025-04-25 |
| Phase 5  | ✅ 已完成 | 2025-04-25 |
| Phase 6  | ✅ 已完成 | 2025-04-25 |
| Phase 7  | ✅ 已完成 | 2025-04-25 |
| Phase 8  | ✅ 已完成 | 2025-04-25 |
| Phase 9  | ✅ 已完成 | 2025-04-25 |
| Phase 10 | ✅ 已完成 | 2025-04-25 |
| Phase 11 | ✅ 已完成 | 2025-04-25 |
| Phase 12 | ✅ 已完成 | 2025-04-25 |
| Phase 13 | ✅ 已完成 | 2025-04-25 |
| Phase 14 | ✅ 已完成 | 2025-04-25 |
| Phase 15 | ✅ 已完成 | 2025-04-25 |
| Phase 16 | ✅ 已完成 | 2025-04-25 |
| Phase 17 | ✅ 已完成 | 2025-04-25 |
| Phase 18 | ✅ 已完成 | 2025-04-25 |
| Phase 19 | ✅ 已完成 | 2025-04-25 |
| Phase 20 | ✅ 已完成 | 2025-04-25 |
| Phase 21 | ✅ 已完成 | 2026-04-26 |

> ✅ = 已完成 | ⏳ = 进行中 | ⬜ = 未开始
