<template>
  <ElDialog v-model="dialogVisible" title="AI 设置" width="420px" @close="handleClose">
    <div class="settings-layout">
      <div class="settings-avatar">
        <div class="relative w-[72px] h-[72px]">
          <ElAvatar :size="72" :src="avatarPreview" class="cursor-pointer rounded-full" @click="triggerUpload" />
          <div
            class="absolute bottom-0 right-0 w-6 h-6 bg-primary rounded-full flex items-center justify-center cursor-pointer"
            @click="triggerUpload"
          >
            <NuistSvgIcon icon="ri:camera-line" class="text-white text-xs" />
          </div>
        </div>
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          style="display:none"
          @change="handleFileChange"
        />
      </div>
      <div class="settings-fields">
        <ElForm label-width="75px">
          <ElFormItem label="AI 名称">
            <ElInput v-model="form.name" placeholder="AI 助手" />
          </ElFormItem>
          <ElFormItem label="排序方式">
            <ElSelect v-model="sortOrder" style="width:100%">
              <ElOption value="time-desc" label="时间倒序" />
              <ElOption value="time-asc" label="时间正序" />
              <ElOption value="title" label="按标题" />
            </ElSelect>
          </ElFormItem>
          <ElFormItem label=" " class="tools-item">
            <div class="tools-control">
              <label class="tools-header">
                <ElSwitch v-model="toolsEnabled" />
                <span>工具调用</span>
              </label>
              <div v-if="toolsEnabled" class="tools-list">
                <ElCheckboxGroup v-model="allowedTools">
                  <ElCheckbox
                    v-for="tool in TOOL_LIST"
                    :key="tool.name"
                    :label="tool.name"
                  >
                    <NuistSvgIcon :icon="'ri:' + tool.icon + '-line'" :size="14" class="tool-icon" :class="tool.category" />
                    <span>{{ tool.label }}</span>
                  </ElCheckbox>
                </ElCheckboxGroup>
              </div>
            </div>
          </ElFormItem>
        </ElForm>
      </div>
    </div>
    <template #footer>
      <ElButton @click="dialogVisible = false">取消</ElButton>
      <ElButton type="primary" :loading="uploading" @click="handleSave">保存</ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import { uploadImage } from '@/api/upload'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import aiDefaultAvatar from '@/assets/images/avatar/avatar10.webp'

defineOptions({ name: 'AiSettingsDialog' })

const TOOL_LIST = [
  { name: 'note_operation', label: '笔记操作', icon: 'file-text', category: 'notebook' },
  { name: 'get_current_datetime', label: '获取时间', icon: 'time', category: 'utility' },
  { name: 'fetch_webpage', label: '获取网页', icon: 'global', category: 'utility' }
]

const props = defineProps<{
  visible: boolean
  contextType?: string
}>()

const emit = defineEmits<{
  'update:visible': [val: boolean]
}>()

const store = useAiSettingsStore()
const fileInputRef = ref<HTMLInputElement>()
const uploading = ref(false)

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const form = reactive({
  name: '',
  avatar: ''
})

const avatarPreview = computed(() => form.avatar || aiDefaultAvatar)

const sortOrder = ref(store.sortOrder)
const toolsEnabled = ref(false)
const allowedTools = ref<string[]>([])

watch(dialogVisible, (val) => {
  if (val && props.contextType) {
    const settings = store.getContextSettings(props.contextType)
    form.name = settings.name
    form.avatar = settings.avatar
    sortOrder.value = store.sortOrder
    toolsEnabled.value = settings.toolsEnabled
    allowedTools.value = [...(settings.allowedTools || [])]
  }
})

const triggerUpload = () => {
  fileInputRef.value?.click()
}

const handleFileChange = async (e: Event) => {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  uploading.value = true
  try {
    const res = await uploadImage(file, 'avatar')
    form.avatar = res.url
  } catch (error) {
    console.error('上传头像失败:', error)
    ElMessage.error('上传头像失败')
  } finally {
    uploading.value = false
    input.value = ''
  }
}

const handleSave = () => {
  if (props.contextType) {
    store.updateContextSettings(props.contextType, {
      name: form.name,
      avatar: form.avatar,
      toolsEnabled: toolsEnabled.value,
      allowedTools: toolsEnabled.value ? allowedTools.value : []
    })
  }
  store.setSortOrder(sortOrder.value)
  dialogVisible.value = false
}

const handleClose = () => {
  dialogVisible.value = false
}
</script>

<style scoped lang="scss">
.settings-layout {
  display: flex;
  gap: 24px;
  align-items: flex-start;

  .settings-avatar {
    flex-shrink: 0;
    padding-top: 4px;
  }

  .settings-fields {
    flex: 1;
    min-width: 0;

    :deep(.tools-item) {
      .el-form-item__label { display: none; }
      .el-form-item__content { margin-left: 0 !important; }
    }

    .tools-control {
      display: flex;
      flex-direction: column;
      gap: 0;

      .tools-header {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: var(--el-text-color-primary);
        cursor: pointer;
        user-select: none;
        padding: 2px 0;
      }

      .tools-list {
        margin-top: 10px;
        padding: 10px 12px;
        background: var(--el-fill-color-lighter);
        border-radius: 8px;
        border: 1px solid var(--el-border-color-lighter);

        .el-checkbox-group {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .el-checkbox { margin-right: 0; height: 28px; }

        .tool-icon {
          vertical-align: middle;
          margin-right: 4px;

          &.notebook { color: #409eff; }
          &.utility { color: #909399; }
          &.paper { color: #67c23a; }
          &.other { color: #e6a23c; }
        }
      }
    }
  }
}
</style>
