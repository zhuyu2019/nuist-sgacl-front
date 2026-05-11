# NuistMarkdownEditor 组件文档

## 概述

NuistMarkdownEditor 是一个功能完整的 Markdown 编辑器组件，基于 Monaco Editor 实现编辑区域，基于 markdown-it + highlight.js 实现预览区域。支持笔记管理、实时预览、主题切换、图片上传、表格插入、代码高亮等功能。

## 文件结构

```
nuist-markdown-editor/
├── index.vue                      # 主组件入口
├── modules/
│   ├── editor-area.vue            # Monaco 编辑器区域
│   ├── preview-area.vue           # Markdown 预览区域
│   ├── editor-toolbar.vue         # 编辑工具栏
│   ├── editor-floating-bar.vue    # 浮动操作栏
│   ├── note-sidebar.vue           # 笔记列表侧边栏
│   ├── outline-panel.vue          # 大纲目录面板
│   ├── image-upload-dialog.vue    # 图片上传/编辑弹窗
│   ├── table-dialog.vue           # 表格插入弹窗
│   └── editor-help-dialog.vue     # 快捷键帮助弹窗
├── hooks/                         # 组合式逻辑
│   ├── useNoteManagement.ts       # 笔记 CRUD、自动保存、脏检测
│   ├── useScrollSync.ts           # 编辑/预览双向滚动同步
│   ├── useSplitterResize.ts       # 分割栏拖拽调整
│   ├── useImageEditing.ts         # 图片编辑弹框管理
│   ├── useToolbarCommands.ts      # 工具栏命令分发
│   ├── useExportMarkdown.ts       # 导出 Markdown 文件
│   ├── useMonacoEditor.ts         # Monaco 编辑器生命周期
│   ├── useMonacoTheme.ts          # 编辑主题定义与切换
│   ├── useEditorUpload.ts         # 拖放/粘贴图片上传
│   ├── useEditorOperations.ts     # 文本操作工具方法
│   ├── useMarkdownRenderer.ts     # Markdown 渲染与高亮
│   ├── useHljsTheme.ts            # highlight.js 主题切换
│   ├── usePreviewImage.ts         # 图片预览/编辑交互
│   └── useCodeCopy.ts             # 代码块复制功能
├── styles/                        # 样式文件
│   ├── editor-layout.scss         # 主布局、分割栏、状态栏
│   ├── monaco-overrides.scss      # Monaco 滚动条、覆盖层
│   ├── markdown-preview.scss      # Markdown 预览样式
│   ├── note-sidebar.scss          # 笔记侧边栏样式
│   ├── outline-panel.scss         # 大纲面板样式
│   ├── image-upload-dialog.scss   # 图片上传弹窗样式
│   ├── table-dialog.scss          # 表格插入弹窗样式
│   └── help-dialog.scss           # 快捷键帮助弹窗样式
├── utils/                         # 工具函数
│   ├── markdown-url.ts            # URL 拼接与补全
│   └── markdown-image-parser.ts   # 图片样式解析
├── constants/
│   └── editor-shortcuts.ts        # 快捷键常量数据
└── doc/
    └── README.md                  # 本文件
```

## Props

| 属性       | 类型    | 默认值 | 说明                              |
| ---------- | ------- | ------ | --------------------------------- |
| modelValue | string  | ''     | 编辑内容 (v-model)                |
| syncScroll | boolean | true   | 是否启用编辑/预览滚动同步         |
| notebookId | string  | ''     | 当前笔记本 ID，非空时启用笔记管理 |

## Emits

| 事件              | 参数                 | 说明                            |
| ----------------- | -------------------- | ------------------------------- |
| update:modelValue | value: string        | 内容变化时触发 (v-model)        |
| save              | -                    | Ctrl+S 时触发（未连接笔记本时） |
| menu-command      | cmd: string          | 浮动菜单命令转发                |
| note-change       | info: NoteChangeInfo | 笔记状态变更                    |

## Hooks 说明

### useNoteManagement

笔记管理的核心 hook，包含笔记的加载、选择、保存、自动保存、脏检测等功能。

**参数：** notebookId (Ref\<string\>), content (WritableComputedRef\<string\>), emit

**返回：**

- currentNoteId, currentNoteTitle, currentLastEditedAt — 当前笔记元数据
- isSaving, isLoadingNote — 加载/保存状态
- savedContent, isDirty — 脏检测
- saveStatusText — 状态栏文案
- doSave, autoSave — 保存与自动保存
- handleSelectNote, handleNoteCreated — 笔记切换与创建

### useScrollSync

管理编辑器与预览区的双向滚动同步，以及大纲面板的高亮联动。

### useSplitterResize

编辑区域与预览区域分割栏的拖拽缩放功能。

### useImageEditing

管理图片插入/编辑弹框的状态与事件处理。

**关键功能：**

- **URL 匹配支持**：相对路径、baseUrl 前缀、URL 编码自动处理
- **内容更新**：通过 `content.value = newContent` 同时更新本地状态和触发 v-model emit
- **Fallback 扫描**：当 rawText 为空时，扫描内容查找匹配的图片标记（支持 `![alt](url)` 和 `<img>` 两种格式）

**参数：**

- content: `WritableComputedRef<string>` - 双向绑定内容
- emit - 事件发射器
- editorRef - 编辑器引用（用于插入文本）

**返回：**

- imageDialogVisible - 弹框显示状态
- editImageInfo - 编辑中的图片信息
- handleInsertImage - 插入新图片
- handleUpdateImage - 更新已有图片
- handleDeleteImage - 删除图片

### useToolbarCommands

将工具栏按钮点击映射到编辑器操作方法。

### useExportMarkdown

将当前内容导出为 .md 文件。

### useMonacoEditor

Monaco 编辑器的完整生命周期管理，包括 Worker 配置、实例创建/销毁、内容同步、快捷键处理、列表缩进逻辑（Tab/Shift+Tab/Enter 自动缩进与续号）。

### useMonacoTheme

编辑器暗色/亮色主题的定义与切换，从 CSS 变量动态读取背景色。

**主题切换机制：**

1. 读取 CSS 变量 `--default-box-color` 获取当前背景色
2. 定义 Monaco 主题配置（关键字、字符串、注释等 token 颜色）
3. 调用 `monaco.editor.defineTheme()` 注册主题
4. 调用 `monaco.editor.setTheme()` 应用主题

**注意事项：**

- 主题切换必须在 Monaco 实例创建后执行
- 背景色从 CSS 变量读取，确保与系统主题同步
- 通过 `useThemeStore().isDark` 判断当前主题模式

### useEditorUpload

拖放文件和粘贴图片的处理，调用上传 API 后插入 Markdown 图片语法。

### useEditorOperations

文本操作的底层方法：insertText、insertImage、wrapText、insertLinePrefix。

### useMarkdownRenderer

MarkdownIt 实例创建与配置，highlight.js 集成，防抖渲染。

### useHljsTheme

highlight.js 暗色/亮色主题的动态加载与切换。

### usePreviewImage

图片单击预览（ElImageViewer）、双击编辑、hover 显示删除按钮。

**URL 匹配逻辑：**
当用户双击预览区的图片编辑时，需要从渲染后的 HTML 找回原始 Markdown/HTML 源码：

1. **Markdown 格式**：`![alt](url)` 或 `![alt](url "title")`
2. **HTML 格式**：`<img src="url" alt="..." ...>`
3. **匹配策略**：
   - 优先精确匹配 `src` 属性
   - 支持 URL 编码/解码自动转换
   - 支持相对路径与 baseUrl 拼接后的匹配
   - `data:` URL 跳过编辑（base64 内联图片）

**参数：**

- content: `WritableComputedRef<string>` - 编辑器内容
- emit - 事件发射器
- renderedHtml - 渲染后的 HTML

**返回：**

- previewVisible - 预览器显示状态
- previewUrlList - 预览 URL 列表
- previewInitialIndex - 预览初始索引
- handlePreviewClick - 单击预览处理
- handleImageDblClick - 双击编辑处理

### useCodeCopy

代码块复制按钮功能。

## 样式系统

样式文件按功能域拆分到 `styles/` 目录，每个子组件对应一个 SCSS 文件。

**暗色模式：** 所有全局颜色使用 CSS 变量（`var(--nuist-gray-*)`、`var(--nuist-border-color)`、`var(--default-box-color)` 等），暗色模式下通过 `.dark` 选择器切换变量值，无需单独写暗色覆盖。

**`:global()` 注意事项：** 在通过 `@use` 导入的 SCSS 文件中，所有 `.dark` 选择器必须用 `:global()` 包装：

```scss
// ❌ 错误 - Vue scoped CSS 会编译为 .dark[data-v-xxx]，无法匹配 <html class="dark">
.dark .container { ... }

// ✅ 正确 - 编译为 .dark .container[data-v-xxx]，可正确匹配
:global(.dark) .container { ... }
```

**原因：** Vue 的 scoped CSS 会给普通选择器添加 `data-v-xxx` 属性选择器，导致 `.dark` 变成 `.dark[data-v-xxx]`，无法匹配 `<html class="dark">` 元素。`:global()` 告诉 Vue 不要给 `.dark` 添加 scoped 标记。

## 依赖

- monaco-editor
- markdown-it + @traptitech/markdown-it-katex
- highlight.js
- github-markdown-css
- katex
- element-plus (ElMessage, ElMessageBox, ElImageViewer 等)
- @vueuse/core (useDebounceFn)
- 项目 API：@/api/note-manage, @/api/upload
- 项目 Store：@/store/modules/setting

## 使用示例

```vue
<template>
  <NuistMarkdownEditor
    v-model="content"
    :notebook-id="notebookId"
    @save="handleSave"
    @note-change="handleNoteChange"
  >
    <template #floating-menu>
      <div class="custom-menu">
        <button @click="doSomething">自定义按钮</button>
      </div>
    </template>
  </NuistMarkdownEditor>
</template>

<script setup lang="ts">
import NuistMarkdownEditor from '@/components/core/editor/nuist-markdown-editor/index.vue'
</script>
```
