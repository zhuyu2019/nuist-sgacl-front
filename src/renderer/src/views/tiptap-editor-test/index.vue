<template>
  <div class="tiptap-test-page">
    <header class="test-header">
      <div class="header-title">
        <span class="title">TipTap Markdown 编辑器测试</span>
        <span class="subtitle">不会影响原笔记编辑器</span>
      </div>
      <div class="header-actions">
        <ElButton size="small" @click="insertAiDraft">模拟 AI 续写</ElButton>
        <ElButton size="small" @click="rewriteSelection">模拟 AI 改写选区</ElButton>
        <ElButton size="small" type="primary" @click="showMarkdown">查看 Markdown</ElButton>
      </div>
    </header>

    <main class="test-body">
      <NuistTiptapMarkdownEditor
        ref="editorRef"
        v-model="content"
        class="test-editor"
        default-show-source
        @save="handleSave"
      />
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import NuistTiptapMarkdownEditor from '@/components/core/editor/nuist-tiptap-markdown-editor/index.vue'

defineOptions({ name: 'TiptapEditorTest' })

const initialContent = `# TipTap Markdown 编辑器测试

这是一份独立测试文档，用来验证所见即所得 Markdown 编辑、源文同步和 AI 写入接口。

## 可以先试这些操作

- 选中一段文字，点击“模拟 AI 改写选区”
- 把光标放到任意位置，点击“模拟 AI 续写”
- 编辑标题、列表、引用、代码块和表格
- 打开右侧 Markdown 源文，确认内容可以同步导出

> 这条引用可以用来测试块级内容的编辑体验。

\`\`\`ts
const note = 'TipTap 可以作为 AI 笔记编辑器内核'
\`\`\`

| 能力 | 状态 |
| --- | --- |
| Markdown 导入导出 | 已接入 |
| 自定义工具栏 | 已接入 |
| AI 插入/改写 | 预留接口 |
`

const content = ref(initialContent)
const editorRef = ref<InstanceType<typeof NuistTiptapMarkdownEditor>>()

const insertAiDraft = (): void => {
  editorRef.value?.insertMarkdown(
    '\n\n### AI 续写示例\n\n这里是模拟 AI 根据当前笔记上下文生成的新段落，后续可以替换为真实流式输出。'
  )
}

const rewriteSelection = (): void => {
  const selectedText = editorRef.value?.getSelectionText().trim()
  if (!selectedText) {
    ElMessage.warning('请先选中一段文字')
    return
  }

  editorRef.value?.replaceSelection(`**AI 改写示例：** ${selectedText}`)
}

const showMarkdown = (): void => {
  console.info(editorRef.value?.getMarkdown())
  ElMessage.success('Markdown 已输出到控制台')
}

const handleSave = (markdown: string): void => {
  console.info(markdown)
  ElMessage.success('已触发保存事件')
}
</script>

<style scoped lang="scss">
.tiptap-test-page {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100vh;
  min-height: 0;
  background: var(--default-bg-color);
}

.test-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 56px;
  padding: 0 20px;
  border-bottom: 1px solid var(--nuist-border-color);
  background: var(--default-box-color);
  flex-shrink: 0;
}

.header-title {
  display: flex;
  align-items: baseline;
  gap: 10px;
  min-width: 0;

  .title {
    color: var(--el-text-color-primary);
    font-size: 16px;
    font-weight: 600;
  }

  .subtitle {
    color: var(--el-text-color-secondary);
    font-size: 12px;
  }
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.test-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.test-editor {
  height: 100%;
}

@media (max-width: 760px) {
  .test-header {
    align-items: flex-start;
    height: auto;
    padding: 12px 16px;
    flex-direction: column;
  }

  .header-actions {
    width: 100%;
    overflow-x: auto;
  }
}
</style>
