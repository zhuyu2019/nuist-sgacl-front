<template>
  <div class="editor-floating-bar bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5 pointer-events-auto">
    <NuistIconButton :icon="isReadMode ? 'ri:edit-line' : 'ri:eye-line'" @click="toggleMode" />
    <ElDropdown trigger="click" placement="bottom-end" @command="handleCommand">
      <NuistIconButton icon="ri:settings-3-line" />
      <template #dropdown>
        <ElDropdownMenu>
          <ElDropdownItem command="settings">
            <div class="flex items-center gap-2">
              <NuistSvgIcon icon="ri:settings-4-line" />
              <span>编辑器设置</span>
            </div>
          </ElDropdownItem>
          <ElDropdownItem command="shortcuts">
            <div class="flex items-center gap-2">
              <NuistSvgIcon icon="ri:keyboard-line" />
              <span>快捷键</span>
            </div>
          </ElDropdownItem>
        </ElDropdownMenu>
      </template>
    </ElDropdown>
  </div>
</template>

<script setup lang="ts">
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

interface Props {
  isReadMode?: boolean
}

interface Emits {
  (e: 'toggle-mode'): void
  (e: 'command', cmd: string): void
}

withDefaults(defineProps<Props>(), {
  isReadMode: false
})

const emit = defineEmits<Emits>()

const toggleMode = () => {
  emit('toggle-mode')
}

const handleCommand = (cmd: string) => {
  emit('command', cmd)
}
</script>

<style scoped lang="scss">
.editor-floating-bar {
  display: flex;
  gap: 4px;
}
</style>
