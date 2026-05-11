# nuist-sgacl-front

基于 Electron + Vue 3 + TypeScript 的桌面应用，提供论文管理、AI 助手、PDF 阅读、Markdown 笔记等学术辅助功能。

## 技术栈

| 类别     | 技术                                                                           |
| -------- | ------------------------------------------------------------------------------ |
| 框架     | Electron 30 + Vue 3 + TypeScript                                               |
| UI       | Element Plus 2.13 + Tailwind CSS                                               |
| 状态管理 | Pinia（含持久化插件）                                                          |
| 路由     | Vue Router 4                                                                   |
| 构建     | electron-vite + Vite 5                                                         |
| 代码规范 | ESLint + Prettier + vue-tsc                                                    |
| 自动导入 | unplugin-auto-import（vue-router / pinia / vue / @vueuse/core / Element Plus） |

## 功能模块

- **AI 助手** — 全局 AI 聊天窗口 + 侧边 AI 助手面板，支持流式 SSE 响应、多会话管理、API Key 管理、深度思考
- **PDF 阅读器** — 多窗口 PDF 阅读，支持缩放/旋转/搜索/笔记/高亮/文字选中翻译，暗色模式
- **Markdown 编辑器** — Monaco Editor 内核，实时预览/代码高亮/图片上传/LaTeX/导出
- **论文管理** — 论文 CRUD、分类标签、PDF 上传与在线阅读
- **学习统计** — 学习时长记录、待办事项、日历统计、趋势图表
- **系统管理** — 用户/角色/菜单/字典管理
- **仪表盘** — 控制台/分析/电商图表看板
- **多窗口架构** — 登录窗口、主窗口、PDF 阅读器、下载窗口独立管理

## 快速开始

```bash
# 安装依赖
npm install

# 开发模式启动（Electron + Vite HMR）
npm run dev

# 构建
npm run build:win    # Windows
npm run build:mac    # macOS
npm run build:linux  # Linux
```

## 可用脚本

```bash
npm run dev            # 启动开发环境
npm run build          # 类型检查 + 构建
npm run lint           # ESLint 检查
npm run typecheck      # tsc + vue-tsc 类型检查
npm run format         # Prettier 格式化
```

## 环境变量

| 变量                 | 说明                 | 默认值                  |
| -------------------- | -------------------- | ----------------------- |
| `VITE_API_URL`       | API 请求基础路径     | `/`                     |
| `VITE_API_PROXY_URL` | 后端代理地址（开发） | `http://localhost:8080` |
| `VITE_ACCESS_MODE`   | 菜单权限模式         | `frontend` / `backend`  |

## 项目结构

```
src/
├── main/                        # Electron 主进程
│   ├── index.ts                 # 入口，注册 IPC
│   ├── window-manager.ts        # 统一窗口管理器
│   └── window-config.ts         # 窗口配置常量
├── preload/                     # 预加载脚本
│   └── index.ts
└── renderer/                    # 渲染进程
    └── src/
        ├── api/                 # API 接口模块
        ├── assets/              # 静态资源
        ├── components/          # 公共组件
        │   ├── core/
        │   │   ├── ai/          # AI 对话/助手组件
        │   │   ├── charts/      # 图表组件
        │   │   ├── editor/      # Markdown 编辑器
        │   │   ├── media/       # PDF 阅读器
        │   │   ├── layouts/     # 布局菜单组件
        │   │   └── ...
        │   └── ...
        ├── hooks/               # 组合式函数
        ├── locales/             # 国际化
        ├── router/              # 路由配置
        │   ├── core/            # 路由注册器、菜单处理器
        │   ├── guards/          # 路由守卫
        │   └── modules/         # 模块化路由
        ├── store/               # Pinia 状态管理
        ├── types/               # TypeScript 类型
        ├── utils/               # 工具函数
        │   ├── http/            # HTTP 请求封装
        │   ├── navigation/      # 导航跳转
        │   └── sys/             # 事件总线等
        └── views/               # 页面视图
```

## 多窗口类型

| 窗口        | 类型   | 说明           |
| ----------- | ------ | -------------- |
| `login`     | 单例   | 登录窗口       |
| `main`      | 单例   | 主应用窗口     |
| `pdfReader` | 多实例 | PDF 阅读器窗口 |
| `download`  | 单例   | 下载管理窗口   |

## 代码约定

- **SFC 风格**: `<script setup lang="ts">`，不使用 `export default`
- **自动导入**: vue/vue-router/pinia/@vueuse/core/Element Plus 由 unplugin 自动导入，无需手动 import
- **组件命名**: `NuistXxx.vue`，模板前缀 `nuist-`
- **Props/Emits**: 显式定义 `interface Props` / `interface Emits`
- **菜单模式**: 仅支持双列菜单（mixed menu）

## 后端配置

开发时后端地址通过 `.env.development` 中的 `VITE_API_PROXY_URL` 配置，默认 `http://localhost:8080`。
