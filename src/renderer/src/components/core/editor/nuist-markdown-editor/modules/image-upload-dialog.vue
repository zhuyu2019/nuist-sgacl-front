<template>
  <ElDialog
    v-model="visible"
    :title="isEditMode ? '编辑图片' : '插入图片'"
    width="700px"
    align-center
    :close-on-click-modal="false"
  >
    <div class="dialog-content">
      <div class="left-panel">
        <ElTabs v-model="activeTab" v-if="!isEditMode" class="upload-tabs">
          <ElTabPane label="上传图片" name="upload">
            <div
              class="upload-area"
              :class="{ 'is-dragover': isDragover }"
              @click="triggerFileInput"
              @dragover.prevent="isDragover = true"
              @dragleave.prevent="isDragover = false"
              @drop.prevent="handleDrop"
            >
              <input
                ref="fileInputRef"
                type="file"
                accept="image/*"
                style="display: none"
                @change="handleFileSelect"
              />
              <div v-if="!previewUrl" class="upload-placeholder">
                <NuistSvgIcon icon="ri:image-add-line" :size="40" />
                <p>点击或拖拽图片上传</p>
              </div>
              <div v-else class="preview-container" @click.stop>
                <img :src="previewDisplayUrl" alt="预览" class="preview-image" />
                <div v-if="isUploading" class="upload-mask">
                  <ElIcon class="is-loading" :size="32"><Loading /></ElIcon>
                </div>
              </div>
            </div>
          </ElTabPane>
          <ElTabPane label="网络图片" name="url">
            <ElInput
              v-model="imageUrl"
              placeholder="请输入图片URL"
              clearable
            />
            <div v-if="imageUrl" class="url-preview">
              <img :src="imageDisplayUrl" alt="预览" class="preview-image" />
            </div>
          </ElTabPane>
        </ElTabs>

        <div v-else class="edit-preview">
          <img :src="imageDisplayUrl" alt="预览" class="preview-image" />
        </div>
      </div>

      <div class="right-panel">
        <ElForm label-position="top" class="settings-form">
          <ElFormItem label="图片描述">
            <ElInput
              v-model="imageAlt"
              placeholder="图片替代文本"
              clearable
            />
          </ElFormItem>
          <ElFormItem label="宽度">
            <div class="width-input">
              <ElInputNumber
                v-model="imageWidth"
                :min="0"
                :max="2000"
                :step="50"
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
      <ElButton type="primary" @click="handleConfirm" :loading="isUploading">
        确定
      </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { Loading } from '@element-plus/icons-vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import { uploadImage } from '@/api/upload'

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
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  editImage: null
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

const isEditMode = computed(() => !!props.editImage)

const getPreviewUrl = (url: string) => {
  if (!url) return ''
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:')) {
    return url
  }
  const baseUrl = import.meta.env.VITE_API_PROXY_URL || 'http://localhost:8080'
  return `${baseUrl}${url}`
}

const previewDisplayUrl = computed(() => {
  if (previewUrl.value) {
    return previewUrl.value.startsWith('blob:') ? previewUrl.value : getPreviewUrl(previewUrl.value)
  }
  return ''
})

const imageDisplayUrl = computed(() => getPreviewUrl(imageUrl.value))

watch(() => props.editImage, (info) => {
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
}, { immediate: true })

const triggerFileInput = () => {
  fileInputRef.value?.click()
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
  previewUrl.value = URL.createObjectURL(file)
  imageAlt.value = file.name.replace(/\.[^/.]+$/, '')
  
  isUploading.value = true
  try {
    const res = await uploadImage(file, 'file')
    if (res.url) {
      const baseUrl = import.meta.env.VITE_API_PROXY_URL || 'http://localhost:8080'
      const fullUrl = res.url.startsWith('http') ? res.url : `${baseUrl}${res.url}`
      imageUrl.value = res.url
      previewUrl.value = fullUrl
      console.log('上传成功，预览URL:', fullUrl)
      ElMessage.success('上传成功')
    }
  } catch (error) {
    console.error('上传图片失败:', error)
    ElMessage.error('上传图片失败')
    previewUrl.value = ''
  } finally {
    isUploading.value = false
  }
}

const generateImageHtml = (url: string, alt: string): string => {
  const width = imageWidth.value ? `${imageWidth.value}${widthUnit.value}` : ''
  const align = imageAlign.value

  if (!width && align === 'left' && !imageBorder.value) {
    return `![${alt}](${url})`
  }

  let style = ''
  if (width) {
    style += `width:${width};`
  }
  if (imageBorder.value) {
    style += 'border:1px solid #e5e7eb;border-radius:8px;'
  }
  if (align === 'center') {
    style += 'display:block;margin:0 auto 12px;'
  } else if (align === 'right') {
    style += 'display:block;margin-left:auto;margin-bottom:12px;'
  } else {
    style += 'margin-bottom:12px;'
  }

  return `<img src="${url}" alt="${alt}" style="${style}">`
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
    
    if (isEditMode.value && props.editImage?.rawText) {
      emit('update', props.editImage.rawText, html)
    } else {
      emit('insert', html)
    }
    
    resetState()
    visible.value = false
  }
}

const resetState = () => {
  previewUrl.value = ''
  imageUrl.value = ''
  imageAlt.value = ''
  imageWidth.value = undefined
  widthUnit.value = 'px'
  imageAlign.value = 'left'
  imageBorder.value = false
  activeTab.value = 'upload'
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

watch(visible, (val) => {
  if (!val) {
    resetState()
  }
})
</script>

<style scoped lang="scss">
.dialog-content {
  display: flex;
  gap: 24px;
}

.left-panel {
  width: 320px;
  flex-shrink: 0;
}

.right-panel {
  flex: 1;
  min-width: 0;
}

.upload-tabs {
  :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }
}

.upload-area {
  border: 2px dashed var(--nuist-gray-300);
  border-radius: 8px;
  padding: 24px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;

  &:hover,
  &.is-dragover {
    border-color: var(--el-color-primary);
    background: rgba(64, 158, 255, 0.05);
  }
}

.upload-placeholder {
  color: var(--nuist-gray-500);

  p {
    margin: 8px 0 0;
    font-size: 13px;
  }
}

.preview-container {
  position: relative;
  width: 100%;

  .preview-image {
    max-width: 100%;
    max-height: 200px;
    cursor: pointer;
  }

  .upload-mask {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(255, 255, 255, 0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 4px;
  }
}

.url-preview {
  margin-top: 12px;
  text-align: center;

  .preview-image {
    max-width: 100%;
    max-height: 150px;
    cursor: pointer;
  }
}

.edit-preview {
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  padding: 16px;
  text-align: center;
  background: var(--nuist-gray-50);
  min-height: 220px;
  display: flex;
  align-items: center;
  justify-content: center;

  .preview-image {
    max-width: 100%;
    max-height: 200px;
    cursor: pointer;
  }
}

.settings-form {
  .width-input {
    display: flex;
    gap: 8px;

    :deep(.el-input-number) {
      flex: 1;
    }
  }

  .align-group {
    display: flex;
    width: 100%;

    :deep(.el-radio-button) {
      flex: 1;
    }

    :deep(.el-radio-button__inner) {
      width: 100%;
      padding: 8px;
    }
  }
}

:global(.dark) {
  .upload-area {
    border-color: var(--nuist-gray-600);

    &:hover,
    &.is-dragover {
      background: rgba(64, 158, 255, 0.1);
    }
  }

  .upload-mask {
    background: rgba(0, 0, 0, 0.8);
  }

  .edit-preview {
    background: var(--nuist-gray-800);
    border-color: var(--nuist-gray-700);
  }
}
</style>
