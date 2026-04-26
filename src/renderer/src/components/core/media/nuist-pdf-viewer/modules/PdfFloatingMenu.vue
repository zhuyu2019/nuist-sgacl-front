<template>
  <div
    class="bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5 pointer-events-auto"
    style="display: flex; gap: 4px"
  >
    <ElDropdown
      trigger="click"
      placement="bottom-start"
      popper-class="pdf-floating-dropdown"
      @command="handleCommand"
    >
      <NuistIconButton icon="ri:menu-line" />
      <template #dropdown>
        <ElDropdownMenu>
          <ElDropdownItem command="export">
            <div class="flex items-center gap-2">
              <NuistSvgIcon icon="ri:upload-2-line" />
              <span>导出</span>
            </div>
          </ElDropdownItem>
          <ElDropdownItem command="download">
            <div class="flex items-center gap-2">
              <NuistSvgIcon icon="ri:download-2-line" />
              <span>下载</span>
            </div>
          </ElDropdownItem>
          <ElDropdownItem command="help">
            <div class="flex items-center gap-2">
              <NuistSvgIcon icon="ri:question-line" />
              <span>帮助</span>
            </div>
          </ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>

    <ElDropdown
      trigger="click"
      placement="bottom-start"
      popper-class="pdf-history-dropdown"
      @command="handleCommand"
    >
      <NuistIconButton icon="ri:history-line" />
      <template #dropdown>
        <ElDropdownMenu>
          <template v-if="records.length > 0">
            <ElDropdownItem v-for="item in records" :key="item.url" :command="'history:' + item.url">
              <div class="flex items-center gap-2 max-w-56">
                <NuistSvgIcon icon="ri:file-pdf-2-line" class="text-red-400 shrink-0" />
                <span class="truncate text-xs">{{ item.title || '未命名文档' }}</span>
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
import { usePdfHistoryStore } from '@/store/modules/pdfHistory'
import type { PdfHistoryItem } from '@/store/modules/pdfHistory'

const props = defineProps<{
  currentUrl?: string
}>()

const historyStore = usePdfHistoryStore()
const records = computed<PdfHistoryItem[]>(() =>
  historyStore.records.filter((r) => r.url !== props.currentUrl)
)

const emit = defineEmits<{
  (e: 'command', cmd: string): void
}>()

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
const formatTime = (ts: number) => {
  const d = new Date(ts)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

const handleCommand = (cmd: string) => {
  emit('command', cmd)
}
</script>
