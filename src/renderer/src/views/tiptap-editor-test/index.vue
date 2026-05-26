<template>
  <div class="tiptap-editor-test">
    <NuistTiptapMarkdownEditor
      v-model="content"
      default-show-source
      placeholder="输入 Markdown 内容..."
    />
  </div>
</template>

<script setup lang="ts">
import NuistTiptapMarkdownEditor from '@/components/core/editor/nuist-tiptap-markdown-editor/index.vue'

defineOptions({ name: 'TiptapEditorTest' })

const content = ref(`# TipTap Markdown 测试

这是一段用于验证所见即所得编辑、Markdown 源文同步和代码块主题的示例内容。

\`\`\`ts
interface Paper {
  id: string
  title: string
  tags: string[]
}

const papers: Paper[] = [
  { id: '1', title: 'NUIST SGACL', tags: ['markdown', 'tiptap'] }
]

console.log(papers.map((item) => item.title).join(', '))
\`\`\`

\`\`\`python
def summarize(items: list[str]) -> str:
    return ", ".join(items)

print(summarize(["paper", "note", "flashcard"]))
\`\`\`

- 论文库
- 笔记库
- 闪卡库

> 这里可以继续测试引用、列表、表格和源文编辑。
`)
</script>

<style scoped lang="scss">
.tiptap-editor-test {
  width: 100%;
  height: 100vh;
  min-height: 0;
  background: var(--default-box-color);
}
</style>
