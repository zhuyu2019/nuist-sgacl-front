<template>
  <div
    class="note-floating-menu bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5 pointer-events-auto"
  >
    <ElDropdown trigger="click" placement="bottom-start" @command="handleCommand">
      <NuistIconButton icon="ri:menu-line" />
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
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import { useNotebookHistoryStore, type NotebookHistoryItem } from '@/store/modules/notebookHistory'

interface Props {
  currentNotebookId?: string
}

const props = defineProps<Props>()

const historyStore = useNotebookHistoryStore()

const filteredRecords = computed<NotebookHistoryItem[]>(() =>
  historyStore.records.filter((r) => r.notebookId !== props.currentNotebookId)
)

interface Emits {
  (e: 'command', cmd: string): void
}

const emit = defineEmits<Emits>()

const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const handleCommand = (cmd: string) => {
  emit('command', cmd)
}
</script>

<style scoped lang="scss">
.note-floating-menu {
  display: flex;
  gap: 4px;
}

.text-primary {
  color: var(--el-color-primary);
}
</style>
