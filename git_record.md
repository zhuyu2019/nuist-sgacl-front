# Git 提交记录

| 日期       | 提交信息                                                   | 说明                                                |
| ---------- | ---------------------------------------------------------- | --------------------------------------------------- |
| 2026-04-26 | feat: 迁移 PDF 阅读器组件并优化设置圆角同步               | PDF 查看器重构与多项功能完善                        |
| 2025-04-25 | feat: 移除官方文档、精简版本和更新日志菜单                 | 从帮助中心菜单中移除                                |
| 2025-04-25 | chore: 清理已移除菜单的本地化翻译和链接常量                | 删除相关翻译和常量                                  |
| 2025-04-25 | feat: 移除模板中心定价和组件中心组件总览菜单               | 删除 pricing 和 ElementUI 路由                      |
| 2025-04-25 | fix: 添加更多 Element Plus 组件到预优化列表                | timeline, badge, calendar 等                        |
| 2025-04-25 | fix: 完善 Element Plus 组件预优化配置                      | 解决 Vite 依赖预优化导致的页面刷新                  |
| 2025-04-25 | fix: 添加路由错误处理和优化开发配置                        | router.onError 和 optimizeDeps                      |
| 2025-04-25 | fix: 为路由跳转添加错误处理                                | try-catch 处理导航错误                              |
| 2025-04-25 | fix: 撤销路由等待机制，恢复原有逻辑                        | 移除导致死锁的代码                                  |
| 2025-04-25 | fix: 修复路由跳转随机触发刷新的问题                        | 添加路由初始化等待机制                              |
| 2025-04-25 | refactor: 将 ElScrollbar 移到 NuistPageContent 组件内部    | 更合理的组件封装                                    |
| 2025-04-25 | fix: 修复 ElScrollbar 横向滚动条和 margin 问题             | 隐藏横向滚动条，恢复布局样式                        |
| 2025-04-25 | feat: 主内容区域使用 Element Plus 滚动条                   | 替换原生滚动条                                      |
| 2025-04-25 | fix: 修复路由跳转触发页面刷新的问题                        | 主窗口添加 hash，根路径重定向到首页                 |
| 2025-04-25 | fix: 安装缺失的 vue-img-cutter 依赖                        | 图片裁剪组件依赖                                    |
| 2025-04-25 | fix: 修复 Header 空白区域无法拖动窗口的问题                | no-drag 样式移到非 scoped style 块                  |
| 2025-04-25 | fix: 修复下拉菜单被内容遮挡的 z-index 问题                 | #app-header z-index:50, notification z-index:100    |
| 2025-04-25 | fix: 修复 ElMenuItem 缺少 required prop index              | NuistSidebarSubmenu 外部链接 index 修复             |
| 2025-04-25 | feat: 添加 NuistHorizontalMenu 组件                        | 从源项目复制并重命名组件                            |
| 2025-04-25 | docs: 更新 git_record.md                                   | 自动更新                                            |
| 2025-04-25 | fix: 关闭按钮 hover 样式优化                               | 背景红色、icon 白色                                 |
| 2025-04-25 | fix: 修复 Header 区域空白处拖动                            | 调整 CSS 选择器确保拖动生效                         |
| 2025-04-25 | fix: 调整 Header 按钮间距和滚动条边距                      | 用户头像无右边距，关闭按钮右侧 20px，滚动条右侧 5px |
| 2025-04-25 | docs: 更新 git_record.md                                   | 自动更新                                            |
| 2025-04-25 | fix: 调整主窗口默认大小为 1600x800                         | 长高比 2:1                                          |
| 2025-04-25 | docs: 更新 git_record.md                                   | 自动更新                                            |
| 2025-04-25 | feat: 主窗口无边框，添加窗口控制按钮                       | 最小化/最大化/关闭按钮在用户头像右侧                |
| 2025-04-25 | fix: 登录成功后调用 loginSuccess 切换窗口                  | 登录窗口和主窗口分离                                |
| 2025-04-25 | docs: 更新 git_record.md                                   | 自动更新                                            |
| 2025-04-25 | fix: 修复登录页顶部按钮无法点击的问题                      | drag-region z-index 降低 + pointer-events: none     |
| 2025-04-25 | feat: 配置 API 代理                                        | 添加环境变量和 vite proxy 配置                      |
| 2025-04-25 | docs: 更新 git_record.md 添加最新提交记录                  | 自动更新文档                                        |
| 2025-04-25 | docs: 添加项目文档                                         | AGENTS.md, git_record.md, MIGRATION_PLAN.md         |
| 2025-04-25 | fix: 调整拖动区域为顶部10%高度                             | 拖动区域高度10%（最小64px，最大100px）              |
| 2025-04-25 | fix: 优化登录页拖动区域                                    | 整个容器可拖动，交互元素no-drag                     |
| 2025-04-25 | feat: 登录页添加顶部拖动区域                               | 32px高度拖动区域                                    |
| 2025-04-25 | feat: 更新登录页左侧文字内容                               | 南京信息工程大学 / NUIST                            |
| 2025-04-25 | feat: 更换系统名称和 logo                                  | Art Design Pro -> Nuist SGACL                       |
| 2025-04-25 | fix: 优化登录页布局                                        | 移除右侧logo，提高左侧文字层级                      |
| 2025-04-25 | fix: 修复登录页左右布局问题                                | 左侧固定480px，移除小屏幕隐藏样式                   |
| 2025-04-25 | feat: 登录窗口无边框设计                                   | frame:false，添加最小化/关闭按钮                    |
| 2025-04-25 | fix: 修复登录页组件缺失导入                                | NuistThemeSvg, NuistLogo, NuistSvgIcon              |
| 2025-04-25 | chore: 禁用Electron开发模式安全警告                        | ELECTRON_DISABLE_SECURITY_WARNINGS                  |
| 2025-04-25 | fix: 修复auto-import生成文件的路径                         | 使用resolve(\_\_dirname,...)                        |
| 2025-04-25 | chore: 清理重复目录                                        | 删除意外创建的renderer目录                          |
| 2025-04-25 | fix: 修复登录/注册/忘记密码页面组件引用                    | LoginLeftView -> NuistLoginLeftView                 |
| 2025-04-25 | chore: 更新控制台欢迎信息为 nuist-sgacl                    | 移除原项目宣传信息                                  |
| 2025-04-25 | fix: 添加 **APP_VERSION** 全局变量定义                     | 解决 **APP_VERSION** is not defined                 |
| 2025-04-25 | fix: 修复缺失依赖和资源文件                                | wangeditor, tailwindcss, 图片资源                   |
| 2025-04-25 | feat: 完成 art-design-pro-main 到 nuist-sgacl-front 的迁移 | 初次完整迁移                                        |

## 提交详情

### 2025-04-25 - 登录窗口优化

**提交信息**: feat: 登录窗口无边框设计，添加最小化和关闭按钮

**包含内容**:

- 登录窗口设置 `frame: false` 无边框
- 添加 IPC 通道处理最小化和关闭窗口
- preload 暴露 `minimizeWindow` 和 `closeWindow` API
- NuistAuthTopBar 添加最小化和关闭按钮

### 2025-04-25 - 系统品牌更新

**提交信息**: feat: 更换系统名称和 logo

**包含内容**:

- Logo: logo.webp -> logo.png（用户自定义）
- 系统名称: Art Design Pro -> Nuist SGACL
- 更新所有用户可见的系统名称引用

### 2025-04-25 - 组件引用修复

**提交信息**: fix: 修复登录/注册/忘记密码页面组件引用

**包含内容**:

- login/index.vue: 导入 NuistLoginLeftView 和 NuistAuthTopBar
- register/index.vue: 导入 NuistLoginLeftView 和 NuistAuthTopBar
- forget-password/index.vue: 导入 NuistLoginLeftView 和 NuistAuthTopBar

### 2025-04-25 - 修复缺失依赖

**提交信息**: fix: 修复缺失依赖和资源文件

**包含内容**:

- 安装 @wangeditor/editor 和 @wangeditor/editor-for-vue@next
- 安装 @tailwindcss/vite 插件并配置
- 复制 settings 图片资源到 assets/images
- 更新 electron.vite.config.ts 添加 tailwindcss 插件

### 2025-04-25 - 初次迁移

**提交信息**: feat: 完成 art-design-pro-main 到 nuist-sgacl-front 的迁移

**包含内容**:

- Electron 多窗口架构（登录窗口 + 主窗口）
- Vue Router 配置（hash 模式）
- Pinia Stores（user/menu/setting/worktab/table）
- Element Plus + vue-i18n + Axios 集成
- 所有组件从 art- 前缀重命名为 nuist- 前缀
- 布局系统（仅双列菜单 mixed menu）
- 所有视图页面迁移
- 样式系统迁移（CSS 变量重命名为 nuist- 前缀）
- 类型检查通过
