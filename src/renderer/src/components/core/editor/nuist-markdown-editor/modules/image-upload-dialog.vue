<template>
  <ElDialog
    v-model="visible"
    :title="isEditMode ? '编辑图片' : '插入图片'"
    width="800px"
    align-center
    :close-on-click-modal="false"
  >
    <div class="dialog-content">
      <div class="left-panel">
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          style="display: none"
          @change="handleFileSelect"
        />
        <ElTabs v-if="!isEditMode" v-model="activeTab" class="upload-tabs">
          <ElTabPane label="上传图片" name="upload">
            <div
              class="upload-area"
              :class="{ 'is-dragover': isDragover }"
              @dragover.prevent="isDragover = true"
              @dragleave.prevent="isDragover = false"
              @drop.prevent="handleDrop"
            >
              <div v-if="!previewUrl" class="upload-placeholder" @click="triggerFileInput">
                <NuistSvgIcon icon="ri:image-add-line" :size="40" />
                <p>点击或拖拽图片上传</p>
              </div>
              <div v-else class="preview-container" @click.stop="triggerFileInput">
                <div class="document-preview">
                  <div class="document-preview-header">
                    <span>文档宽度预览</span>
                    <span>{{ previewSizeHint }}</span>
                  </div>
                  <div class="document-preview-page">
                    <img
                      :src="previewDisplayUrl"
                      alt="预览"
                      class="preview-image"
                      :style="previewImageStyle"
                    />
                  </div>
                </div>
                <div v-if="isUploading" class="upload-mask">
                  <ElIcon class="is-loading" :size="32"><Loading /></ElIcon>
                </div>
              </div>
            </div>
          </ElTabPane>
          <ElTabPane label="网络图片" name="url">
            <ElInput v-model="imageUrl" placeholder="请输入图片URL" clearable />
            <div v-if="imageUrl" class="url-preview">
              <div class="document-preview">
                <div class="document-preview-header">
                  <span>文档宽度预览</span>
                  <span>{{ previewSizeHint }}</span>
                </div>
                <div class="document-preview-page">
                  <img
                    :src="imageDisplayUrl"
                    alt="预览"
                    class="preview-image"
                    :style="previewImageStyle"
                  />
                </div>
              </div>
            </div>
          </ElTabPane>
        </ElTabs>

        <div v-else class="edit-mode-panel">
          <div
            class="edit-preview"
            @mouseenter="showReplaceOverlay = true"
            @mouseleave="showReplaceOverlay = false"
          >
            <div class="document-preview">
              <div class="document-preview-header">
                <span>文档宽度预览</span>
                <span>{{ previewSizeHint }}</span>
              </div>
              <div class="document-preview-page">
                <img
                  :src="imageDisplayUrl"
                  alt="预览"
                  class="preview-image"
                  :style="previewImageStyle"
                />
              </div>
            </div>
            <div v-if="showReplaceOverlay" class="replace-overlay">
              <div class="replace-title">更换图片</div>
              <div class="replace-actions">
                <button class="overlay-btn" @click.stop="triggerFileInput">
                  <NuistSvgIcon icon="ri:upload-2-line" />
                  本地上传
                </button>
                <button class="overlay-btn" @click.stop="showReplaceUrlInput = true">
                  <NuistSvgIcon icon="ri:link" />
                  网络图片
                </button>
              </div>
            </div>
          </div>
          <div v-if="showReplaceUrlInput" class="replace-url-input">
            <ElInput v-model="replaceUrl" placeholder="请输入图片URL" clearable size="small">
              <template #append>
                <ElButton size="small" @click="handleUrlReplace">确定</ElButton>
              </template>
            </ElInput>
          </div>
        </div>
      </div>

      <div class="right-panel">
        <ElForm label-position="left" label-width="80px" class="settings-form">
          <ElFormItem label="图片描述">
            <ElInput v-model="imageAlt" placeholder="图片替代文本" clearable />
          </ElFormItem>
          <ElFormItem label="宽度">
            <div class="width-input">
              <ElInputNumber
                v-model="imageWidth"
                :min="0"
                :max="widthMax"
                :step="widthStep"
                placeholder="自动"
              />
              <ElSelect v-model="widthUnit" style="width: 75px">
                <ElOption label="px" value="px" />
                <ElOption label="%" value="%" />
              </ElSelect>
            </div>
          </ElFormItem>
          <ElFormItem label="对齐方式">
            <ElRadioGroup v-model="imageAlign" class="align-group">
              <ElRadioButton value="left">
                <NuistSvgIcon icon="ri:align-left" />
              </ElRadioButton>
              <ElRadioButton value="center">
                <NuistSvgIcon icon="ri:align-center" />
              </ElRadioButton>
              <ElRadioButton value="right">
                <NuistSvgIcon icon="ri:align-right" />
              </ElRadioButton>
            </ElRadioGroup>
          </ElFormItem>
          <ElFormItem label="边框">
            <ElSwitch v-model="imageBorder" />
          </ElFormItem>
        </ElForm>
      </div>
    </div>

    <template #footer>
      <ElButton @click="visible = false">取消</ElButton>
      <ElButton type="primary" @click="handleConfirm" :loading="isUploading"> 确定 </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { Loading } from '@element-plus/icons-vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import { uploadImage } from '@/api/upload'
import { getFullUrl } from '../utils/markdown-url'
import {
  generateImageMarkdownOrHtml,
  getPreviewWidthPercent,
  getSafeDocumentPreviewWidth
} from '../utils/image-render'

interface EditImageInfo {
  url: string
  alt: string
  width?: number
  widthUnit?: 'px' | '%'
  align?: 'left' | 'center' | 'right'
  border?: boolean
  rawText: string
}

interface Props {
  visible?: boolean
  editImage?: EditImageInfo | null
  documentWidth?: number
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  editImage: null,
  documentWidth: undefined
})

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'insert', html: string): void
  (e: 'update', rawText: string, newHtml: string): void
}>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const activeTab = ref('upload')
const fileInputRef = ref<HTMLInputElement>()
const isDragover = ref(false)
const isUploading = ref(false)

const previewUrl = ref('')

const imageUrl = ref('')
const imageAlt = ref('')
const imageWidth = ref<number | undefined>(undefined)
const widthUnit = ref<'px' | '%'>('px')
const imageAlign = ref<'left' | 'center' | 'right'>('left')
const imageBorder = ref(false)
const showReplaceOverlay = ref(false)
const showReplaceUrlInput = ref(false)
const replaceUrl = ref('')
let localPreviewObjectUrl: string | null = null

const widthMax = computed(() => (widthUnit.value === '%' ? 100 : 2000))
const widthStep = computed(() => (widthUnit.value === '%' ? 5 : 50))
const documentPreviewWidth = computed(() => getSafeDocumentPreviewWidth(props.documentWidth))

const revokeLocalPreviewUrl = (): void => {
  if (!localPreviewObjectUrl) return
  URL.revokeObjectURL(localPreviewObjectUrl)
  localPreviewObjectUrl = null
}

const previewWidthPercent = computed(() => {
  return getPreviewWidthPercent(imageWidth.value, widthUnit.value, documentPreviewWidth.value)
})

const previewSizeHint = computed(() => {
  if (!imageWidth.value || !previewWidthPercent.value) {
    return `自动宽度，按 ${documentPreviewWidth.value}px 正文模拟`
  }

  if (widthUnit.value === '%') {
    return `${imageWidth.value}% 文档宽度`
  }

  return `${imageWidth.value}px，约 ${Math.round(previewWidthPercent.value)}% 文档宽度`
})

const previewImageStyle = computed(() => {
  const style: Record<string, string> = {}
  if (previewWidthPercent.value !== undefined) {
    style.width = `${previewWidthPercent.value}%`
  }
  if (imageBorder.value) {
    style.outline = '1px solid var(--nuist-gray-300)'
    style.borderRadius = '8px'
  }
  style.display = 'block'
  if (imageAlign.value === 'center') {
    style.margin = '0 auto'
  } else if (imageAlign.value === 'right') {
    style.marginLeft = 'auto'
  } else {
    style.marginRight = 'auto'
  }
  return style
})

const isEditMode = computed(() => !!props.editImage)

const previewDisplayUrl = computed(() => {
  if (previewUrl.value) {
    return previewUrl.value.startsWith('blob:') ? previewUrl.value : getFullUrl(previewUrl.value)
  }
  return ''
})

const imageDisplayUrl = computed(() => getFullUrl(imageUrl.value))

watch(
  () => props.editImage,
  (info) => {
    if (info) {
      imageUrl.value = info.url
      imageAlt.value = info.alt
      imageWidth.value = info.width
      widthUnit.value = info.widthUnit || 'px'
      imageAlign.value = info.align || 'left'
      imageBorder.value = info.border ?? false
      activeTab.value = 'url'
      previewUrl.value = info.url
    }
  },
  { immediate: true }
)

const triggerFileInput = () => {
  fileInputRef.value?.click()
}

const handleUrlReplace = () => {
  if (!replaceUrl.value.trim()) {
    ElMessage.warning('请输入图片URL')
    return
  }
  imageUrl.value = replaceUrl.value.trim()
  showReplaceUrlInput.value = false
  replaceUrl.value = ''
  ElMessage.success('已更换为网络图片')
}

const handleFileSelect = (e: Event) => {
  const target = e.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    selectFile(file)
  }
}

const handleDrop = (e: DragEvent) => {
  isDragover.value = false
  const file = e.dataTransfer?.files[0]
  if (file && file.type.startsWith('image/')) {
    selectFile(file)
  }
}

const selectFile = async (file: File) => {
  revokeLocalPreviewUrl()
  localPreviewObjectUrl = URL.createObjectURL(file)
  previewUrl.value = localPreviewObjectUrl
  imageAlt.value = file.name.replace(/\.[^/.]+$/, '')

  isUploading.value = true
  try {
    const res = await uploadImage(file, 'file')
    if (res.url) {
      const baseUrl =
        import.meta.env.VITE_API_PROXY_URL ||
        import.meta.env.VITE_API_URL ||
        'http://47.117.90.125:8090'
      const fullUrl = res.url.startsWith('http') ? res.url : `${baseUrl}${res.url}`
      imageUrl.value = res.url
      previewUrl.value = fullUrl
      revokeLocalPreviewUrl()
      ElMessage.success('上传成功')
    }
  } catch {
    ElMessage.error('上传图片失败')
    revokeLocalPreviewUrl()
    previewUrl.value = ''
  } finally {
    isUploading.value = false
  }
}

const generateImageHtml = (url: string, alt: string): string => {
  return generateImageMarkdownOrHtml(url, alt, {
    width: imageWidth.value,
    widthUnit: widthUnit.value,
    align: imageAlign.value,
    border: imageBorder.value
  })
}

const handleConfirm = async () => {
  let finalUrl = ''

  if (activeTab.value === 'url') {
    if (!imageUrl.value.trim()) {
      ElMessage.warning('请输入图片地址')
      return
    }
    finalUrl = imageUrl.value.trim()
  } else {
    if (!imageUrl.value) {
      ElMessage.warning('请先上传图片')
      return
    }
    finalUrl = imageUrl.value
  }

  if (finalUrl) {
    const html = generateImageHtml(finalUrl, imageAlt.value.trim())

    if (isEditMode.value) {
      emit('update', props.editImage?.rawText || '', html)
    } else {
      emit('insert', html)
    }

    resetState()
    visible.value = false
  }
}

const resetState = () => {
  revokeLocalPreviewUrl()
  previewUrl.value = ''
  imageUrl.value = ''
  imageAlt.value = ''
  imageWidth.value = undefined
  widthUnit.value = 'px'
  imageAlign.value = 'left'
  imageBorder.value = false
  activeTab.value = 'upload'
  showReplaceOverlay.value = false
  showReplaceUrlInput.value = false
  replaceUrl.value = ''
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

watch(visible, (val) => {
  if (!val) {
    resetState()
  }
})

watch(widthUnit, () => {
  if (imageWidth.value && imageWidth.value > widthMax.value) {
    imageWidth.value = widthMax.value
  }
})

onBeforeUnmount(() => {
  revokeLocalPreviewUrl()
})
</script>

<style scoped lang="scss">
@use '../styles/image-upload-dialog.scss';
</style>
