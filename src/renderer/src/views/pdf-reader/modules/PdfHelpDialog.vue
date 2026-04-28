<template>
  <ElDialog
    v-model="visible"
    title="快捷键帮助"
    width="480px"
    align-center
    :close-on-click-modal="true"
    top="10vh"
  >
    <div class="shortcut-list">
      <div v-for="(item, i) in shortcuts" :key="i" class="shortcut-item">
        <div class="shortcut-keys">
          <span v-for="(key, j) in item.keys" :key="j" class="key">{{ key }}</span>
        </div>
        <span class="shortcut-desc">{{ item.desc }}</span>
      </div>
    </div>
  </ElDialog>
</template>

<script setup lang="ts">
interface ShortcutItem {
  keys: string[]
  desc: string
}

const shortcuts: ShortcutItem[] = [
  { keys: ['Tab'], desc: '切换光标模式（手型 / 选择）' },
  { keys: ['Ctrl', '滚轮'], desc: '放大 / 缩小页面' },
  { keys: ['Ctrl', 'PageUp'], desc: '放大页面' },
  { keys: ['Ctrl', 'PageDown'], desc: '缩小页面' },
  { keys: ['Ctrl', 'Alt', '0'], desc: '重置缩放' }
]

interface Props {
  visible?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
})

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})
</script>

<style scoped lang="scss">
.shortcut-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 0;
}

.shortcut-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.shortcut-keys {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 26px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: 500;
  color: var(--nuist-gray-900);
  background: var(--nuist-gray-200);
  border: 1px solid var(--nuist-gray-300);
  border-radius: 4px;
  white-space: nowrap;
}

.shortcut-desc {
  font-size: 13px;
  color: var(--nuist-gray-700);
  text-align: right;
}
</style>
