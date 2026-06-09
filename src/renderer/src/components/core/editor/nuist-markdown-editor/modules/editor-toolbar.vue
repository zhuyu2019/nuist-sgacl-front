<template>
  <div ref="toolbarRef" class="editor-floating-toolbar">
    <div
      ref="scrollContainerRef"
      class="toolbar-scroll bg-[var(--default-box-color)] nuist-card-xs shadow-md"
      :style="{ maxWidth: toolbarMaxWidth }"
      @wheel.prevent="handleWheel"
    >
      <div class="toolbar-inner p-1.5">
        <!-- 编辑工具 -->
        <ElTooltip content="菜单" placement="bottom" :show-after="500">
            <ElDropdown trigger="click" placement="bottom-start" @command="handleCommand">
              <NuistIconButton icon="ri:apps-line" />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem command="exportMd">
                    <div class="flex items-center gap-2">
                      <NuistSvgIcon icon="ri:file-text-line" />
                      <span>导出 Markdown</span>
                    </div>
                  </ElDropdownItem>
                  <ElDropdownItem command="exportNotebook">
                    <div class="flex items-center gap-2">
                      <NuistSvgIcon icon="ri:folder-download-line" />
                      <span>导出笔记库</span>
                    </div>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </ElTooltip>

          <ElTooltip content="历史记录" placement="bottom" :show-after="500">
            <ElDropdown trigger="click" placement="bottom-start" @command="handleCommand">
              <NuistIconButton icon="ri:history-line" />
              <template #dropdown>
                <ElDropdownMenu>
                  <template v-if="filteredRecords.length > 0">
                    <ElDropdownItem
                      v-for="item in filteredRecords"
                      :key="item.notebookId"
                      :command="'history:' + item.notebookId"
                    >
                      <div class="flex items-center gap-2 max-w-56">
                        <NuistSvgIcon icon="ri:book-open-line" class="text-primary shrink-0" />
                        <span class="truncate text-xs">{{ item.name || '未命名笔记库' }}</span>
                        <span class="text-xs text-g-500 shrink-0 ml-auto">{{
                          formatTime(item.timestamp)
                        }}</span>
                      </div>
                    </ElDropdownItem>
                  </template>
                  <ElDropdownItem v-else disabled>
                    <span class="text-g-400 text-xs">暂无历史记录</span>
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="撤销 (Ctrl+Z)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:arrow-go-back-line" @click="handleCommand('undo')" />
          </ElTooltip>
          <ElTooltip content="重做 (Ctrl+Y)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:arrow-go-forward-line" @click="handleCommand('redo')" />
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="标题 (Ctrl+1/2/3)" placement="bottom" :show-after="500">
            <ElDropdown trigger="click" @command="handleCommand">
              <NuistIconButton icon="ri:heading" />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem v-for="i in 6" :key="i" :command="`heading${i}`">
                    H{{ i }} 标题
                  </ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="加粗 (Ctrl+B)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:bold" @click="handleCommand('bold')" />
          </ElTooltip>
          <ElTooltip content="斜体 (Ctrl+I)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:italic" @click="handleCommand('italic')" />
          </ElTooltip>
          <ElTooltip content="删除线" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:strikethrough" @click="handleCommand('strikethrough')" />
          </ElTooltip>
          <ElTooltip content="链接 (Ctrl+K)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:link" @click="handleCommand('link')" />
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="无序列表 (Ctrl+U)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:list-unordered" @click="handleCommand('ul')" />
          </ElTooltip>
          <ElTooltip content="有序列表 (Ctrl+Shift+U)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:list-ordered" @click="handleCommand('ol')" />
          </ElTooltip>
          <ElTooltip content="任务列表 (Ctrl+Alt+U)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:checkbox-line" @click="handleCommand('tasklist')" />
          </ElTooltip>
          <ElTooltip content="引用 (Ctrl+Q)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:double-quotes-l" @click="handleCommand('quote')" />
          </ElTooltip>
          <ElTooltip content="代码块 (Ctrl+Shift+`)" placement="bottom" :show-after="500">
            <ElDropdown trigger="click" @command="handleCommand">
              <NuistIconButton icon="ri:code-line" />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem command="code-javascript">JavaScript</ElDropdownItem>
                  <ElDropdownItem command="code-typescript">TypeScript</ElDropdownItem>
                  <ElDropdownItem command="code-python">Python</ElDropdownItem>
                  <ElDropdownItem command="code-java">Java</ElDropdownItem>
                  <ElDropdownItem command="code-go">Go</ElDropdownItem>
                  <ElDropdownItem command="code-rust">Rust</ElDropdownItem>
                  <ElDropdownItem command="code-cpp">C++</ElDropdownItem>
                  <ElDropdownItem command="code-html">HTML</ElDropdownItem>
                  <ElDropdownItem command="code-css">CSS</ElDropdownItem>
                  <ElDropdownItem command="code-sql">SQL</ElDropdownItem>
                  <ElDropdownItem command="code-shell">Shell</ElDropdownItem>
                  <ElDropdownItem command="code-json">JSON</ElDropdownItem>
                  <ElDropdownItem command="code-yaml">YAML</ElDropdownItem>
                  <ElDropdownItem command="code-plain">纯文本</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </ElTooltip>
          <ElTooltip content="分隔线 (Ctrl+Shift+-)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:subtract-line" @click="handleCommand('hr')" />
          </ElTooltip>

          <ElDivider direction="vertical" />

          <ElTooltip content="图片 (Ctrl+Shift+I)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:image-line" @click="handleCommand('image')" />
          </ElTooltip>
          <ElTooltip content="表格 (Ctrl+Shift+T)" placement="bottom" :show-after="500">
            <NuistIconButton icon="ri:table-line" @click="handleCommand('table')" />
          </ElTooltip>
          <ElTooltip content="公式" placement="bottom" :show-after="500">
            <ElDropdown trigger="click" @command="handleCommand">
              <NuistIconButton icon="ri:superscript" />
              <template #dropdown>
                <ElDropdownMenu>
                  <ElDropdownItem command="math-inline">行内公式</ElDropdownItem>
                  <ElDropdownItem command="math-block">块级公式</ElDropdownItem>
                </ElDropdownMenu>
              </template>
            </ElDropdown>
          </ElTooltip>

        <ElDivider direction="vertical" />

        <!-- 视图和设置（始终可见） -->
        <ElTooltip content="目录" placement="bottom" :show-after="500">
          <NuistIconButton
            icon="ri:menu-3-line"
            :class="{ 'is-active': showOutline }"
            @click="emit('toggleOutline')"
          />
        </ElTooltip>

        <ElTooltip
          :content="showSource ? '隐藏 Markdown 源文' : '显示 Markdown 源文'"
          placement="bottom"
          :show-after="500"
        >
          <NuistIconButton
            :icon="showSource ? 'ri:eye-off-line' : 'ri:file-text-line'"
            :class="{ 'is-active': showSource }"
            @click="emit('toggleSource')"
          />
        </ElTooltip>

        <ElTooltip content="切换主题" placement="bottom" :show-after="500">
          <NuistIconButton
            :icon="isDark ? 'ri:sun-line' : 'ri:moon-line'"
            @click="toggleTheme($event)"
          />
        </ElTooltip>

        <ElTooltip content="AI 助手" placement="bottom" :show-after="500">
          <NuistIconButton
            icon="ri:ai-generate"
            :class="{ 'is-active': showAiPanel }"
            @click="emit('toggleAiAssistant')"
          />
        </ElTooltip>

        <ElTooltip content="帮助" placement="bottom" :show-after="500">
          <NuistIconButton icon="ri:question-line" @click="emit('openHelp')" />
        </ElTooltip>

        <ElTooltip content="设置" placement="bottom" :show-after="500">
          <NuistIconButton icon="ri:settings-3-line" @click="emit('openSettings')" />
        </ElTooltip>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onUnmounted } from 'vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import { useNotebookHistoryStore, type NotebookHistoryItem } from '@/store/modules/notebookHistory'
import { useSettingStore } from '@/store/modules/setting'
import { themeAnimation } from '@/utils/ui/animation'

interface Props {
  currentNotebookId?: string
  showOutline?: boolean
  showSource?: boolean
  showAiPanel?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  currentNotebookId: '',
  showOutline: false,
  showSource: false,
  showAiPanel: false
})

interface Emits {
  (e: 'command', command: string): void
  (e: 'toggleOutline'): void
  (e: 'toggleSource'): void
  (e: 'toggleAiAssistant'): void
  (e: 'openHelp'): void
  (e: 'openSettings'): void
}

const emit = defineEmits<Emits>()

const settingStore = useSettingStore()
const { isDark } = storeToRefs(settingStore)

const toolbarRef = ref<HTMLElement>()
const scrollContainerRef = ref<HTMLElement>()
const containerWidth = ref(0)

const handleWheel = (e: WheelEvent) => {
  if (scrollContainerRef.value) {
    scrollContainerRef.value.scrollLeft += e.deltaY
    scrollContainerRef.value.querySelectorAll('.el-tooltip__trigger').forEach((el) => {
      el.dispatchEvent(new MouseEvent('mouseleave'))
    })
  }
}

const toolbarMaxWidth = computed(() => {
  if (containerWidth.value <= 0) return '80vw'
  const maxW = containerWidth.value - 60
  return `${maxW}px`
})

const toggleTheme = (e: MouseEvent) => {
  themeAnimation(e)
}

const historyStore = useNotebookHistoryStore()

const filteredRecords = computed<NotebookHistoryItem[]>(() =>
  historyStore.records.filter((r) => r.notebookId !== props.currentNotebookId)
)

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const handleCommand = (command: string): void => {
  emit('command', command)
}

let resizeObserver: ResizeObserver | null = null

onMounted(() => {
  if (toolbarRef.value) {
    const editorBody = toolbarRef.value.closest('.editor-body')
    if (editorBody) {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          containerWidth.value = entry.contentRect.width
        }
      })
      resizeObserver.observe(editorBody)
      containerWidth.value = editorBody.getBoundingClientRect().width
    }
  }
})

onUnmounted(() => {
  resizeObserver?.disconnect()
})
</script>

<style scoped lang="scss">
.editor-floating-toolbar {
  display: flex;
  justify-content: center;
  width: 100%;
  overflow: hidden;

  .toolbar-scroll {
    display: flex;
    border-radius: 10px;
    overflow-x: auto;
    overflow-y: hidden;
    flex-shrink: 0;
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

:deep(.el-divider--vertical) {
  margin: 0 6px;
  height: 16px;
}

:deep(.is-active) {
  background-color: var(--el-color-primary-light-9) !important;
  border-radius: 8px !important;
  color: var(--el-color-primary) !important;
}

:deep(.is-active) .nuist-svg-icon {
  color: var(--el-color-primary) !important;
}

:global(.dark) :deep(.is-active) {
  background-color: transparent !important;
  box-shadow: inset 0 0 0 1px var(--nuist-gray-500) !important;
  color: #fff !important;
}

:global(.dark) :deep(.is-active) .nuist-svg-icon {
  color: #fff !important;
}

.text-primary {
  color: var(--el-color-primary);
}
</style>
