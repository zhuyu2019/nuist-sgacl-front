<template>
  <div
    class="editor-floating-bar bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5 pointer-events-auto"
  >
    <ElTooltip content="目录" placement="bottom" :show-after="500">
      <NuistIconButton icon="ri:list-ordered" @click="emit('toggle-outline')" />
    </ElTooltip>
    <NuistIconButton
      :icon="isReadMode ? 'ri:edit-line' : 'ri:eye-line'"
      @click="emit('toggle-mode')"
    />
    <NuistIconButton icon="ri:question-line" @click="emit('open-help')" />
    <NuistIconButton icon="ri:settings-3-line" @click="emit('open-settings')" />
  </div>
</template>

<script setup lang="ts">
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'

interface Props {
  isReadMode?: boolean
}

interface Emits {
  (e: 'toggle-outline'): void
  (e: 'toggle-mode'): void
  (e: 'open-help'): void
  (e: 'open-settings'): void
}

withDefaults(defineProps<Props>(), {
  isReadMode: false
})

const emit = defineEmits<Emits>()
</script>

<style scoped lang="scss">
.editor-floating-bar {
  display: flex;
  gap: 4px;
}
</style>
