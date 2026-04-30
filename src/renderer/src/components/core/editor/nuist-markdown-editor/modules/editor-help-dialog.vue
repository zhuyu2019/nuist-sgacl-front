<template>
  <ElDialog v-model="visible" title="快捷键帮助" width="520px" align-center>
    <ElScrollbar height="60vh" class="help-scrollbar">
      <div class="help-content">
        <div class="help-section">
          <h4 class="section-title">文本格式</h4>
          <div class="shortcut-list">
            <div v-for="item in formatShortcuts" :key="item.keys" class="shortcut-item">
              <span class="shortcut-keys">
                <kbd v-for="key in item.keys.split('+')" :key="key">{{ key }}</kbd>
              </span>
              <span class="shortcut-desc">{{ item.desc }}</span>
            </div>
          </div>
        </div>

        <div class="help-section">
          <h4 class="section-title">标题</h4>
          <div class="shortcut-list">
            <div v-for="item in headingShortcuts" :key="item.keys" class="shortcut-item">
              <span class="shortcut-keys">
                <kbd v-for="key in item.keys.split('+')" :key="key">{{ key }}</kbd>
              </span>
              <span class="shortcut-desc">{{ item.desc }}</span>
            </div>
          </div>
        </div>

        <div class="help-section">
          <h4 class="section-title">列表与引用</h4>
          <div class="shortcut-list">
            <div v-for="item in listShortcuts" :key="item.keys" class="shortcut-item">
              <span class="shortcut-keys">
                <kbd v-for="key in item.keys.split('+')" :key="key">{{ key }}</kbd>
              </span>
              <span class="shortcut-desc">{{ item.desc }}</span>
            </div>
          </div>
        </div>

        <div class="help-section">
          <h4 class="section-title">插入元素</h4>
          <div class="shortcut-list">
            <div v-for="item in insertShortcuts" :key="item.keys" class="shortcut-item">
              <span class="shortcut-keys">
                <kbd v-for="key in item.keys.split('+')" :key="key">{{ key }}</kbd>
              </span>
              <span class="shortcut-desc">{{ item.desc }}</span>
            </div>
          </div>
        </div>

        <div class="help-section">
          <h4 class="section-title">其他</h4>
          <div class="shortcut-list">
            <div v-for="item in otherShortcuts" :key="item.keys" class="shortcut-item">
              <span class="shortcut-keys">
                <kbd v-for="key in item.keys.split('+')" :key="key">{{ key }}</kbd>
              </span>
              <span class="shortcut-desc">{{ item.desc }}</span>
            </div>
          </div>
        </div>
      </div>
    </ElScrollbar>

    <template #footer>
      <ElButton type="primary" @click="visible = false">知道了</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { shortcutGroups } from '../constants/editor-shortcuts'

interface Props {
  visible?: boolean
}

interface Emits {
  (e: 'update:visible', val: boolean): void
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
})

const emit = defineEmits<Emits>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

</script>

<style scoped lang="scss">
@use '../styles/help-dialog.scss';
</style>
