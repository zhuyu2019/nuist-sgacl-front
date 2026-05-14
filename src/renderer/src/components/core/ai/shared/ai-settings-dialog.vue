<template>
  <ElDrawer v-model="drawerVisible" title="AI 设置" size="520px" @close="handleClose">
    <div class="settings-body">
      <ElScrollbar class="settings-scroll">
        <div class="settings-avatar">
          <div class="relative w-[72px] h-[72px]">
            <ElAvatar
              :size="72"
              :src="avatarPreview"
              class="cursor-pointer rounded-full"
              @click="triggerUpload"
            />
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
            style="display: none"
            @change="handleFileChange"
          />
        </div>

        <ElForm label-width="110px">
          <ElFormItem label="AI 名称">
            <ElInput v-model="form.name" placeholder="AI 助手" />
          </ElFormItem>
          <ElFormItem label="会话排序">
            <ElSelect v-model="sortOrder" style="width: 100%" teleported>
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
              <ElInputNumber
                v-model="maxHistoryRounds"
                :min="0"
                :max="50"
                :step="1"
                placeholder="0"
              />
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
                style="width: 240px"
                teleported
              >
                <ElOption value="" label="默认主 Key" />
                <ElOption
                  v-for="key in availableKeys"
                  :key="key.id"
                  :value="key.id"
                  :label="key.displayName || key.providerName"
                />
              </ElSelect>
            </div>
          </div>

          <ElFormItem label="启用工具">
            <ElSwitch v-model="toolsEnabled" />
          </ElFormItem>
          <div v-if="toolsEnabled" class="tools-list">
            <div class="tool-group" style="margin-bottom: 0">
              <div class="tool-group-label">选择工具</div>
              <div class="agent-tools-area">
                <ElCheckboxGroup v-model="allowedTools">
                  <ElCheckbox v-for="t in mainTools" :key="t.name" :value="t.name">
                    <NuistSvgIcon :icon="'ri:' + t.icon + '-line'" :size="14" class="tool-icon" />
                    <span>{{ t.label }}</span>
                  </ElCheckbox>
                </ElCheckboxGroup>
              </div>
            </div>
          </div>

          <ElFormItem label="知识库 RAG">
            <ElSwitch v-model="ragEnabled" />
          </ElFormItem>
          <div v-if="ragEnabled" class="tools-list">
            <div class="tool-group" style="margin-bottom: 8px">
              <div class="tool-group-label">选择模式</div>
              <div class="mode-switch">
                <span class="mode-label" :class="{ active: !ragAutoMode }">手动</span>
                <ElSwitch v-model="ragAutoMode" />
                <span class="mode-label" :class="{ active: ragAutoMode }">自动</span>
              </div>
            </div>
            <div class="tool-group" style="margin-bottom: 8px">
              <div class="tool-group-label">关联知识库</div>
              <ElSelect
                v-model="ragKnowledgeId"
                :disabled="ragAutoMode"
                placeholder="选择知识库"
                style="width: 100%"
                teleported
              >
                <ElOption v-for="kb in kbList" :key="kb.id" :value="kb.id" :label="kb.name" />
              </ElSelect>
              <div v-if="ragAutoMode" class="auto-mode-hint">
                AI 将根据消息内容自动选择最相关的知识库
              </div>
            </div>
            <div class="tool-group" style="margin-bottom: 0">
              <div class="tool-group-label">检索条数 (Top-K)</div>
              <ElInputNumber v-model="ragTopK" :min="1" :max="20" :step="1" style="width: 100%" />
            </div>
            <div class="tool-group" style="margin-bottom: 0; margin-top: 12px">
              <div class="tool-group-label">最小相似度 ({{ ragMinScore }})</div>
              <ElSlider v-model="ragMinScore" :min="0" :max="1" :step="0.05" />
            </div>
            <ElButton
              type="primary"
              size="small"
              plain
              style="margin-top: 12px; width: 100%"
              @click="handleTestRetrieval"
              :disabled="!ragKnowledgeId"
            >
              测试检索
            </ElButton>
          </div>

          <ElFormItem label="网络代理">
            <ElSwitch v-model="proxyEnabled" />
          </ElFormItem>
          <div v-if="proxyEnabled" class="tools-list">
            <div class="tool-group" style="margin-bottom: 8px">
              <div class="tool-group-label">代理地址</div>
              <ElInput v-model="proxyUrl" placeholder="http://127.0.0.1:7890" />
              <div style="margin-top: 8px">
                <ElButton type="primary" size="small" plain :loading="proxyTesting" @click="handleTestProxy" style="width: 100%">测试连接</ElButton>
                <div v-if="proxyTestResult === true" style="margin-top: 4px; font-size: 12px; color: var(--el-color-success); text-align: center">连接正常</div>
                <div v-else-if="proxyTestMessage" style="margin-top: 4px; font-size: 12px; color: var(--el-color-danger); text-align: center">{{ proxyTestMessage }}</div>
              </div>
            </div>
            <div class="tool-group" style="margin-bottom: 0">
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
  <ElDialog
    v-model="testDialogVisible"
    title="检索测试"
    width="600px"
    append-to-body
    destroy-on-close
  >
    <div style="display: flex; gap: 8px; margin-bottom: 16px">
      <ElInput
        v-model="testQuery"
        placeholder="输入测试查询文字..."
        @keyup.enter="doRetrieveTest"
      />
      <ElButton type="primary" :loading="testLoading" @click="doRetrieveTest">检索</ElButton>
    </div>
    <div
      v-if="testResults.length === 0 && !testLoading"
      style="color: #999; text-align: center; padding: 32px"
    >
      输入查询文字后点击"检索"
    </div>
    <ElScrollbar max-height="400px">
      <div v-for="(item, idx) in testResults" :key="idx" class="test-retrieval-item">
        <div class="test-retrieval-header">
          <span class="test-retrieval-title">{{ item.title }}</span>
          <ElTag :type="scoreTagType(item.score)" size="small"
            >{{ (item.score * 100).toFixed(1) }}%</ElTag
          >
        </div>
        <ElScrollbar max-height="80px" class="test-retrieval-text"
          ><div>{{ item.text }}</div></ElScrollbar
        >
        <div class="test-retrieval-meta">
          分块 #{{ item.chunk_index }} · 文档ID: {{ item.doc_id }}
        </div>
      </div>
    </ElScrollbar>
  </ElDialog>
</template>

<script setup lang="ts">
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import { uploadImage } from '@/api/upload'
import { fetchGetToolList, fetchGetAvailableKeys } from '@/api/ai-chat'
import { fetchKnowledgeList, fetchRetrieveTest } from '@/api/knowledge'
import request from '@/utils/http'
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
const proxyTesting = ref(false)
const proxyTestResult = ref<boolean | undefined>(undefined)
const proxyTestMessage = ref('')

const ragEnabled = ref(false)
const ragKnowledgeId = ref<string | number | undefined>(undefined)
const ragAutoMode = ref(false)
const ragTopK = ref(5)
const ragMinScore = ref(0.65)
const kbList = ref<Api.Knowledge.KnowledgeItem[]>([])

const toolList = ref<Api.AiManage.ToolItem[]>([])
const availableKeys = ref<Api.AiManage.AvailableKeyItem[]>([])

const agentList = computed(() =>
  toolList.value
    .filter((t) => t.is_agent)
    .map((t) => ({
      name: t.name,
      label: t.label,
      icon: t.icon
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
    return list
      .filter((t) => t.name === 'get_current_datetime')
      .map((t) => ({
        name: t.name,
        label: t.label,
        icon: t.icon,
        category: t.category
      }))
  }
  return list
    .filter((t) => !t.is_agent)
    .map((t) => ({
      name: t.name,
      label: t.label,
      icon: t.icon,
      category: t.category
    }))
})

const currentAgentSubTools = computed(() => {
  const agent = toolList.value.find((t) => t.name === selectedAgentView.value)
  if (!agent?.sub_tools?.length) return []
  return agent.sub_tools.map((name) => {
    const t = toolList.value.find((tool) => tool.name === name)
    return t
      ? { name: t.name, label: t.label, icon: t.icon, category: t.category }
      : { name, label: name, icon: 'tools', category: 'other' }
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

const networkTools = computed(() => toolList.value.filter((t) => t.needs_network))

watch(drawerVisible, (val) => {
  if (val) {
    fetchGetToolList()
      .then((res) => {
        toolList.value = res
      })
      .catch(() => {
        toolList.value = []
      })
    fetchGetAvailableKeys()
      .then((res) => {
        availableKeys.value = res
      })
      .catch(() => {
        availableKeys.value = []
      })
    fetchKnowledgeList()
      .then((res) => {
        kbList.value = res.records || []
        if (
          ragKnowledgeId.value &&
          !kbList.value.some((kb) => String(kb.id) === String(ragKnowledgeId.value))
        ) {
          ragKnowledgeId.value = undefined
        }
      })
      .catch(() => {
        kbList.value = []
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
    ragEnabled.value = settings.ragEnabled ?? false
    ragKnowledgeId.value =
      settings.ragKnowledgeId != null ? String(settings.ragKnowledgeId) : undefined
    ragAutoMode.value = settings.ragKnowledgeMode === 'auto'
    ragTopK.value = settings.ragTopK ?? 5
    ragMinScore.value = settings.ragMinScore ?? 0.65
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
      maxHistoryRounds: maxHistoryRounds.value,
      ragEnabled: ragEnabled.value,
      ragKnowledgeId: ragKnowledgeId.value,
      ragKnowledgeMode: ragAutoMode.value ? 'auto' : 'manual',
      ragTopK: ragTopK.value,
      ragMinScore: ragMinScore.value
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

const handleClose = () => {
  drawerVisible.value = false
}

const testDialogVisible = ref(false)
const testQuery = ref('')
const testLoading = ref(false)
const testResults = ref<Api.Knowledge.RetrieveTestResult[]>([])

const scoreTagType = (score: number) => {
  if (score >= 0.8) return 'success'
  if (score >= 0.7) return 'warning'
  return 'danger'
}

const handleTestRetrieval = () => {
  testQuery.value = ''
  testResults.value = []
  testDialogVisible.value = true
}

const doRetrieveTest = async () => {
  if (!testQuery.value.trim()) return
  if (!ragKnowledgeId.value) return

  testLoading.value = true
  try {
    const res = await fetchRetrieveTest(ragKnowledgeId.value, {
      query: testQuery.value.trim(),
      top_k: ragTopK.value,
      min_score: ragMinScore.value
    })
    testResults.value = res || []
  } catch {
    testResults.value = []
  } finally {
    testLoading.value = false
  }
}

const handleTestProxy = async () => {
  if (!proxyUrl.value) return
  proxyTesting.value = true
  proxyTestResult.value = undefined
  proxyTestMessage.value = ''

  try {
    const res = await request.post<{ reachable: boolean; statusCode: number | null; message: string }>({
      url: '/api/ai/proxy/test',
      data: { proxy_url: proxyUrl.value }
    })
    if (res?.reachable) {
      proxyTestResult.value = true
    } else {
      proxyTestResult.value = false
      proxyTestMessage.value = res?.message || '连接失败'
    }
  } catch (error: any) {
    proxyTestResult.value = false
    proxyTestMessage.value = error?.message || '请求失败'
  } finally {
    proxyTesting.value = false
  }
}
</script>

<style scoped lang="scss">
.settings-body {
  display: flex;
  flex-direction: column;
  height: 100%;

  :deep(.el-drawer__close-btn) {
    &:hover {
      background: var(--el-fill-color);
      border-radius: 50%;
    }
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

    :deep(.el-scrollbar__bar) {
      display: none;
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

  .tools-list {
    width: calc(100% - 30px);
    margin-left: 30px;
    margin-bottom: 15px;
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

    .tool-group {
      margin-bottom: 8px;
      &:last-child {
        margin-bottom: 0;
      }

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

        .el-checkbox-group {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .el-checkbox {
          height: 28px;
          margin-right: 0;
        }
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

  .mode-switch {
    display: flex;
    align-items: center;
    gap: 8px;

    .mode-label {
      font-size: 12px;
      color: var(--el-text-color-placeholder);
      user-select: none;
      transition: color 0.2s;

      &.active {
        color: var(--el-color-primary);
        font-weight: 600;
      }
    }
  }

  .auto-mode-hint {
    font-size: 12px;
    color: var(--el-text-color-placeholder);
    margin-top: 8px;
    padding: 8px 10px;
    background: var(--el-fill-color);
    border-radius: 6px;
    line-height: 1.5;
  }
}

.test-retrieval-item {
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
  padding: 12px;
  margin-bottom: 10px;
}

.test-retrieval-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}

.test-retrieval-title {
  font-weight: 600;
  font-size: 14px;
  color: var(--el-text-color-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  margin-right: 8px;
}

.test-retrieval-text {
  font-size: 13px;
  color: var(--el-text-color-regular);
  line-height: 1.6;
  word-break: break-all;

  :deep(.el-scrollbar__view) {
    padding: 0 4px 0 0;
  }
}

.test-retrieval-meta {
  font-size: 12px;
  color: var(--el-text-color-placeholder);
  margin-top: 6px;
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>

<style>
.el-drawer__header {
  margin-bottom: 0 !important;
}
</style>
