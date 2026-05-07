<template>
  <div class="preview-container" :class="{ 'read-mode': isReadMode }">
    <ElScrollbar ref="scrollbarRef" class="preview-scrollbar">
      <div class="preview-inner" style="padding: 30px 24px 20px">
        <div
          ref="previewRef"
          class="markstream-vue"
          :class="{ dark: isDark }"
          :data-theme="isDark ? 'dark' : 'light'"
          @click="handleClick"
        >
          <MarkdownRender
            v-if="content"
            :content="content"
            custom-id="editor"
          />
          <div v-else class="empty-placeholder">
            <ElIcon :size="48"><Document /></ElIcon>
            <span class="placeholder-text">开始编写你的文档...</span>
          </div>
        </div>
      </div>
    </ElScrollbar>

    <ElImageViewer
      v-if="showImageViewer"
      :url-list="[previewImageSrc]"
      @close="showImageViewer = false"
      teleported
    />
  </div>
</template>

<script setup lang="ts">
import { ElImageViewer } from 'element-plus'
import { Document } from '@element-plus/icons-vue'
import MarkdownRender, { setCustomComponents, MarkdownCodeBlockNode } from 'markstream-vue'
import 'markstream-vue/index.css'
import 'katex/dist/katex.min.css'

import { usePreviewImage } from '../hooks/usePreviewImage'
import { useSettingStore } from '@/store/modules/setting'
import { storeToRefs } from 'pinia'

const { isDark } = storeToRefs(useSettingStore())

setCustomComponents('editor', {
  code_block: MarkdownCodeBlockNode
})

interface ImageInfo {
  url: string
  alt: string
  width?: number
  widthUnit?: 'px' | '%'
  align?: 'left' | 'center' | 'right'
  border?: boolean
  rawText: string
}

interface Props {
  content?: string
  isReadMode?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  content: '',
  isReadMode: false
})

const emit = defineEmits<{
  (e: 'edit-image', info: ImageInfo): void
  (e: 'delete-image', rawText: string): void
  (e: 'scroll', scrollTop: number, scrollHeight: number): void
}>()

const previewRef = ref<HTMLElement>()
const scrollbarRef = ref<any>(null)

const isReadMode = computed(() => props.isReadMode)
const contentRef = computed(() => props.content)

const { showImageViewer, previewImageSrc, handleClick, handleMouseOver, handleMouseOut } = usePreviewImage(isReadMode, contentRef, emit)

const handleScroll = () => {
  const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
  if (wrap) {
    const maxScroll = wrap.scrollHeight - wrap.clientHeight
    emit('scroll', wrap.scrollTop, maxScroll)
  }
}

const setScrollRatio = (ratio: number) => {
  const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
  if (wrap) {
    const maxScroll = wrap.scrollHeight - wrap.clientHeight
    if (maxScroll > 0) {
      wrap.scrollTop = ratio * maxScroll
    }
  }
}

onMounted(() => {
  nextTick(() => {
    const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
    if (wrap) {
      wrap.addEventListener('scroll', handleScroll)
    }
  })

  if (previewRef.value) {
    previewRef.value.addEventListener('mouseover', handleMouseOver)
    previewRef.value.addEventListener('mouseout', handleMouseOut)
  }
})

onUnmounted(() => {
  const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
  if (wrap) {
    wrap.removeEventListener('scroll', handleScroll)
  }

  if (previewRef.value) {
    previewRef.value.removeEventListener('mouseover', handleMouseOver)
    previewRef.value.removeEventListener('mouseout', handleMouseOut)
  }
})

const scrollToHeading = (heading: { text: string }) => {
  const wrap = scrollbarRef.value?.$refs.wrapRef as HTMLElement | undefined
  if (!wrap) return
  const allHeadings = wrap.querySelectorAll('h1, h2, h3, h4, h5, h6')
  for (const h of allHeadings) {
    if (h.textContent?.trim() === heading.text.trim()) {
      h.scrollIntoView({ behavior: 'smooth', block: 'start' })
      break
    }
  }
}

defineExpose({ setScrollRatio, scrollToHeading })
</script>

<style scoped lang="scss">
.preview-container {
  height: 100%;
  background: var(--default-box-color);
  position: relative;

  &:not(.read-mode) {
    :deep(img) {
      cursor: pointer;

      &:hover {
        outline: 3px solid var(--el-color-primary);
        outline-offset: -3px;
      }
    }
  }
}

.preview-scrollbar {
  height: 100%;
}

.preview-inner {
  min-height: 100%;
}

.markstream-vue {
  background: transparent;
  box-shadow: none !important;
}

:deep(.img-wrapper) {
  position: relative;
}

:deep(.img-delete-btn) {
  position: absolute;
  top: 8px;
  right: 8px;
  background: rgba(0, 0, 0, 0.6);
  color: #fff;
  width: 28px;
  height: 28px;
  border-radius: 4px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition:
    opacity 0.2s,
    background 0.2s;

  &:hover {
    background: var(--el-color-danger);
  }
}

:deep(.img-wrapper:hover .img-delete-btn) {
  opacity: 1;
}

.empty-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  color: var(--el-text-color-placeholder);

  .placeholder-text {
    margin-top: 16px;
    font-size: 14px;
  }
}
</style>
