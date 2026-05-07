<template>
  <ElDrawer v-model="drawerVisible" title="AI 设置" size="520px" @close="handleClose">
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

        <ElForm label-width="110px">
          <ElFormItem label="AI 名称">
            <ElInput v-model="form.name" placeholder="AI 助手" />
          </ElFormItem>
          <ElFormItem label="会话排序">
            <ElSelect v-model="sortOrder" style="width:100%" teleported>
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
              <ElInputNumber v-model="maxHistoryRounds" :min="0" :max="50" :step="1" placeholder="0" />
              <span class="form-hint">0=全部</span>
            </div>
          </ElFormItem>

          <ElFormItem label="子 Agent">
            <ElSwitch v-model="agentEnabled" />
          </ElFormItem>
          <div v-if="agentEnabled" class="tools-list agent-config-list">
            <div v-for="agent in agentList" :key="agent.name" class="agent-config-row">
              <label class="agent-config-check">
                <ElCheckbox
                  :checked="enabledAgents.includes(agent.name)"
                  @change="toggleAgent(agent.name)"
                >
                  <NuistSvgIcon :icon="'ri:' + agent.icon + '-line'" :size="14" class="tool-icon" />
                  <span>{{ agent.label }}</span>
                </ElCheckbox>
              </label>
              <ElSelect
                v-model="agentKeysMap[agent.name]"
                placeholder="默认主 Key"
                clearable
                style="width:240px"
                teleported
              >
                <ElOption value="" label="默认主 Key" />
                <ElOption
                  v-for="key in availableKeys"
                  :key="key.id"
                  :value="key.id"
                  :label="key.providerName + ' - ' + key.model"
                />
              </ElSelect>
            </div>
          </div>

          <ElFormItem label="工具调用">
            <ElSwitch v-model="toolsEnabled" />
          </ElFormItem>
          <div v-if="toolsEnabled" class="tools-list">
            <div class="tool-group">
              <div class="tool-group-label">主 Agent 工具列表</div>
              <div class="agent-tools-area">
                <ElCheckboxGroup v-model="allowedTools">
                  <ElCheckbox v-for="tool in mainTools" :key="tool.name" :value="tool.name">
                    <NuistSvgIcon :icon="'ri:' + tool.icon + '-line'" :size="14" class="tool-icon" :class="tool.category" />
                    <span>{{ tool.label }}</span>
                  </ElCheckbox>
                </ElCheckboxGroup>
              </div>
            </div>
            <div v-if="agentEnabled && enabledAgents.length" class="tool-group">
              <div class="tool-group-label">子 Agent 工具</div>
              <ElSelect v-model="selectedAgentView" style="width:100%; margin-bottom:8px" teleported>
                <ElOption
                  v-for="agent in enabledAgentList"
                  :key="agent.name"
                  :value="agent.name"
                  :label="agent.label"
                />
              </ElSelect>
              <div class="agent-tools-area">
                <ElCheckboxGroup v-model="agentToolsMap[selectedAgentView]">
                  <ElCheckbox v-for="tool in currentAgentSubTools" :key="tool.name" :value="tool.name">
                    <NuistSvgIcon :icon="'ri:' + tool.icon + '-line'" :size="14" class="tool-icon" :class="tool.category" />
                    <span>{{ tool.label }}</span>
                  </ElCheckbox>
                </ElCheckboxGroup>
              </div>
            </div>
          </div>



          <ElFormItem label="网络代理">
            <ElSwitch v-model="proxyEnabled" />
          </ElFormItem>
          <div v-if="proxyEnabled" class="tools-list">
            <div class="tool-group" style="margin-bottom:8px">
              <div class="tool-group-label">代理地址</div>
              <ElInput v-model="proxyUrl" placeholder="http://127.0.0.1:7890" />
            </div>
            <div class="tool-group" style="margin-bottom:0">
              <div class="tool-group-label">适用工具</div>
              <div class="agent-tools-area">
                <ElCheckboxGroup v-model="proxyTools">
                  <ElCheckbox v-for="t in networkTools" :key="t.name" :value="t.name">
                    <NuistSvgIcon :icon="'ri:' + t.icon + '-line'" :size="14" class="tool-icon" />
                    <span>{{ t.label }}</span>
                  </ElCheckbox>
                </ElCheckboxGroup>
              </div>
            </div>
          </div>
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
import { fetchGetToolList, fetchGetAvailableKeys } from '@/api/ai-chat'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import aiDefaultAvatar from '@/assets/images/avatar/avatar10.webp'

defineOptions({ name: 'AiSettingsDialog' })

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
const agentEnabled = ref(false)
const allowedTools = ref<string[]>([])
const defaultThinking = ref(false)
const localTemperature = ref(1)
const maxHistoryRounds = ref(0)
const proxyEnabled = ref(false)
const proxyUrl = ref('http://127.0.0.1:7890')
const proxyTools = ref<string[]>([])

const toolList = ref<Api.AiManage.ToolItem[]>([])
const availableKeys = ref<Api.AiManage.AvailableKeyItem[]>([])

const agentList = computed(() =>
  toolList.value.filter((t) => t.is_agent).map((t) => ({
    name: t.name, label: t.label, icon: t.icon
  }))
)

const enabledAgentList = computed(() =>
  agentList.value.filter((a) => enabledAgents.value.includes(a.name))
)

const selectedAgentView = ref('')
const enabledAgents = ref<string[]>([])
const agentToolsMap = reactive<Record<string, string[]>>({})
const agentKeysMap = reactive<Record<string, string>>({})

const mainTools = computed(() => {
  const list = toolList.value
  if (agentEnabled.value && enabledAgents.value.length > 0) {
    return list.filter((t) => t.name === 'get_current_datetime').map((t) => ({
      name: t.name, label: t.label, icon: t.icon, category: t.category
    }))
  }
  return list.filter((t) => !t.is_agent).map((t) => ({
    name: t.name, label: t.label, icon: t.icon, category: t.category
  }))
})

const currentAgentSubTools = computed(() => {
  const agent = toolList.value.find((t) => t.name === selectedAgentView.value)
  if (!agent?.sub_tools?.length) return []
  return agent.sub_tools.map((name) => {
    const t = toolList.value.find((tool) => tool.name === name)
    return t ? { name: t.name, label: t.label, icon: t.icon, category: t.category } : { name, label: name, icon: 'tools', category: 'other' }
  })
})

watch(enabledAgents, (val) => {
  if (val.length > 0 && !selectedAgentView.value) {
    selectedAgentView.value = val[0]
  }
  if (val.length === 0) {
    selectedAgentView.value = ''
  }
})

function toggleAgent(name: string) {
  const idx = enabledAgents.value.indexOf(name)
  if (idx >= 0) {
    enabledAgents.value.splice(idx, 1)
  } else {
    enabledAgents.value.push(name)
    if (!selectedAgentView.value) {
      selectedAgentView.value = name
    }
  }
}

const networkTools = computed(() =>
  toolList.value.filter((t) => t.needs_network)
)

watch(drawerVisible, (val) => {
  if (val) {
    fetchGetToolList().then((res) => {
      toolList.value = res
    }).catch(() => {
      toolList.value = []
    })
    fetchGetAvailableKeys().then((res) => {
      availableKeys.value = res
    }).catch(() => {
      availableKeys.value = []
    })
  }
  if (val && props.contextType) {
    const settings = store.getContextSettings(props.contextType)
    form.name = settings.name
    form.avatar = settings.avatar
    sortOrder.value = store.sortOrder
    toolsEnabled.value = settings.toolsEnabled
    agentEnabled.value = (settings.enabledAgents?.length || 0) > 0
    allowedTools.value = [...(settings.allowedTools || [])]
    defaultThinking.value = settings.defaultThinking
    localTemperature.value = settings.temperature ?? 1
    maxHistoryRounds.value = settings.maxHistoryRounds
    proxyEnabled.value = store.proxyEnabled
    proxyUrl.value = store.proxyUrl
    proxyTools.value = [...(store.proxyTools || [])]
    enabledAgents.value = [...(settings.enabledAgents || [])]
    const savedAgentTools = settings.agentTools || {}
    for (const key of Object.keys(savedAgentTools)) {
      agentToolsMap[key] = [...savedAgentTools[key]]
    }
    const savedKeys = store.agentKeys || {}
    for (const a of enabledAgents.value) {
      agentKeysMap[a] = savedKeys[a] || ''
    }
    if (enabledAgents.value.length > 0) {
      selectedAgentView.value = enabledAgents.value[0]
    }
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
    const finalAgentTools: Record<string, string[]> = {}
    for (const agent of enabledAgents.value) {
      finalAgentTools[agent] = agentToolsMap[agent] || []
    }
    store.updateContextSettings(props.contextType, {
      name: form.name,
      avatar: form.avatar,
      toolsEnabled: toolsEnabled.value,
      allowedTools: toolsEnabled.value ? allowedTools.value : [],
      enabledAgents: toolsEnabled.value && agentEnabled.value ? enabledAgents.value : [],
      agentTools: toolsEnabled.value && agentEnabled.value ? finalAgentTools : {},
      defaultThinking: defaultThinking.value,
      temperature: localTemperature.value === 1 ? null : localTemperature.value,
      maxHistoryRounds: maxHistoryRounds.value
    })
  }
  store.setSortOrder(sortOrder.value)
  store.setProxy(proxyEnabled.value, proxyUrl.value, proxyTools.value)
  const finalKeys: Record<string, string> = {}
  for (const agent of enabledAgents.value) {
    if (agentKeysMap[agent]) finalKeys[agent] = agentKeysMap[agent]
  }
  store.setAgentKeys(finalKeys)
  drawerVisible.value = false
}

const handleClose = () => { drawerVisible.value = false }
</script>

<style scoped lang="scss">
.settings-body {
  display: flex;
  flex-direction: column;
  height: 100%;

  :deep(.el-drawer__header) { margin-bottom: 0; }

  :deep(.el-drawer__close-btn) {
    &:hover { background: var(--el-fill-color); border-radius: 50%; }
  }

  .settings-scroll {
    flex: 1;
    padding: 0 20px 0 4px;

    :deep(.el-scrollbar__view) {
      display: flex;
      flex-direction: column;
      gap: 20px;
      padding: 4px 0;
    }

    :deep(.el-scrollbar__bar) { display: none; }
  }

  .settings-avatar {
    display: flex;
    justify-content: center;
  }

  .number-with-hint {
    display: flex;
    align-items: center;
    gap: 8px;
    .form-hint { font-size: 12px; color: var(--el-text-color-placeholder); white-space: nowrap; }
  }

  .tools-list {
    width: calc(100% - 30px);
    margin-left: 30px;
    margin-bottom: 15px;
    padding: 10px 12px;
    background: var(--el-fill-color-lighter);
    border-radius: 8px;
    border: 1px solid var(--el-border-color-lighter);

    .el-checkbox-group { display: flex; flex-direction: column; gap: 2px; }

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

    .tool-group {
      margin-bottom: 8px;
      &:last-child { margin-bottom: 0; }

      .tool-group-label {
        font-size: 12px;
        font-weight: 600;
        color: var(--el-text-color-placeholder);
        padding: 4px 0;
        user-select: none;
      }

      .agent-tools-area {
        padding: 8px 10px;
        background: var(--el-fill-color);
        border-radius: 6px;
        border: 1px solid var(--el-border-color-lighter);

        .el-checkbox-group { display: flex; flex-direction: column; gap: 2px; }
        .el-checkbox { height: 28px; margin-right: 0; }
      }
    }

    &.agent-config-list {
      display: flex;
      flex-direction: column;
      gap: 6px;

      .agent-config-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;

        .el-checkbox {
          flex: 1;
          height: 28px;
          margin-right: 0;
          :deep(.el-checkbox__label) {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            color: var(--el-text-color-secondary);
          }
        }
      }
    }

    .tool-icon {
      font-size: 16.8px;
      margin-right: 4px;
      color: var(--el-text-color-secondary);
    }
  }

  .section-label {
    font-size: 13px;
    font-weight: 500;
    color: var(--el-text-color-secondary);
    margin-bottom: 8px;
  }


}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>
