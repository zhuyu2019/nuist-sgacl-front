<template>
  <ElDrawer
    v-model="drawerVisible"
    title="AI 设置"
    size="680px"
    class="ai-settings-drawer"
    modal-class="ai-settings-modal"
    @close="handleClose"
  >
    <div class="settings-body">
      <ElScrollbar class="settings-scroll">
        <div class="settings-shell">
          <BasicSettingsSection
            v-model:name="form.name"
            v-model:sort-order="sortOrder"
            :avatar-preview="avatarPreview"
            @avatar-file="handleAvatarFile"
          />

          <ProviderSettingsSection
            :provider-status="providerStatus"
            :service-status="agentServiceStatus"
            :restarting="agentRestarting"
            :provider-name="providerName"
            :provider-meta="providerMeta"
            :current-key-label="currentKeyLabel"
            :available-key-count="availableKeys.length"
            @refresh="loadLocalAgentConfig"
            @restart-agent="restartLocalAgent"
            @manage-key="openApiKeyPage"
          />

          <GenerationSettingsSection
            v-model:temperature="localTemperature"
            v-model:max-history-rounds="maxHistoryRounds"
          />

          <LocalToolsSettingsSection
            :permission-label="currentPermissionLabel"
            :permission-icon="currentPermissionIcon"
            :workspace-label="workspaceLabel"
            :tool-groups="toolGroups"
          />

          <SkillSettingsSection
            :skills="skillList"
            :loading="skillLoading"
            :workspace="store.agentWorkspace"
            @refresh="loadSkillList"
          />

          <MemorySettingsSection
            :workspace="store.agentWorkspace"
            :workspace-label="workspaceLabel"
            :active="drawerVisible"
          />

          <DebugSettingsSection @open="openAiDebugWindow" />

          <section class="settings-section advanced-section">
            <div class="section-title-row">
              <div>
                <h3>高级能力</h3>
                <p>这些能力仍在迁移或实验阶段，默认不占用主设置区。</p>
              </div>
            </div>

            <ElCollapse v-model="activeAdvanced">
              <ElCollapseItem name="rag">
                <template #title>
                  <div class="collapse-title">
                    <NuistSvgIcon icon="ri:database-2-line" :size="16" />
                    <span>知识库 RAG</span>
                    <ElTag size="small" type="warning" effect="plain">后端旧能力</ElTag>
                  </div>
                </template>
                <div class="advanced-block">
                  <div class="setting-row compact">
                    <div class="setting-label">
                      <span>启用知识库 RAG</span>
                      <small>PDF 内容提取迁移完成前建议按需开启</small>
                    </div>
                    <ElSwitch v-model="ragEnabled" />
                  </div>
                  <template v-if="ragEnabled">
                    <div class="setting-row compact">
                      <div class="setting-label">
                        <span>选择模式</span>
                        <small>{{ ragAutoMode ? '自动选择知识库' : '手动指定知识库' }}</small>
                      </div>
                      <div class="mode-switch">
                        <span :class="{ active: !ragAutoMode }">手动</span>
                        <ElSwitch v-model="ragAutoMode" />
                        <span :class="{ active: ragAutoMode }">自动</span>
                      </div>
                    </div>
                    <label class="field-block">
                      <span>关联知识库</span>
                      <ElSelect
                        v-model="ragKnowledgeId"
                        :disabled="ragAutoMode"
                        placeholder="选择知识库"
                        style="width: 100%"
                        teleported
                      >
                        <ElOption
                          v-for="kb in kbList"
                          :key="kb.id"
                          :value="kb.id"
                          :label="kb.name"
                        />
                      </ElSelect>
                    </label>
                    <div class="rag-grid">
                      <label class="field-block">
                        <span>检索条数</span>
                        <ElInputNumber
                          v-model="ragTopK"
                          :min="1"
                          :max="20"
                          :step="1"
                          style="width: 100%"
                        />
                      </label>
                      <label class="field-block">
                        <span>最小相似度 {{ ragMinScore }}</span>
                        <ElSlider v-model="ragMinScore" :min="0" :max="1" :step="0.05" />
                      </label>
                    </div>
                    <ElButton
                      type="primary"
                      size="small"
                      plain
                      :disabled="!ragKnowledgeId || ragAutoMode"
                      @click="handleTestRetrieval"
                    >
                      测试检索
                    </ElButton>
                  </template>
                </div>
              </ElCollapseItem>

              <ElCollapseItem name="proxy">
                <template #title>
                  <div class="collapse-title">
                    <NuistSvgIcon icon="ri:global-line" :size="16" />
                    <span>网络代理</span>
                    <ElTag size="small" type="info" effect="plain">高级</ElTag>
                  </div>
                </template>
                <div class="advanced-block">
                  <div class="setting-row compact">
                    <div class="setting-label">
                      <span>启用代理</span>
                      <small>仅保留配置，不再调用旧后端代理测试接口</small>
                    </div>
                    <ElSwitch v-model="proxyEnabled" />
                  </div>
                  <template v-if="proxyEnabled">
                    <label class="field-block">
                      <span>代理地址</span>
                      <ElInput v-model="proxyUrl" placeholder="http://127.0.0.1:7890" />
                    </label>
                    <div v-if="networkTools.length" class="tool-group">
                      <div class="tool-group-title">适用工具</div>
                      <ElCheckboxGroup v-model="proxyTools" class="proxy-tool-list">
                        <ElCheckbox v-for="tool in networkTools" :key="tool.name" :value="tool.name">
                          <NuistSvgIcon :icon="'ri:' + tool.icon" :size="15" />
                          <span>{{ tool.label }}</span>
                        </ElCheckbox>
                      </ElCheckboxGroup>
                    </div>
                  </template>
                </div>
              </ElCollapseItem>
            </ElCollapse>
          </section>
        </div>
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
    <div class="retrieval-search">
      <ElInput
        v-model="testQuery"
        placeholder="输入测试查询文字..."
        @keyup.enter="doRetrieveTest"
      />
      <ElButton type="primary" :loading="testLoading" @click="doRetrieveTest">检索</ElButton>
    </div>
    <div v-if="testResults.length === 0 && !testLoading" class="retrieval-empty">
      输入查询文字后点击检索
    </div>
    <ElScrollbar max-height="400px">
      <div v-for="(item, idx) in testResults" :key="idx" class="test-retrieval-item">
        <div class="test-retrieval-header">
          <span class="test-retrieval-title">{{ item.title }}</span>
          <ElTag :type="scoreTagType(item.score)" size="small">
            {{ (item.score * 100).toFixed(1) }}%
          </ElTag>
        </div>
        <ElScrollbar max-height="80px" class="test-retrieval-text">
          <div>{{ item.text }}</div>
        </ElScrollbar>
        <div class="test-retrieval-meta">
          分块 #{{ item.chunk_index }} · 文档ID: {{ item.doc_id }}
        </div>
      </div>
    </ElScrollbar>
  </ElDialog>
</template>

<script setup lang="ts">
import { useAiSettingsStore, type ToolPermissionMode } from '@/store/modules/aiSettings'
import { getActiveToolPermissionMeta } from '@/utils/tool-permission'
import { uploadImage } from '@/api/upload'
import { fetchKnowledgeList, fetchRetrieveTest } from '@/api/knowledge'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import aiDefaultAvatar from '@/assets/images/avatar/avatar10.webp'
import BasicSettingsSection from './sections/BasicSettingsSection.vue'
import ProviderSettingsSection from './sections/ProviderSettingsSection.vue'
import GenerationSettingsSection from './sections/GenerationSettingsSection.vue'
import LocalToolsSettingsSection from './sections/LocalToolsSettingsSection.vue'
import SkillSettingsSection from './sections/SkillSettingsSection.vue'
import MemorySettingsSection from './sections/MemorySettingsSection.vue'
import DebugSettingsSection from './sections/DebugSettingsSection.vue'
import type {
  LocalAgentProviderInfo,
  LocalAgentServiceStatus,
  SkillItem,
  ToolGroup
} from '../../types/settings'

defineOptions({ name: 'AiSettingsDialog' })

const props = defineProps<{
  visible: boolean
  contextType?: string
}>()

const emit = defineEmits<{
  'update:visible': [val: boolean]
}>()

const store = useAiSettingsStore()
const uploading = ref(false)

const drawerVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const form = reactive({ name: '', avatar: '' })
const avatarPreview = computed(() => form.avatar || aiDefaultAvatar)

const sortOrder = ref(store.sortOrder)
const localTemperature = ref(1)
const maxHistoryRounds = ref(0)
const proxyEnabled = ref(false)
const proxyUrl = ref('http://127.0.0.1:7890')
const proxyTools = ref<string[]>([])
const providerStatus = ref<LocalAgentProviderInfo | null>(null)
const agentServiceStatus = ref<LocalAgentServiceStatus | null>(null)
const agentRestarting = ref(false)
const activeAdvanced = ref<string[]>([])

const ragEnabled = ref(false)
const ragKnowledgeId = ref<string | number | undefined>(undefined)
const ragAutoMode = ref(false)
const ragTopK = ref(5)
const ragMinScore = ref(0.65)
const kbList = ref<Api.Knowledge.KnowledgeItem[]>([])

const toolList = ref<Api.AiManage.ToolItem[]>([])
const skillList = ref<SkillItem[]>([])
const skillLoading = ref(false)
const availableKeys = ref<Api.AiManage.AvailableKeyItem[]>([])

const permissionMetaMap: Record<ToolPermissionMode, { label: string; icon: string }> = {
  off: { label: '禁止', icon: 'ri:forbid-2-line' },
  plan: { label: '计划', icon: 'ri:eye-line' },
  ask: { label: '询问', icon: 'ri:folder-shield-2-line' },
  autonomous: { label: '允许', icon: 'ri:flashlight-line' }
}

void permissionMetaMap

const categoryLabelMap: Record<string, string> = {
  filesystem: '文件系统',
  terminal: '终端',
  network: '网络',
  diagnostics: '诊断',
  command: '命令',
  backend: '后端',
  other: '其他'
}

const providerName = computed(() => {
  if (!providerStatus.value?.configured) return '尚未配置模型'
  return providerStatus.value.name || 'DeepSeek'
})

const providerMeta = computed(() => {
  if (!providerStatus.value?.configured) return '请先在 API Key 管理中配置默认模型'
  const model = providerStatus.value.model || '默认模型'
  const baseUrl = providerStatus.value.baseUrl || '默认地址'
  return `${model} · ${baseUrl}`
})

const currentKey = computed(() => {
  if (store.activeApiKeyId) {
    const active = availableKeys.value.find((item) => item.id === store.activeApiKeyId)
    if (active) return active
  }
  return availableKeys.value.find((item) => item.isDefaultKey === 1) || availableKeys.value[0]
})

const currentModel = computed(() => {
  const keyId = currentKey.value?.id
  if (!keyId) return ''
  return String(store.activeModelByKey[keyId] || currentKey.value?.defaultModel || '').trim()
})

const currentKeyLabel = computed(() => {
  const key = currentKey.value
  if (!key) return '暂无'
  return key.displayName || key.defaultModel || key.providerName || '未命名 Key'
})

const currentPermissionLabel = computed(() =>
  getActiveToolPermissionMeta(store.planMode, store.toolPermissionMode).label
)

const currentPermissionIcon = computed(() =>
  getActiveToolPermissionMeta(store.planMode, store.toolPermissionMode).icon
)

const workspaceLabel = computed(() => {
  const workspace = store.agentWorkspace?.trim()
  if (!workspace) return '默认沙盒'
  return workspace.split(/[\\/]/).filter(Boolean).pop() || workspace
})

const mainTools = computed(() =>
  toolList.value
    .filter((tool) => !tool.is_agent)
    .map((tool) => ({
      ...tool,
      icon: normalizeIcon(tool.icon)
    }))
)

const toolGroups = computed<ToolGroup[]>(() => {
  const groups = new Map<string, ToolGroup>()
  for (const tool of mainTools.value) {
    const category = tool.category || 'other'
    if (!groups.has(category)) {
      groups.set(category, {
        name: category,
        label: categoryLabelMap[category] || category,
        tools: []
      })
    }
    groups.get(category)!.tools.push(tool)
  }
  return Array.from(groups.values())
})

const networkTools = computed(() =>
  toolList.value
    .filter((tool) => tool.needs_network)
    .map((tool) => ({
      ...tool,
      icon: normalizeIcon(tool.icon)
    }))
)

watch(drawerVisible, (val) => {
  if (!val) return

  loadLocalAgentConfig()
  loadSkillList()
  loadKnowledgeList()

  if (props.contextType) {
    const settings = store.getContextSettings(props.contextType)
    form.name = settings.name
    form.avatar = settings.avatar
    sortOrder.value = store.sortOrder
    localTemperature.value = settings.temperature ?? 1
    maxHistoryRounds.value = settings.maxHistoryRounds
    proxyEnabled.value = store.proxyEnabled
    proxyUrl.value = store.proxyUrl
    proxyTools.value = [...(store.proxyTools || [])]
    ragEnabled.value = settings.ragEnabled ?? false
    ragKnowledgeId.value =
      settings.ragKnowledgeId != null ? String(settings.ragKnowledgeId) : undefined
    ragAutoMode.value = settings.ragKnowledgeMode === 'auto'
    ragTopK.value = settings.ragTopK ?? 5
    ragMinScore.value = settings.ragMinScore ?? 0.65
  }
})

watch(
  () => [store.activeApiKeyId, store.activeModelByKey[store.activeApiKeyId || '']],
  () => {
    if (drawerVisible.value) void loadLocalAgentConfig()
  }
)

function normalizeIcon(icon: string) {
  return icon?.endsWith('-line') ? icon : icon || 'tools-line'
}

async function loadKnowledgeList() {
  try {
    const res = await fetchKnowledgeList()
    kbList.value = res.records || []
    if (
      ragKnowledgeId.value &&
      !kbList.value.some((kb) => String(kb.id) === String(ragKnowledgeId.value))
    ) {
      ragKnowledgeId.value = undefined
    }
  } catch {
    kbList.value = []
  }
}

async function loadLocalAgentConfig() {
  await loadAvailableKeys()

  try {
    const health = await window.api.agentHealth()
    if (health.healthy) {
      agentServiceStatus.value = health
    } else {
      const started = await window.api.agentStart()
      agentServiceStatus.value = { ...started, healthy: started.success }
      if (started.success) {
        await configureCurrentProvider()
        agentServiceStatus.value = await window.api.agentHealth()
      }
    }
  } catch {
    agentServiceStatus.value = null
  }

  try {
    providerStatus.value = await configureCurrentProvider()
  } catch {
    providerStatus.value = null
  }

  try {
    toolList.value = await window.api.agentTools()
  } catch {
    toolList.value = []
  }

}

async function loadAvailableKeys() {
  try {
    const res = await window.api.agentListApiKeys({ current: 1, size: 500 })
    availableKeys.value = (res.records || []).map((item) => ({
      id: item.id,
      providerName: item.providerName || '',
      displayName: item.displayName,
      defaultModel: item.defaultModel || '',
      isDefaultKey: item.isDefaultKey
    }))
  } catch {
    availableKeys.value = []
  }
}

async function configureCurrentProvider() {
  return await window.api.agentConfigureSavedProvider(
    currentKey.value?.id || store.activeApiKeyId || undefined,
    currentModel.value || undefined
  )
}

async function loadSkillList() {
  skillLoading.value = true
  try {
    skillList.value = await window.api.agentSkills(store.agentWorkspace)
  } catch {
    skillList.value = []
  } finally {
    skillLoading.value = false
  }
}

async function restartLocalAgent() {
  agentRestarting.value = true
  try {
    const status = await window.api.agentRestart()
    agentServiceStatus.value = { ...status, healthy: status.success }
    if (!status.success) {
      ElMessage.error(status.lastError || '本地 Agent 重启失败')
      return
    }
    await configureCurrentProvider()
    await loadLocalAgentConfig()
    ElMessage.success('本地 Agent 已重启')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '本地 Agent 重启失败')
  } finally {
    agentRestarting.value = false
  }
}

function openApiKeyPage() {
  drawerVisible.value = false
  window.api?.navigateMain('/ai/api-key')
}

function openAiDebugWindow() {
  window.api?.openAiDebugWindow?.()
}

const handleAvatarFile = async (file: File) => {
  uploading.value = true
  try {
    const res = await uploadImage(file, 'avatar')
    form.avatar = res.url
  } catch (error) {
    console.error('上传头像失败:', error)
    ElMessage.error('上传头像失败')
  } finally {
    uploading.value = false
  }
}

const handleSave = async () => {
  if (props.contextType) {
    store.updateContextSettings(props.contextType, {
      name: form.name,
      avatar: form.avatar,
      defaultThinking: true,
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
}

.settings-scroll {
  flex: 1;

  :deep(> .el-scrollbar__wrap > .el-scrollbar__view) {
    padding: 6px 22px 18px;
  }

  :deep(> .el-scrollbar__bar) {
    display: none;
  }
}

.settings-shell {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-bg-color) 88%, transparent);
}

.section-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}

.field-block {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;

  > span {
    font-size: 12px;
    font-weight: 600;
    color: var(--el-text-color-secondary);
  }
}

.setting-row {
  display: grid;
  grid-template-columns: 128px 1fr;
  gap: 14px;
  align-items: center;
  padding: 11px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);

  &:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }

  &.compact {
    grid-template-columns: 1fr auto;
    padding: 8px 0 12px;
  }
}

.setting-label {
  span,
  small {
    display: block;
  }

  span {
    font-size: 13px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  small {
    margin-top: 3px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

.tool-group-title {
  margin-bottom: 7px;
  font-size: 12px;
  font-weight: 650;
  color: var(--el-text-color-secondary);
}

.empty-panel {
  padding: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  border: 1px dashed var(--el-border-color);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
}

.advanced-section {
  :deep(.el-collapse) {
    border-top: 0;
    border-bottom: 0;
  }

  :deep(.el-collapse-item__header) {
    height: 42px;
    border-bottom-color: var(--el-border-color-lighter);
  }

  :deep(.el-collapse-item__wrap) {
    border-bottom-color: var(--el-border-color-lighter);
  }

  :deep(.el-collapse-item:last-child .el-collapse-item__wrap) {
    border-bottom: 0;
  }
}

.collapse-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.advanced-block {
  padding: 6px 2px 14px;
}

.mode-switch {
  display: inline-flex;
  align-items: center;
  gap: 8px;

  span {
    font-size: 12px;
    color: var(--el-text-color-placeholder);

    &.active {
      color: var(--el-color-primary);
      font-weight: 650;
    }
  }
}

.rag-grid {
  display: grid;
  grid-template-columns: 180px 1fr;
  gap: 12px;
  margin: 12px 0;
}

.proxy-tool-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);

  :deep(.el-checkbox__label) {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }
}

.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
  padding: 12px 22px 18px;

  :deep(.el-button) {
    min-width: 60px;
    height: 34px;
    padding: 8px 15px;
  }
}

.retrieval-search {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.retrieval-empty {
  padding: 32px;
  color: var(--el-text-color-placeholder);
  text-align: center;
}

.test-retrieval-item {
  padding: 12px;
  margin-bottom: 10px;
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
}

.test-retrieval-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.test-retrieval-title {
  flex: 1;
  margin-right: 8px;
  overflow: hidden;
  font-size: 14px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.test-retrieval-text {
  font-size: 13px;
  line-height: 1.6;
  color: var(--el-text-color-regular);
  word-break: break-all;

  :deep(.el-scrollbar__view) {
    padding: 0 4px 0 0;
  }
}

.test-retrieval-meta {
  margin-top: 6px;
  font-size: 12px;
  color: var(--el-text-color-placeholder);
}
</style>

<style>
.ai-settings-drawer .el-drawer__header {
  margin-bottom: 0 !important;
  padding: 18px 22px 8px;
}

.ai-settings-drawer .el-drawer__body {
  padding: 0;
}

.ai-settings-modal {
  background: transparent !important;
}

.ai-settings-drawer.el-drawer {
  background: rgb(255 255 255 / 52%) !important;
  box-shadow: 0 0 30px rgb(0 0 0 / 10%) !important;
  -webkit-backdrop-filter: blur(30px);
  backdrop-filter: blur(30px);
}

.dark .ai-settings-drawer.el-drawer {
  background: rgb(0 0 0 / 50%) !important;
}
</style>
