<template>
  <div
    class="nuist-tiptap-markdown-editor"
    :class="{ 'is-readonly': !editable, 'show-code-line-numbers': showCodeLineNumbers }"
  >
    <div class="tiptap-toolbar">
      <div class="toolbar-scroll bg-[var(--default-box-color)] nuist-card-xs shadow-md">
        <div class="toolbar-inner p-1.5">
          <ElTooltip content="撤销 (Ctrl+Z)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:arrow-go-back-line" @click="runCommand('undo')" />
          </ElTooltip>
          <ElTooltip content="重做 (Ctrl+Y)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:arrow-go-forward-line" @click="runCommand('redo')" />
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="加粗" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:bold"
              :class="{ 'is-active': isActive('bold') }"
              @click="runCommand('bold')"
            />
          </ElTooltip>
          <ElTooltip content="斜体" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:italic"
              :class="{ 'is-active': isActive('italic') }"
              @click="runCommand('italic')"
            />
          </ElTooltip>
          <ElTooltip content="删除线" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:strikethrough"
              :class="{ 'is-active': isActive('strike') }"
              @click="runCommand('strike')"
            />
          </ElTooltip>
          <ElTooltip content="行内代码" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:code-s-slash-line"
              :class="{ 'is-active': isActive('code') }"
              @click="runCommand('inlineCode')"
            />
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="标题" placement="bottom" :show-after="500">
            <ElDropdown trigger="click" @command="runCommand">
              <NuistIconButton icon="ri:heading" />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem
                    v-for="level in headingLevels"
                    :key="level"
                    :command="`heading${level}`"
                  >
                    H{{ level }} 标题
                  </ElDropdownItem>
                  <ElDropdownItem command="paragraph">正文</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="无序列表" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:list-unordered"
              :class="{ 'is-active': isActive('bulletList') }"
              @click="runCommand('bulletList')"
            />
          </ElTooltip>
          <ElTooltip content="有序列表" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:list-ordered"
              :class="{ 'is-active': isActive('orderedList') }"
              @click="runCommand('orderedList')"
            />
          </ElTooltip>
          <ElTooltip content="任务列表" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:checkbox-line"
              :class="{ 'is-active': isActive('taskList') }"
              @click="runCommand('taskList')"
            />
          </ElTooltip>
          <ElTooltip content="引用" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:double-quotes-l"
              :class="{ 'is-active': isActive('blockquote') }"
              @click="runCommand('blockquote')"
            />
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="代码块" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:code-line"
              :class="{ 'is-active': isActive('codeBlock') }"
              @click="runCommand('codeBlock')"
            />
          </ElTooltip>
          <ElTooltip content="分割线" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:subtract-line" @click="runCommand('horizontalRule')" />
          </ElTooltip>
          <ElTooltip content="链接" placement="bottom" :show-after="500">
            <NuistIconButton
              icon="ri:link"
              :class="{ 'is-active': isActive('link') }"
              @click="runCommand('link')"
            />
          </ElTooltip>
          <ElTooltip content="图片" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:image-line" @click="runCommand('image')" />
          </ElTooltip>
          <ElTooltip content="表格" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:table-line" @click="runCommand('table')" />
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip
            :content="showSource ? '隐藏 Markdown 源文' : '显示 Markdown 源文'"
            placement="bottom"
            :show-after="500"
          >
            <NuistIconButton
              :icon="showSource ? 'ri:eye-off-line' : 'ri:file-text-line'"
              :class="{ 'is-active': showSource }"
              @click="showSource = !showSource"
            />
          </ElTooltip>
          <ElTooltip content="保存" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:save-3-line" @click="emit('save', currentMarkdown)" />
          </ElTooltip>
        </div>
      </div>
    </div>

    <div class="tiptap-main" :class="{ 'show-source': showSource }">
      <div ref="editorPanelRef" class="editor-panel" @click="focus">
        <EditorContent v-if="editor" :editor="editor" class="tiptap-content" />
      </div>

      <div v-if="showSource" class="source-panel">
        <textarea
          v-model="sourceDraft"
          class="source-textarea"
          spellcheck="false"
          :readonly="!editable"
          @input="handleSourceInput"
          @focus="isEditingSource = true"
          @blur="handleSourceBlur"
        ></textarea>
      </div>
    </div>

    <div class="tiptap-statusbar">
      <span>{{ editable ? '编辑模式' : '只读模式' }}</span>
      <span>{{ plainTextLength }} 字</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import StarterKit from '@tiptap/starter-kit'
import CodeBlockLowlight from '@tiptap/extension-code-block-lowlight'
import { Markdown } from '@tiptap/markdown'
import Placeholder from '@tiptap/extension-placeholder'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { Table } from '@tiptap/extension-table'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TableRow from '@tiptap/extension-table-row'
import { common, createLowlight } from 'lowlight'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'

defineOptions({ name: 'NuistTiptapMarkdownEditor' })

interface Props {
  modelValue?: string
  placeholder?: string
  editable?: boolean
  defaultShowSource?: boolean
  showCodeLineNumbers?: boolean
}

interface Emits {
  (e: 'update:modelValue', value: string): void
  (e: 'change', value: string): void
  (e: 'save', value: string): void
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  placeholder: '开始编写笔记...',
  editable: true,
  defaultShowSource: false,
  showCodeLineNumbers: true
})

const emit = defineEmits<Emits>()

const headingLevels = [1, 2, 3, 4, 5, 6] as const
const lowlight = createLowlight(common)
const showSource = ref(props.defaultShowSource)
const currentMarkdown = ref(props.modelValue)
const sourceDraft = ref(props.modelValue)
const isEditingSource = ref(false)
const editorPanelRef = ref<HTMLElement | null>(null)
let sourceUpdateTimer: ReturnType<typeof setTimeout> | null = null
let codeLineNumberFrame: number | null = null

function updateCodeBlockLineNumbers(): void {
  const panel = editorPanelRef.value
  if (!panel) return

  const codeBlocks = panel.querySelectorAll<HTMLElement>('.ProseMirror pre')
  codeBlocks.forEach((block) => {
    if (!props.showCodeLineNumbers) {
      block.removeAttribute('data-line-numbers')
      return
    }

    const code = block.querySelector('code')
    const text = code?.innerText ?? ''
    const normalized = text.endsWith('\n') ? text.slice(0, -1) : text
    const lineCount = Math.max(1, normalized.split('\n').length)
    const lineNumbers = Array.from({ length: lineCount }, (_, index) => `${index + 1}`).join('\n')
    block.setAttribute('data-line-numbers', lineNumbers)
  })
}

function queueCodeBlockLineNumberUpdate(): void {
  if (codeLineNumberFrame !== null) {
    cancelAnimationFrame(codeLineNumberFrame)
  }

  nextTick(() => {
    codeLineNumberFrame = requestAnimationFrame(() => {
      codeLineNumberFrame = null
      updateCodeBlockLineNumbers()
    })
  })
}

const editor = useEditor({
  content: props.modelValue,
  contentType: 'markdown',
  editable: props.editable,
  extensions: [
    Markdown.configure({
      indentation: {
        style: 'space',
        size: 2
      }
    }),
    StarterKit.configure({
      link: false,
      codeBlock: false
    }),
    CodeBlockLowlight.configure({
      lowlight,
      defaultLanguage: 'plaintext',
      languageClassPrefix: 'language-',
      HTMLAttributes: {
        class: 'nuist-code-block'
      }
    }),
    Placeholder.configure({
      placeholder: () => props.placeholder
    }),
    Link.configure({
      autolink: true,
      linkOnPaste: true,
      openOnClick: false
    }),
    Image.configure({
      allowBase64: true,
      inline: false
    }),
    TaskList,
    TaskItem.configure({
      nested: true
    }),
    Table.configure({
      resizable: true
    }),
    TableRow,
    TableHeader,
    TableCell
  ],
  onCreate: () => {
    queueCodeBlockLineNumberUpdate()
  },
  onUpdate: ({ editor }) => {
    const markdown = editor.getMarkdown()
    currentMarkdown.value = markdown
    if (!isEditingSource.value) {
      sourceDraft.value = markdown
    }
    emit('update:modelValue', markdown)
    emit('change', markdown)
    queueCodeBlockLineNumberUpdate()
  }
})

const plainTextLength = computed(() => editor.value?.state.doc.textContent.length ?? 0)

const getEditor = (): Editor | null => editor.value ?? null

const focus = (): void => {
  getEditor()?.chain().focus().run()
}

const isActive = (name: string, attrs?: Record<string, unknown>): boolean => {
  return getEditor()?.isActive(name, attrs) ?? false
}

const setMarkdown = (value: string): void => {
  const instance = getEditor()
  if (!instance) return
  instance.commands.setContent(value, {
    contentType: 'markdown',
    emitUpdate: false
  })
  currentMarkdown.value = value
  sourceDraft.value = value
  queueCodeBlockLineNumberUpdate()
}

const getMarkdown = (): string => getEditor()?.getMarkdown() ?? currentMarkdown.value

const insertMarkdown = (value: string): void => {
  getEditor()?.chain().focus().insertContent(value, { contentType: 'markdown' }).run()
}

const replaceSelection = (value: string): void => {
  insertMarkdown(value)
}

const getSelectionText = (): string => {
  const instance = getEditor()
  if (!instance) return ''
  const { from, to } = instance.state.selection
  return instance.state.doc.textBetween(from, to, '\n')
}

const setLink = (): void => {
  const instance = getEditor()
  if (!instance) return
  const previousUrl = instance.getAttributes('link').href as string | undefined
  const url = window.prompt('请输入链接地址', previousUrl ?? 'https://')

  if (url === null) return
  if (url.trim() === '') {
    instance.chain().focus().extendMarkRange('link').unsetLink().run()
    return
  }

  instance.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
}

const insertImage = (): void => {
  const src = window.prompt('请输入图片地址')
  if (!src?.trim()) return
  getEditor()?.chain().focus().setImage({ src: src.trim() }).run()
}

const insertTable = (): void => {
  getEditor()?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
}

const applySourceToEditor = (): void => {
  const instance = getEditor()
  if (!instance) return
  const markdown = sourceDraft.value
  instance.commands.setContent(markdown, {
    contentType: 'markdown',
    emitUpdate: false
  })
  currentMarkdown.value = markdown
  emit('update:modelValue', markdown)
  emit('change', markdown)
}

const handleSourceInput = (): void => {
  if (sourceUpdateTimer) {
    clearTimeout(sourceUpdateTimer)
  }
  sourceUpdateTimer = setTimeout(() => {
    applySourceToEditor()
  }, 250)
}

const handleSourceBlur = (): void => {
  isEditingSource.value = false
  if (sourceUpdateTimer) {
    clearTimeout(sourceUpdateTimer)
    sourceUpdateTimer = null
  }
  applySourceToEditor()
}

const runCommand = (command: string | number | object): void => {
  if (typeof command !== 'string') return
  const instance = getEditor()
  if (!instance) return

  switch (command) {
    case 'undo':
      instance.chain().focus().undo().run()
      break
    case 'redo':
      instance.chain().focus().redo().run()
      break
    case 'bold':
      instance.chain().focus().toggleBold().run()
      break
    case 'italic':
      instance.chain().focus().toggleItalic().run()
      break
    case 'strike':
      instance.chain().focus().toggleStrike().run()
      break
    case 'inlineCode':
      instance.chain().focus().toggleCode().run()
      break
    case 'paragraph':
      instance.chain().focus().setParagraph().run()
      break
    case 'bulletList':
      instance.chain().focus().toggleBulletList().run()
      break
    case 'orderedList':
      instance.chain().focus().toggleOrderedList().run()
      break
    case 'taskList':
      instance.chain().focus().toggleTaskList().run()
      break
    case 'blockquote':
      instance.chain().focus().toggleBlockquote().run()
      break
    case 'codeBlock':
      instance.chain().focus().toggleCodeBlock().run()
      break
    case 'horizontalRule':
      instance.chain().focus().setHorizontalRule().run()
      break
    case 'link':
      setLink()
      break
    case 'image':
      insertImage()
      break
    case 'table':
      insertTable()
      break
    default:
      if (command.startsWith('heading')) {
        const level = Number(command.replace('heading', '')) as (typeof headingLevels)[number]
        if (headingLevels.includes(level)) {
          instance.chain().focus().toggleHeading({ level }).run()
        }
      }
      break
  }
}

watch(
  () => props.modelValue,
  (value) => {
    const nextValue = value ?? ''
    if (nextValue === currentMarkdown.value) return
    setMarkdown(nextValue)
  }
)

watch(
  () => props.editable,
  (value) => {
    getEditor()?.setEditable(value)
  }
)

watch(
  () => props.showCodeLineNumbers,
  () => {
    queueCodeBlockLineNumberUpdate()
  }
)

onBeforeUnmount(() => {
  if (sourceUpdateTimer) {
    clearTimeout(sourceUpdateTimer)
  }
  if (codeLineNumberFrame !== null) {
    cancelAnimationFrame(codeLineNumberFrame)
  }
  editor.value?.destroy()
})

defineExpose({
  focus,
  getMarkdown,
  setMarkdown,
  insertMarkdown,
  replaceSelection,
  getSelectionText,
  undo: () => runCommand('undo'),
  redo: () => runCommand('redo')
})
</script>

<style scoped lang="scss">
.nuist-tiptap-markdown-editor {
  --tiptap-code-bg: #0f172a;
  --tiptap-code-border: rgba(148, 163, 184, 0.22);
  --tiptap-code-text: #d6deeb;
  --tiptap-code-muted: #7f8ea3;
  --tiptap-code-keyword: #c792ea;
  --tiptap-code-title: #82aaff;
  --tiptap-code-string: #c3e88d;
  --tiptap-code-number: #f78c6c;
  --tiptap-code-type: #ffcb6b;
  --tiptap-code-meta: #89ddff;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--default-box-color);
  color: var(--el-text-color-primary);
}

.tiptap-toolbar {
  display: flex;
  justify-content: center;
  width: 100%;
  padding: 12px 20px 0;
  overflow: hidden;
  z-index: 10;

  .toolbar-scroll {
    display: flex;
    max-width: calc(100% - 40px);
    overflow-x: auto;
    overflow-y: hidden;
    border-radius: 10px;
    scrollbar-width: none;
    -ms-overflow-style: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .toolbar-inner {
    display: flex;
    align-items: center;
    gap: 2px;

    > * {
      flex-shrink: 0;
    }
  }
}

.tiptap-main {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  flex: 1;
  min-height: 0;
  margin-top: 8px;
  border-top: 1px solid var(--nuist-border-color);

  &.show-source {
    grid-template-columns: minmax(0, 1fr) minmax(280px, 38%);
  }
}

.editor-panel {
  min-width: 0;
  min-height: 0;
  overflow: auto;
  background: var(--default-box-color);
}

.tiptap-content {
  min-height: 100%;
}

.source-panel {
  min-width: 0;
  min-height: 0;
  border-left: 1px solid var(--nuist-border-color);
  background: var(--default-bg-color);
}

.source-textarea {
  width: 100%;
  height: 100%;
  padding: 24px;
  border: none;
  outline: none;
  resize: none;
  background: transparent;
  color: var(--el-text-color-regular);
  font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
  font-size: 13px;
  line-height: 1.7;
  white-space: pre;
  tab-size: 2;
}

.tiptap-statusbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 28px;
  padding: 0 16px;
  border-top: 1px solid var(--nuist-border-color);
  color: var(--nuist-gray-500);
  font-size: 12px;
  flex-shrink: 0;
}

:deep(.el-divider--vertical) {
  height: 16px;
  margin: 0 6px;
}

:deep(.is-active) {
  background-color: var(--el-color-primary-light-9) !important;
  border-radius: 8px !important;
  color: var(--el-color-primary) !important;
}

:deep(.is-active) .nuist-svg-icon {
  color: var(--el-color-primary) !important;
}

:deep(.ProseMirror) {
  min-height: 100%;
  padding: 32px 48px 56px;
  outline: none;
  line-height: 1.75;
  font-size: 15px;
  word-break: break-word;

  > *:first-child {
    margin-top: 0;
  }

  p {
    margin: 0.65em 0;
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin: 1.35em 0 0.65em;
    line-height: 1.3;
    font-weight: 700;
    color: var(--el-text-color-primary);
  }

  h1 {
    font-size: 28px;
  }

  h2 {
    font-size: 23px;
  }

  h3 {
    font-size: 19px;
  }

  blockquote {
    margin: 16px 0;
    padding: 8px 14px;
    border-left: 4px solid var(--el-color-primary);
    background: var(--el-fill-color-light);
    color: var(--el-text-color-regular);
  }

  code {
    padding: 2px 5px;
    border-radius: 4px;
    border: 1px solid var(--el-border-color-lighter);
    background: var(--el-fill-color-light);
    color: var(--el-color-danger);
    font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
    font-size: 0.92em;
  }

  pre {
    position: relative;
    display: grid;
    grid-template-columns: minmax(36px, auto) minmax(0, 1fr);
    margin: 16px 0;
    padding: 0;
    border: 1px solid var(--tiptap-code-border);
    border-radius: 8px;
    overflow-x: auto;
    background: var(--tiptap-code-bg);
    color: var(--tiptap-code-text);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
    tab-size: 2;
    scrollbar-color: rgba(148, 163, 184, 0.4) transparent;

    &::before {
      content: attr(data-line-numbers);
      grid-column: 1;
      padding: 16px 10px 16px 14px;
      border-right: 1px solid rgba(148, 163, 184, 0.18);
      color: var(--tiptap-code-muted);
      font-family: 'Cascadia Code', 'JetBrains Mono', Consolas, monospace;
      font-size: 12px;
      line-height: 1.65;
      text-align: right;
      white-space: pre;
      user-select: none;
    }

    code {
      display: block;
      grid-column: 2;
      padding: 0;
      border: none;
      background: transparent;
      color: inherit;
      font-size: 13px;
      line-height: 1.65;
      white-space: pre;
      word-break: normal;
      padding: 16px 18px 16px 14px;
    }
  }

  .hljs-comment,
  .hljs-quote {
    color: var(--tiptap-code-muted);
    font-style: italic;
  }

  .hljs-keyword,
  .hljs-doctag,
  .hljs-formula {
    color: var(--tiptap-code-keyword);
  }

  .hljs-title,
  .hljs-section,
  .hljs-name,
  .hljs-selector-tag {
    color: var(--tiptap-code-title);
  }

  .hljs-string,
  .hljs-regexp,
  .hljs-addition,
  .hljs-attribute,
  .hljs-meta-string {
    color: var(--tiptap-code-string);
  }

  .hljs-number,
  .hljs-literal,
  .hljs-variable,
  .hljs-template-variable,
  .hljs-attr {
    color: var(--tiptap-code-number);
  }

  .hljs-type,
  .hljs-class,
  .hljs-built_in {
    color: var(--tiptap-code-type);
  }

  .hljs-meta,
  .hljs-symbol,
  .hljs-bullet,
  .hljs-link {
    color: var(--tiptap-code-meta);
  }

  ul,
  ol {
    padding-left: 1.5em;
  }

  ul[data-type='taskList'] {
    padding-left: 0;
    list-style: none;

    li {
      display: flex;
      gap: 8px;
      align-items: flex-start;

      > label {
        margin-top: 2px;
      }

      > div {
        flex: 1;
      }
    }
  }

  a {
    color: var(--el-color-primary);
    text-decoration: none;
  }

  img {
    max-width: 100%;
    border-radius: 8px;
  }

  table {
    width: 100%;
    margin: 16px 0;
    border-collapse: collapse;
    table-layout: fixed;
  }

  th,
  td {
    min-width: 80px;
    padding: 8px 10px;
    border: 1px solid var(--nuist-border-color);
    vertical-align: top;
  }

  th {
    background: var(--el-fill-color-light);
    font-weight: 600;
  }

  .column-resize-handle {
    position: absolute;
    right: -2px;
    top: 0;
    bottom: -2px;
    width: 4px;
    background-color: var(--el-color-primary);
    pointer-events: none;
  }

  .is-empty::before {
    content: attr(data-placeholder);
    float: left;
    height: 0;
    color: var(--el-text-color-placeholder);
    pointer-events: none;
  }
}

.nuist-tiptap-markdown-editor:not(.show-code-line-numbers) :deep(.ProseMirror) {
  pre {
    display: block;
    padding: 16px 18px;

    &::before {
      display: none;
    }

    code {
      padding: 0;
    }
  }
}

:global(.dark) :deep(.is-active) {
  background-color: transparent !important;
  box-shadow: inset 0 0 0 1px var(--nuist-gray-500) !important;
  color: #fff !important;
}

:global(.dark) :deep(.is-active) .nuist-svg-icon {
  color: #fff !important;
}

@media (max-width: 960px) {
  .tiptap-main.show-source {
    grid-template-columns: minmax(0, 1fr);
  }

  .source-panel {
    display: none;
  }

  :deep(.ProseMirror) {
    padding: 24px 20px 48px;
  }
}
</style>
