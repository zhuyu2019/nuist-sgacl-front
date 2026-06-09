<template>
  <ElDialog v-model="visible" title="编辑器帮助" width="620px" align-center>
    <ElScrollbar height="64vh" class="help-scrollbar">
      <div class="help-content">
        <div v-for="group in shortcutGroups" :key="group.title" class="help-section">
          <h4 class="section-title">{{ group.title }}</h4>
          <div class="shortcut-list">
            <div v-for="item in group.shortcuts" :key="item.keys" class="shortcut-item">
              <span class="shortcut-keys">
                <kbd v-for="key in item.keys.split('+')" :key="key">{{ key }}</kbd>
              </span>
              <span class="shortcut-desc">{{ item.desc }}</span>
            </div>
          </div>
        </div>

        <div class="help-section">
          <h4 class="section-title">常用功能</h4>
          <div class="feature-list">
            <div v-for="item in featureTips" :key="item.title" class="feature-item">
              <span class="feature-title">{{ item.title }}</span>
              <span class="feature-desc">{{ item.desc }}</span>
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

const featureTips = [
  {
    title: '表格快捷编辑',
    desc: '鼠标悬停表格单元格后，边缘的 + 可快速在右侧新增列或下方新增行，省略号可删除行列、切换表头。'
  },
  {
    title: '行列高亮',
    desc: '悬停表格时会同时高亮当前行和当前列，方便在宽表格里定位单元格。'
  },
  {
    title: '图片宽度预览',
    desc: '插入或编辑图片时，预览会按当前编辑器正文真实宽度换算 px/%，更接近文档里的最终效果。'
  },
  {
    title: '公式编辑',
    desc: '工具栏公式按钮可插入行内/块级 LaTeX 公式，双击已有公式可重新编辑。'
  },
  {
    title: '源码模式',
    desc: '点击“显示 Markdown 源文”可直接编辑源码，富文本与源码之间会自动同步。'
  }
]

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})
</script>

<style scoped lang="scss">
@use '../styles/help-dialog.scss';
</style>
