# NuistMarkdownEditor 组件说明

## 当前结构

`NuistMarkdownEditor` 是笔记库使用的 Markdown 编辑器外壳，负责笔记列表、工具栏、保存状态、图片/表格弹框和大纲面板。正文编辑由 `NuistTiptapMarkdownEditor` 提供，源码模式由右侧 Monaco 面板提供。

```text
nuist-markdown-editor/
├── index.vue
├── modules/
│   ├── editor-toolbar.vue
│   ├── note-sidebar.vue
│   ├── outline-panel.vue
│   ├── image-upload-dialog.vue
│   ├── table-dialog.vue
│   └── editor-help-dialog.vue
├── hooks/
│   ├── useNoteManagement.ts
│   ├── useImageEditing.ts
│   ├── useToolbarCommands.ts
│   └── useExportMarkdown.ts
├── styles/
│   ├── editor-layout.scss
│   ├── note-sidebar.scss
│   ├── outline-panel.scss
│   ├── image-upload-dialog.scss
│   ├── table-dialog.scss
│   └── help-dialog.scss
├── utils/
│   └── markdown-url.ts
└── constants/
    └── editor-shortcuts.ts
```

## 保存策略

编辑内容不会自动保存。保存只在以下场景触发：

- 用户主动保存，例如 `Ctrl + S`
- 切换笔记前，如果当前笔记有未保存内容
- 关闭笔记窗口前，如果当前笔记有未保存内容

保存状态通过 `useNoteManagement` 管理，状态文案包括 `未保存`、`保存中...`、`已保存`、`保存失败`。

## 工具栏

工具栏只保留外层 `modules/editor-toolbar.vue` 一套。`NuistTiptapMarkdownEditor` 内部不再维护独立 toolbar，避免出现两套按钮顺序和行为不一致。

工具栏命令通过 `useToolbarCommands.ts` 转发到 Tiptap 编辑器实例。源码面板聚焦时，命令会落到源码编辑器；正文聚焦时，命令会落到正文编辑器。

## 已移除的旧实现

旧的 Monaco 正文编辑区、Markstream 预览区、分割栏拖拽和预览图片交互链路已经移除。当前不要再新增对以下旧概念的依赖：

- `editor-area.vue`
- `preview-area-markstream.vue`
- `useMonacoEditor`
- `useScrollSync`
- `useSplitterResize`
- `usePreviewImage`
- `monaco-overrides.scss`
