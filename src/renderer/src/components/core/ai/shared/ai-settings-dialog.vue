<template>
  <ElDrawer v-model="drawerVisible" title="AI 设置" size="420px" @close="handleClose">
    <div class="settings-body">
      <ElScrollbar class="settings-scroll">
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
          <input ref="fileInputRef" type="file" accept="image/*" style="display:none" @change="handleFileChange" />
        </div>

        <ElForm label-width="90px">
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
          <ElFormItem label="思考模式">
            <ElSwitch v-model="defaultThinking" />
          </ElFormItem>
          <ElFormItem label="温度">
            <ElSlider v-model="localTemperature" :min="0" :max="2" :step="0.1" />
          </ElFormItem>
          <ElFormItem label="历史轮数">
            <div class="number-with-hint">
              <ElInputNumber v-model="maxHistoryRounds" :min="0" :max="50" :step="1" />
              <span class="form-hint">0=全部</span>
            </div>
          </ElFormItem>
          <ElFormItem label="工具调用">
            <div class="tools-control">
              <ElSwitch v-model="toolsEnabled" />
              <div v-if="toolsEnabled" class="tools-list">
                <ElCheckboxGroup v-model="allowedTools">
                  <ElCheckbox v-for="tool in TOOL_LIST" :key="tool.name" :label="tool.name">
                    <NuistSvgIcon :icon="'ri:' + tool.icon + '-line'" :size="14" class="tool-icon" :class="tool.category" />
                    <span>{{ tool.label }}</span>
                  </ElCheckbox>
                </ElCheckboxGroup>
              </div>
            </div>
          </ElFormItem>
          <ElFormItem label="自定义提示">
            <ElInput v-model="customPrompt" type="textarea" :rows="3" placeholder="在系统提示后追加的自定义指令…" />
          </ElFormItem>
        </ElForm>
      </ElScrollbar>

      <div class="drawer-footer">
        <ElButton @click="drawerVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="uploading" @click="handleSave">保存</ElButton>
      </div>
    </div>
  </ElDrawer>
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

const drawerVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const form = reactive({ name: '', avatar: '' })
const avatarPreview = computed(() => form.avatar || aiDefaultAvatar)

const sortOrder = ref(store.sortOrder)
const toolsEnabled = ref(false)
const allowedTools = ref<string[]>([])
const defaultThinking = ref(false)
const localTemperature = ref(1)
const maxHistoryRounds = ref(0)
const customPrompt = ref('')

watch(drawerVisible, (val) => {
  if (val && props.contextType) {
    const settings = store.getContextSettings(props.contextType)
    form.name = settings.name
    form.avatar = settings.avatar
    sortOrder.value = store.sortOrder
    toolsEnabled.value = settings.toolsEnabled
    allowedTools.value = [...(settings.allowedTools || [])]
    defaultThinking.value = settings.defaultThinking
    localTemperature.value = settings.temperature ?? 1
    maxHistoryRounds.value = settings.maxHistoryRounds
    customPrompt.value = settings.customPrompt
  }
})

const triggerUpload = () => fileInputRef.value?.click()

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
      allowedTools: toolsEnabled.value ? allowedTools.value : [],
      defaultThinking: defaultThinking.value,
      temperature: localTemperature.value === 1 ? null : localTemperature.value,
      maxHistoryRounds: maxHistoryRounds.value,
      customPrompt: customPrompt.value
    })
  }
  store.setSortOrder(sortOrder.value)
  drawerVisible.value = false
}

const handleClose = () => { drawerVisible.value = false }
</script>

<style scoped lang="scss">
.settings-body {
  display: flex;
  flex-direction: column;
  height: 100%;

  .settings-scroll {
    flex: 1;
    padding: 0 20px 0 4px;

    :deep(.el-scrollbar__view) {
      display: flex;
      flex-direction: column;
      gap: 20px;
      padding: 4px 0;
    }
  }

  .settings-avatar {
    display: flex;
    justify-content: center;
  }

  .number-with-hint {
    display: flex;
    align-items: center;
    gap: 8px;

    .form-hint {
      font-size: 12px;
      color: var(--el-text-color-placeholder);
      white-space: nowrap;
    }
  }

  .tools-control {
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: 100%;

    .tools-list {
      width: 100%;
      padding: 10px 12px;
      background: var(--el-fill-color-lighter);
      border-radius: 8px;
      border: 1px solid var(--el-border-color-lighter);

      .el-checkbox-group {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .el-checkbox {
        margin-right: 0;
        height: 28px;
        :deep(.el-checkbox__label) {
          display: inline-flex;
          align-items: center;
          color: var(--el-text-color-secondary);
        }
        :deep(.el-checkbox__input.is-checked + .el-checkbox__label) {
          color: var(--el-text-color-secondary);
        }
      }

      .tool-icon {
        font-size: 16.8px;
        margin-right: 4px;
        color: var(--el-text-color-secondary);
      }
    }
  }

  .drawer-footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
}
</style>
