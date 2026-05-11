# 开发规范

## 窗口标题栏按钮规则

窗口控制按钮位于子窗口（PDF阅读器/下载管理/AI助手/笔记编辑器）的标题栏右侧。

### 按钮顺序

```
[图钉(置顶)] → [最小化] → [最大化] → [关闭(带特殊样式)]
```

### hover 行为

| 按钮   | hover 背景                 | hover 图标颜色       |
| ------ | -------------------------- | -------------------- |
| 图钉   | 灰色                       | 不变（置顶时为蓝色） |
| 最小化 | 灰色                       | 不变                 |
| 最大化 | 灰色                       | 不变                 |
| 关闭   | 红色 (`--el-color-danger`) | 白色 (`#fff`)        |

**核心规则：仅关闭按钮在 hover 时改变图标颜色，其余按钮图标色保持不变。**

### CSS 实现要点

```scss
// 所有控制按钮基础样式
.window-control-btn {
  margin-left: 2px;
  // 不要在这里加 hover 图标变色
}

// 仅关闭按钮 hover 变色
.close-btn {
  &:hover {
    background: var(--el-color-danger);
    color: #fff;
    :deep(.nuist-svg-icon) {
      color: #fff;
    }
  }
}

// 置顶激活状态
.is-pinned {
  color: var(--el-color-primary) !important;
}
```

### 涉及的窗口文件

- `src/renderer/src/views/pdf-reader/index.vue`
- `src/renderer/src/views/download/index.vue`
- `src/renderer/src/views/ai-assistant/index.vue`
- `src/renderer/src/views/note-editor/index.vue`
