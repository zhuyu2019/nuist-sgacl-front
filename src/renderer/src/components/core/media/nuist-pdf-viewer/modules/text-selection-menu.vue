<template>
  <Teleport to="body">
    <Transition name="menu-fade">
      <div v-if="visible" class="pdf-text-menu" :style="menuStyle" @click.stop>
        <div class="menu-items">
          <div class="menu-item" @click="handleAction('copy')">
            <NuistSvgIcon icon="ri:file-copy-line" />
            <span>复制</span>
          </div>
          <div class="menu-divider"></div>
          <div class="menu-item" @click="handleAction('highlight')">
            <NuistSvgIcon icon="ri:mark-pen-line" />
            <span>高亮</span>
          </div>
          <div class="menu-item" @click="handleAction('underline')">
            <NuistSvgIcon icon="ri:underline" />
            <span>下划线</span>
          </div>
          <div class="menu-item" @click="handleAction('squiggly')">
            <NuistSvgIcon icon="ri:edit-2-line" />
            <span>波浪线</span>
          </div>
          <div class="menu-item" @click="handleAction('note')">
            <NuistSvgIcon icon="ri:sticky-note-line" />
            <span>笔记</span>
          </div>
          <div class="menu-item" @click="handleAction('translate')">
            <NuistSvgIcon icon="ri:translate-2" />
            <span>翻译</span>
          </div>
          <div class="menu-item" @click="handleAction('explain')">
            <NuistSvgIcon icon="ri:lightbulb-line" />
            <span>AI 解释</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'

interface Props {
  visible?: boolean
  x?: number
  y?: number
  selectedText?: string
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'action', action: string, text: string): void
  (e: 'switchToArea', area: 'ai' | 'note'): void
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  x: 0,
  y: 0,
  selectedText: ''
})

const emit = defineEmits<Emits>()

const menuStyle = computed(() => {
  return {
    left: `${props.x}px`,
    top: `${props.y}px`
  }
})

const handleAction = (action: string) => {
  switch (action) {
    case 'copy':
      ElMessage.success('已复制到剪贴板')
      break
    case 'highlight':
      ElMessage.success('高亮已添加')
      break
    case 'underline':
      ElMessage.success('下划线已添加')
      break
    case 'squiggly':
      ElMessage.success('波浪线已添加')
      break
    case 'note':
      ElMessage.info('切换到笔记区域')
      break
    case 'translate':
      ElMessage.info('正在翻译...')
      break
    case 'explain':
      ElMessage.info('正在AI解释...')
      break
  }
  emit('action', action, props.selectedText)
  emit('update:visible', false)
}

watch(
  () => props.visible,
  () => {}
)
</script>

<style scoped lang="scss">
.pdf-text-menu {
  position: fixed;
  z-index: 9999;
  background: white;
  border-radius: 6px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);
  padding: 3px 6px;
  pointer-events: auto;
  border: 1px solid #e4e7ed;
}

.menu-items {
  display: flex;
  align-items: center;
  gap: 2px;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 5px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.2s;
  font-size: 12px;
  color: #606266;
  white-space: nowrap;

  .nuist-svg-icon {
    font-size: 14px;
  }

  &:hover {
    background: #f5f7fa;
    color: #626aef;
  }
}

.menu-divider {
  width: 1px;
  height: 16px;
  background: #e4e7ed;
  margin: 0 2px;
}

.menu-fade-enter-active,
.menu-fade-leave-active {
  transition:
    opacity 0.15s,
    transform 0.15s;
}

.menu-fade-enter-from,
.menu-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
