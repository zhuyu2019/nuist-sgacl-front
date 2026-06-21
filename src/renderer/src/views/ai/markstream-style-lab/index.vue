<template>
  <div class="markstream-style-lab nuist-full-height">
    <section class="lab-toolbar">
      <div class="toolbar-title">
        <NuistSvgIcon icon="ri:markdown-line" />
        <div>
          <h2>Markstream 样式调试</h2>
          <p>用于验证 Markdown 节点、全局覆盖和 AI 消息主题的最终效果。</p>
        </div>
      </div>

      <div class="toolbar-actions">
        <ElSegmented v-model="activePreset" :options="presetOptions" @change="handlePresetChange" />
        <ElSwitch
          v-model="compactPreview"
          inline-prompt
          active-text="紧凑"
          inactive-text="文档"
        />
      </div>
    </section>

    <section class="lab-grid">
      <div class="source-panel">
        <div class="panel-head">
          <div>
            <span class="panel-kicker">Markdown Source</span>
            <h3>输入内容</h3>
          </div>
          <ElButton size="small" :icon="RefreshLeft" @click="resetMarkdown">重置</ElButton>
        </div>

        <ElInput
          v-model="markdown"
          class="markdown-input"
          type="textarea"
          resize="none"
          spellcheck="false"
        />
      </div>

      <div class="preview-panel">
        <div class="panel-head">
          <div>
            <span class="panel-kicker">Rendered Preview</span>
            <h3>实时预览</h3>
          </div>
          <ElTag type="info" effect="plain">{{ markdown.length }} 字符</ElTag>
        </div>

        <ElScrollbar class="preview-scroll">
          <article
            class="preview-surface markstream-vue nuist-markstream-override"
            :class="{ 'is-compact': compactPreview }"
          >
            <MarkdownRender :content="markdown" />
          </article>
        </ElScrollbar>
      </div>
    </section>

    <section class="reference-grid">
      <div class="reference-panel">
        <div class="panel-head compact">
          <div>
            <span class="panel-kicker">Selectors</span>
            <h3>重点节点选择器</h3>
          </div>
        </div>
        <div class="selector-list">
          <code v-for="item in selectorItems" :key="item">{{ item }}</code>
        </div>
      </div>

      <div class="reference-panel">
        <div class="panel-head compact">
          <div>
            <span class="panel-kicker">Files</span>
            <h3>覆盖入口</h3>
          </div>
        </div>
        <div class="file-list">
          <div v-for="item in styleFiles" :key="item.label" class="file-item">
            <strong>{{ item.label }}</strong>
            <code>{{ item.path }}</code>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import '@styles/core/nuist-markstream-override.scss'
import MarkdownRender from 'markstream-vue'
import { RefreshLeft } from '@element-plus/icons-vue'

defineOptions({ name: 'AiMarkstreamStyleLab' })

type PresetKey = 'basic' | 'academic' | 'agent'

const presetOptions: Array<{ label: string; value: PresetKey }> = [
  { label: '基础节点', value: 'basic' },
  { label: '论文内容', value: 'academic' },
  { label: 'AI 回复', value: 'agent' }
]

const presets: Record<PresetKey, string> = {
  basic: `# Markstream Vue 样式调试

这是一段普通段落，包含 **加粗**、*斜体*、~~删除线~~、==高亮==、行内代码 \`const value = 42\` 和 [链接](https://github.com/sindresorhus/github-markdown-css)。

## 列表与任务

- 无序列表第一项
- 无序列表第二项，包含更长的文本，用来检查换行、缩进和行高。
  - 嵌套列表

1. 有序列表第一项
2. 有序列表第二项

- [x] 已完成任务
- [ ] 未完成任务

> 引用块用于检查左边框、背景色、段落间距和暗色模式下的对比度。

---

## 表格

| 节点 | 选择器 | 说明 |
| --- | --- | --- |
| 标题 | \`.heading-node\` | H1 到 H6 |
| 代码块 | \`.code-block-container\` | 包含头部和内容 |
| 表格 | \`.table-node-wrapper\` | 需要横向滚动兜底 |

## 代码块

\`\`\`ts
interface MarkdownNode {
  key: string
  selector: string
  enabled: boolean
}

const node: MarkdownNode = {
  key: 'code_block',
  selector: '.code-block-container',
  enabled: true
}
\`\`\`

## 数学公式

行内公式：$E = mc^2$

块级公式：

$$
\\int_0^1 x^2 dx = \\frac{1}{3}
$$
`,
  academic: `# 基于深度学习的论文解析流程

## 摘要

本文提出一种面向学术论文库的元数据解析流程，结合题名检索、Crossref 查询和本地 PDF 内容抽取，提升论文题名、作者、期刊、年份和 DOI 的补全率。

## 方法

1. 使用论文题名进行初始检索。
2. 对候选结果进行相似度排序。
3. 当外部接口结果不完整时，回退到 PDF 首页文本解析。

### 关键指标

| 指标 | 当前策略 | 风险 |
| --- | --- | --- |
| DOI | Crossref 返回 | 题名过短时可能误匹配 |
| 作者 | 外部元数据 | 部分会议论文缺失 |
| 摘要 | PDF / 外部源 | 版权页和正文页可能混杂 |

> 后续样式覆盖时，需要重点观察长表格、英文长词、中文段落和引用块的视觉密度。

参考链接：[Crossref REST API](https://api.crossref.org)
`,
  agent: `我会先检查现有样式入口，然后把覆盖范围限定在 \`.markstream-vue\` 内。

**建议改动：**

- 全局基础样式放到 \`markdown-overrides.scss\`。
- AI 消息内的紧凑样式放到 \`ai-message-markdown-theme.scss\`。
- OpenCode UI 保持独立主题。

\`\`\`scss
.markstream-vue {
  .paragraph-node {
    line-height: 1.75;
  }

  .inline-code {
    border: 1px solid var(--el-border-color-lighter);
  }
}
\`\`\`

| 文件 | 用途 |
| --- | --- |
| \`markdown-overrides.scss\` | 全局 Markdown |
| \`ai-message-markdown-theme.scss\` | AI 消息 |
| \`nuist-md-render-theme.scss\` | OpenCode UI |

> 这条回复用于模拟真实 AI 消息流中的 Markdown 视觉效果。
`
}

const activePreset = ref<PresetKey>('basic')
const compactPreview = ref(false)
const markdown = ref(presets.basic)

const selectorItems = [
  '.paragraph-node',
  '.heading-node',
  '.heading-1 ~ .heading-6',
  '.inline-code',
  '.code-block-container',
  '.blockquote',
  '.list-node',
  '.list-item',
  '.checkbox-node',
  '.table-node-wrapper',
  '.table-node',
  '.link-node',
  '.math-inline',
  '.math-block',
  '.image-node-container',
  '.hr-node'
]

const styleFiles = [
  {
    label: '当前调试覆盖',
    path: 'src/renderer/src/assets/styles/core/nuist-markstream-override.scss'
  },
  {
    label: '全局覆盖',
    path: 'src/renderer/src/assets/styles/core/markdown-overrides.scss'
  },
  {
    label: 'AI 消息主题',
    path: 'src/renderer/src/components/core/ai/nuist-ai-workspace/modules/message/styles/ai-message-markdown-theme.scss'
  },
  {
    label: 'OpenCode UI',
    path: 'src/renderer/src/components/core/others/nuist-opencode-ui/components/styles/nuist-md-render-theme.scss'
  },
  {
    label: '参考文档',
    path: 'docs/markstream-vue-node-style-overrides.md'
  }
]

const handlePresetChange = (value: PresetKey | string | number) => {
  if (typeof value !== 'string' || !(value in presets)) return
  markdown.value = presets[value as PresetKey]
}

const resetMarkdown = () => {
  markdown.value = presets[activePreset.value]
}
</script>

<style scoped lang="scss">
.markstream-style-lab {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
  color: var(--el-text-color-primary);
}

.lab-toolbar,
.source-panel,
.preview-panel,
.reference-panel {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
  box-shadow: 0 8px 24px rgba(15, 23, 42, 0.04);
}

.lab-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 16px 18px;
}

.toolbar-title {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;

  > .nuist-svg-icon {
    flex: 0 0 auto;
    width: 34px;
    height: 34px;
    padding: 7px;
    border-radius: 8px;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
  }

  h2 {
    margin: 0;
    font-size: 18px;
    line-height: 1.35;
    font-weight: 700;
  }

  p {
    margin: 3px 0 0;
    color: var(--el-text-color-secondary);
    font-size: 13px;
    line-height: 1.45;
  }
}

.toolbar-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 0 auto;
}

.lab-grid {
  display: grid;
  grid-template-columns: minmax(360px, 0.9fr) minmax(460px, 1.1fr);
  gap: 14px;
  min-height: 0;
  flex: 1;
}

.source-panel,
.preview-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-bottom: 1px solid var(--el-border-color-lighter);

  &.compact {
    padding-bottom: 10px;
  }

  h3 {
    margin: 2px 0 0;
    font-size: 15px;
    line-height: 1.35;
    font-weight: 700;
  }
}

.panel-kicker {
  color: var(--el-text-color-placeholder);
  font-size: 11px;
  line-height: 1;
  text-transform: uppercase;
}

.markdown-input {
  flex: 1;
  min-height: 0;

  :deep(.el-textarea__inner) {
    height: 100%;
    min-height: 100%;
    border: 0;
    border-radius: 0 0 8px 8px;
    box-shadow: none;
    resize: none;
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 13px;
    line-height: 1.7;
    color: var(--el-text-color-primary);
    background: var(--el-fill-color-extra-light);
  }
}

.preview-scroll {
  flex: 1;
  min-height: 0;
}

.preview-surface {
  min-height: 100%;
  padding: 24px 28px;

  &.is-compact {
    padding: 16px 20px;
  }
}

.reference-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 14px;
}

.selector-list,
.file-list {
  padding: 0 16px 16px;
}

.selector-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  code {
    display: inline-flex;
    align-items: center;
    min-height: 26px;
    padding: 4px 8px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
    color: var(--el-color-primary);
    background: var(--el-fill-color-extra-light);
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 12px;
  }
}

.file-list {
  display: grid;
  gap: 8px;
}

.file-item {
  display: grid;
  grid-template-columns: 92px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  min-height: 30px;

  strong {
    color: var(--el-text-color-regular);
    font-size: 13px;
  }

  code {
    overflow: hidden;
    padding: 5px 8px;
    border-radius: 6px;
    color: var(--el-text-color-secondary);
    background: var(--el-fill-color-light);
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 12px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.dark {
  .lab-toolbar,
  .source-panel,
  .preview-panel,
  .reference-panel {
    box-shadow: none;
  }
}

@media (max-width: 1180px) {
  .lab-toolbar,
  .toolbar-actions {
    align-items: stretch;
    flex-direction: column;
  }

  .lab-grid,
  .reference-grid {
    grid-template-columns: 1fr;
  }
}
</style>
