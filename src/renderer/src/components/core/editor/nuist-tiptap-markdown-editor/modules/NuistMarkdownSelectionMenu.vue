<template>
  <Teleport to="body">
    <Transition name="markdown-selection-menu-fade">
      <div
        v-if="visible"
        class="markdown-selection-menu"
        :style="menuStyle"
        @mousedown.prevent
        @click.stop
      >
        <button type="button" class="markdown-selection-menu__item" @click="handleAction('copy')">
          <NuistSvgIcon icon="ri:file-copy-line" />
          <span>复制</span>
        </button>
        <span class="markdown-selection-menu__divider"></span>
        <button
          type="button"
          class="markdown-selection-menu__item"
          @click="handleAction('expand')"
        >
          <NuistSvgIcon icon="ri:text-wrap" />
          <span>扩写</span>
        </button>
        <button
          type="button"
          class="markdown-selection-menu__item"
          @click="handleAction('continue')"
        >
          <NuistSvgIcon icon="ri:chat-forward-line" />
          <span>续写</span>
        </button>
        <button
          type="button"
          class="markdown-selection-menu__item"
          @click="handleAction('polish')"
        >
          <NuistSvgIcon icon="ri:magic-line" />
          <span>润色</span>
        </button>
        <button
          type="button"
          class="markdown-selection-menu__item"
          @click="handleAction('explain')"
        >
          <NuistSvgIcon icon="ri:lightbulb-line" />
          <span>解释</span>
        </button>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { MarkdownAiAction } from '@/types/markdown-ai'

defineOptions({ name: 'NuistMarkdownSelectionMenu' })

const props = withDefaults(
  defineProps<{
    visible?: boolean
    x?: number
    y?: number
  }>(),
  {
    visible: false,
    x: 0,
    y: 0
  }
)

const emit = defineEmits<{
  copy: []
  action: [action: MarkdownAiAction]
}>()

const menuStyle = computed(() => ({
  left: `${props.x}px`,
  top: `${props.y}px`
}))

const handleAction = (action: MarkdownAiAction | 'copy') => {
  if (action === 'copy') {
    emit('copy')
    return
  }
  emit('action', action)
}
</script>

<style scoped lang="scss">
.markdown-selection-menu {
  position: fixed;
  z-index: 9999;
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 4px 6px;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 86%, transparent);
  border-radius: 6px;
  background: var(--el-bg-color);
  box-shadow:
    0 12px 30px rgba(15, 23, 42, 0.12),
    0 2px 8px rgba(15, 23, 42, 0.08);
  pointer-events: auto;
}

.markdown-selection-menu__item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  white-space: nowrap;
  transition:
    background 0.15s ease,
    color 0.15s ease;

  .nuist-svg-icon {
    font-size: 14px;
  }

  &:hover {
    background: var(--el-fill-color-light);
    color: var(--el-color-primary);
  }
}

.markdown-selection-menu__divider {
  width: 1px;
  height: 16px;
  margin: 0 2px;
  background: var(--el-border-color-light);
}

.markdown-selection-menu-fade-enter-active,
.markdown-selection-menu-fade-leave-active {
  transition:
    opacity 0.15s ease,
    transform 0.15s ease;
}

.markdown-selection-menu-fade-enter-from,
.markdown-selection-menu-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
