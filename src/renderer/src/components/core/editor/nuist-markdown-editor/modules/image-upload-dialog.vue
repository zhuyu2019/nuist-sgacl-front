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
                <img
                  :src="previewDisplayUrl"
                  alt="预览"
                  class="preview-image"
                  :style="previewImageStyle"
                />
                <div v-if="isUploading" class="upload-mask">
                  <ElIcon class="is-loading" :size="32"><Loading /></ElIcon>
                </div>
              </div>
            </div>
          </ElTabPane>
          <ElTabPane label="网络图片" name="url">
            <ElInput v-model="imageUrl" placeholder="请输入图片URL" clearable />
            <div v-if="imageUrl" class="url-preview">
              <img
                :src="imageDisplayUrl"
                alt="预览"
                class="preview-image"
                :style="previewImageStyle"
              />
            </div>
          </ElTabPane>
        </ElTabs>

        <div v-else class="edit-mode-panel">
          <div
            class="edit-preview"
            @mouseenter="showReplaceOverlay = true"
            @mouseleave="showReplaceOverlay = false"
          >
            <img
              :src="imageDisplayUrl"
              alt="预览"
              class="preview-image"
              :style="previewImageStyle"
            />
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
      <ElButton type="primary" @click="handleConfirm" :loading="isUploading"> 确定 </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { Loading } from '@element-plus/icons-vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import { uploadImage } from '@/api/upload'
import { getFullUrl } from '../utils/markdown-url'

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
const showReplaceOverlay = ref(false)
const showReplaceUrlInput = ref(false)
const replaceUrl = ref('')

const previewImageStyle = computed(() => {
  const style: Record<string, string> = {}
  if (imageWidth.value) {
    style.width = `${imageWidth.value}${widthUnit.value}`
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
    style += 'outline:1px solid #e5e7eb;outline-offset:-1px;border-radius:8px;'
  }
  if (align === 'center') {
    style += 'display:block;margin:0 auto;'
  } else if (align === 'right') {
    style += 'display:block;margin-left:auto;'
  } else {
    style += ''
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
</script>

<style scoped lang="scss">
@use '../styles/image-upload-dialog.scss';
</style>
