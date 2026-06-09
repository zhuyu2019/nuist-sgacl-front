<template>
  <section class="settings-section memory-section">
    <div class="section-title-row">
      <div>
        <h3>长期记忆</h3>
        <p>查看、编辑和快速追加会被新会话注入的记忆文档。</p>
      </div>
      <ElButton size="small" :loading="loading" @click="loadMemory">刷新</ElButton>
    </div>

    <div class="memory-meta-grid">
      <div class="meta-tile">
        <span>工作区</span>
        <strong :title="overview?.cwd || workspaceLabel">{{ workspaceLabel }}</strong>
      </div>
      <div class="meta-tile">
        <span>记忆库</span>
        <strong :title="overview?.storeDir || ''">{{ storeDirLabel }}</strong>
      </div>
    </div>

    <div class="quick-add-row">
      <ElInput
        v-model="quickNote"
        placeholder="快速追加一条长期偏好或项目约束"
        clearable
        @keyup.enter="handleQuickAdd"
      />
      <ElButton type="primary" :loading="savingQuickNote" @click="handleQuickAdd">
        追加
      </ElButton>
    </div>

    <div v-if="memoryUpdatedAt" class="memory-effect-notice">
      <NuistSvgIcon icon="ri:refresh-line" :size="14" />
      <span>
        记忆已更新。下一次发送消息会重新读取这些文档；正在生成中的模型上下文不会被热替换。
      </span>
    </div>

    <div class="memory-editor-shell">
      <aside class="memory-doc-list">
        <button
          v-for="doc in docs"
          :key="doc.id"
          :class="['memory-doc-item', { active: doc.id === selectedDocId }]"
          @click="selectDoc(doc.id)"
        >
          <span>{{ getDocName(doc.path) }}</span>
          <small>{{ getScopeLabel(doc.scope) }} · {{ doc.exists ? '已存在' : '待创建' }}</small>
        </button>
        <div v-if="!docs.length" class="empty-panel">暂无可编辑的记忆文档。</div>
      </aside>

      <div class="memory-doc-summary">
        <div class="memory-summary-header">
          <div class="editor-title">
            <div class="editor-name-row">
              <strong>{{ selectedDoc ? getDocName(selectedDoc.path) : '选择记忆文档' }}</strong>
              <ElTag v-if="selectedDoc" size="small" effect="light">
                {{ getScopeLabel(selectedDoc.scope) }}
              </ElTag>
            </div>
            <span v-if="selectedDoc" :title="selectedDoc.path">{{ selectedDoc.path }}</span>
          </div>
          <div class="editor-actions">
            <ElButton size="small" :disabled="!selectedDoc" @click="openMemoryDialog(selectedDocId, 'preview')">
              预览文档
            </ElButton>
            <ElButton
              size="small"
              type="primary"
              :disabled="!selectedDoc"
              @click="openMemoryDialog(selectedDocId, 'edit')"
            >
              编辑文档
            </ElButton>
          </div>
        </div>
        <div class="memory-summary-card">
          <div>
            <span>当前文档</span>
            <strong>{{ selectedDoc ? getScopeLabel(selectedDoc.scope) : '-' }}</strong>
          </div>
          <div>
            <span>状态</span>
            <strong>{{ selectedDoc?.exists ? '已存在' : '待创建' }}</strong>
          </div>
          <div>
            <span>内容</span>
            <strong>{{ editorBody.trim() ? `${editorBody.length} 字符` : '空文档' }}</strong>
          </div>
        </div>
        <div class="memory-hint">
          <NuistSvgIcon icon="ri:information-line" :size="14" />
          <span>
            左侧用于切换记忆文档；预览、编辑和保存都在大弹框中完成，避免设置面板内空间过小。
          </span>
        </div>
      </div>
    </div>

    <ElCollapse v-if="savedMemories.length || overview?.index" class="memory-collapse">
      <ElCollapseItem name="saved">
        <template #title>
          <div class="collapse-title">
            <NuistSvgIcon icon="ri:book-marked-line" :size="15" />
            <span>已保存记忆 {{ savedMemories.length }}</span>
          </div>
        </template>
        <ElScrollbar max-height="160px">
          <div v-if="savedMemories.length" class="saved-memory-list">
            <div v-for="memory in savedMemories" :key="memory.name || memory.description" class="saved-memory">
              <strong>{{ memory.description || memory.name }}</strong>
              <small>{{ memory.type || 'project' }}</small>
            </div>
          </div>
          <pre v-else class="memory-index">{{ overview?.index }}</pre>
        </ElScrollbar>
      </ElCollapseItem>
    </ElCollapse>

    <ElDialog
      v-model="memoryDialogVisible"
      class="memory-doc-dialog"
      width="min(1470px, 94vw)"
      align-center
      append-to-body
      modal-class="memory-doc-modal"
      destroy-on-close
      :title="dialogTitle"
    >
      <div class="dialog-doc-toolbar">
        <div class="dialog-doc-path-card">
          <span class="path-icon">
            <NuistSvgIcon icon="ri:file-text-line" :size="17" />
          </span>
          <div class="path-copy">
            <small>文档路径</small>
            <strong v-if="selectedDoc" :title="selectedDoc.path">{{ selectedDoc.path }}</strong>
            <strong v-else>尚未选择记忆文档</strong>
          </div>
        </div>
        <div class="memory-mode-switch" role="tablist" aria-label="记忆文档查看模式">
          <button
            type="button"
            :class="{ active: viewMode === 'preview' }"
            role="tab"
            :aria-selected="viewMode === 'preview'"
            @click="viewMode = 'preview'"
          >
            <NuistSvgIcon icon="ri:article-line" :size="14" />
            <span>预览</span>
          </button>
          <button
            type="button"
            :class="{ active: viewMode === 'edit' }"
            role="tab"
            :aria-selected="viewMode === 'edit'"
            @click="viewMode = 'edit'"
          >
            <NuistSvgIcon icon="ri:edit-line" :size="14" />
            <span>编辑</span>
          </button>
        </div>
      </div>

      <ElScrollbar v-if="viewMode === 'preview'" class="memory-dialog-preview" max-height="62vh">
        <div v-if="editorBody.trim()" class="memory-markdown-preview message-markdown">
          <MarkdownRender :content="editorBody" />
        </div>
        <div v-else class="empty-panel">当前记忆文档为空，可以切到编辑模式维护 Markdown 内容。</div>
      </ElScrollbar>
      <ElScrollbar v-else class="memory-dialog-editor-scroll" max-height="62vh">
        <ElInput
          v-model="editorBody"
          class="memory-dialog-editor"
          type="textarea"
          :autosize="{ minRows: 18 }"
          placeholder="在这里维护 Markdown 记忆文档，例如 ## Notes 下的长期偏好。"
        />
      </ElScrollbar>

      <template #footer>
        <div class="dialog-footer">
          <span>保存后会在下一次模型运行时重新注入。</span>
          <div>
            <ElButton @click="memoryDialogVisible = false">关闭</ElButton>
            <ElButton type="primary" :loading="savingDoc" :disabled="!selectedDoc" @click="handleSaveDoc">
              保存文档
            </ElButton>
          </div>
        </div>
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
import MarkdownRender from 'markstream-vue'
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import '../../message/styles/ai-message-markdown-theme.scss'

defineOptions({ name: 'MemorySettingsSection' })

interface AgentMemoryDoc {
  id: string
  path: string
  scope: 'user' | 'project' | 'local'
  body: string
  exists?: boolean
  defaultTarget?: boolean
}

interface AgentMemoryOverview {
  cwd: string
  storeDir: string
  docs: AgentMemoryDoc[]
  saved: Array<{
    name?: string
    description: string
    type?: string
    body: string
  }>
  index: string
}

const props = defineProps<{
  workspace?: string
  workspaceLabel: string
  active: boolean
}>()

const loading = ref(false)
const savingDoc = ref(false)
const savingQuickNote = ref(false)
const overview = ref<AgentMemoryOverview | null>(null)
const selectedDocId = ref('')
const editorBody = ref('')
const quickNote = ref('')
const viewMode = ref<'preview' | 'edit'>('preview')
const memoryDialogVisible = ref(false)
const memoryUpdatedAt = ref('')

const docs = computed(() =>
  (overview.value?.docs || []).filter((doc) => doc.exists || doc.defaultTarget)
)
const savedMemories = computed(() => overview.value?.saved || [])
const selectedDoc = computed(() => docs.value.find((doc) => doc.id === selectedDocId.value))
const dialogTitle = computed(() =>
  selectedDoc.value ? `${getDocName(selectedDoc.value.path)} · 记忆文档` : '记忆文档'
)
const storeDirLabel = computed(() => {
  const dir = overview.value?.storeDir || ''
  return dir ? getDocName(dir) : '尚未加载'
})

watch(
  () => props.active,
  (active) => {
    if (active) void loadMemory()
  },
  { immediate: true }
)

async function loadMemory() {
  loading.value = true
  try {
    const result = await window.api.agentMemoryList(props.workspace)
    overview.value = result
    const nextDoc =
      result?.docs.find((doc) => doc.id === selectedDocId.value) ||
      result?.docs.find((doc) => doc.defaultTarget) ||
      result?.docs[0]
    if (nextDoc) {
      selectedDocId.value = nextDoc.id
      editorBody.value = nextDoc.body || ''
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '加载记忆失败')
  } finally {
    loading.value = false
  }
}

async function selectDoc(docId: string) {
  selectedDocId.value = docId
  try {
    const doc = await window.api.agentMemoryRead(docId, props.workspace)
    editorBody.value = doc?.body || ''
    if (doc && overview.value) {
      overview.value.docs = overview.value.docs.map((item) => (item.id === doc.id ? doc : item))
    }
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '读取记忆文档失败')
  }
}

async function openMemoryDialog(docId: string, mode: 'preview' | 'edit') {
  if (!docId) return
  await selectDoc(docId)
  viewMode.value = mode
  memoryDialogVisible.value = true
}

async function handleSaveDoc() {
  if (!selectedDocId.value) return
  savingDoc.value = true
  try {
    const doc = await window.api.agentMemoryWrite(selectedDocId.value, editorBody.value, props.workspace)
    if (doc && overview.value) {
      overview.value.docs = overview.value.docs.map((item) => (item.id === doc.id ? doc : item))
    }
    memoryUpdatedAt.value = new Date().toISOString()
    ElMessage.success('记忆文档已保存，下一次发送消息会重新加载')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '保存记忆文档失败')
  } finally {
    savingDoc.value = false
  }
}

async function handleQuickAdd() {
  const note = quickNote.value.trim()
  if (!note) return
  savingQuickNote.value = true
  try {
    const doc = await window.api.agentMemoryQuickAdd({
      note,
      workspace: props.workspace,
      docId: selectedDocId.value || undefined
    })
    quickNote.value = ''
    if (doc) {
      selectedDocId.value = doc.id
      editorBody.value = doc.body || ''
    }
    await loadMemory()
    memoryUpdatedAt.value = new Date().toISOString()
    ElMessage.success('已追加到记忆文档，下一次发送消息会重新加载')
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '追加记忆失败')
  } finally {
    savingQuickNote.value = false
  }
}

function getDocName(path: string) {
  return String(path || '').split(/[\\/]/).filter(Boolean).pop() || path
}

function getScopeLabel(scope: AgentMemoryDoc['scope']) {
  if (scope === 'user') return '用户级'
  if (scope === 'local') return '本地级'
  return '项目级'
}
</script>

<style scoped lang="scss">
.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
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

.memory-meta-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-bottom: 12px;
}

.meta-tile {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-lighter);

  span {
    display: block;
    margin-bottom: 4px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    color: var(--el-text-color-primary);
  }
}

.quick-add-row {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 8px;
  margin-bottom: 12px;
}

.memory-effect-notice {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin-bottom: 12px;
  padding: 9px 10px;
  border: 1px solid color-mix(in srgb, var(--el-color-primary-light-5) 58%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-color-primary-light-9) 72%, var(--el-bg-color));
  color: color-mix(in srgb, var(--el-color-primary) 70%, var(--el-text-color-primary));
  font-size: 12px;
  line-height: 1.55;

  svg {
    flex: 0 0 auto;
    margin-top: 2px;
  }
}

.memory-editor-shell {
  display: grid;
  grid-template-columns: 170px minmax(0, 1fr);
  gap: 12px;
}

.memory-doc-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.memory-doc-item {
  width: 100%;
  padding: 9px 10px;
  text-align: left;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
  cursor: pointer;

  &.active {
    border-color: var(--el-color-primary-light-5);
    background: var(--el-color-primary-light-9);
  }

  span,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    font-size: 13px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  small {
    margin-top: 4px;
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }
}

.memory-doc-summary {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: color-mix(in srgb, var(--el-fill-color-extra-light) 54%, var(--el-bg-color));
}

.memory-summary-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-width: 0;
}

.memory-summary-card {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  margin: 10px 0 8px;

  div {
    min-width: 0;
    padding: 9px 10px;
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 8px;
    background: color-mix(in srgb, var(--el-fill-color-extra-light) 74%, var(--el-bg-color));
  }

  span,
  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    margin-bottom: 4px;
    color: var(--el-text-color-secondary);
    font-size: 11px;
    line-height: 15px;
  }

  strong {
    color: var(--el-text-color-primary);
    font-size: 12px;
    font-weight: 650;
    line-height: 17px;
  }
}

.memory-editor {
  min-width: 0;
}

.editor-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.editor-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;

  :deep(.el-button) {
    min-width: 76px;
    height: 34px;
    padding: 8px 15px;
  }
}

.editor-title {
  min-width: 0;

  strong,
  span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  strong {
    font-size: 13px;
    color: var(--el-text-color-primary);
  }

  span {
    margin-top: 3px;
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }
}

.editor-name-row {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;

  strong {
    min-width: 0;
  }

  :deep(.el-tag) {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    height: 20px;
    padding: 0 6px;
    line-height: 1;
    border-radius: 999px;
  }

  :deep(.el-tag__content) {
    display: inline-flex;
    align-items: center;
    line-height: 1;
  }
}

.memory-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 0;
  padding: 8px 9px;
  border: 1px solid color-mix(in srgb, var(--el-color-primary-light-7) 55%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--el-color-primary-light-9) 50%, var(--el-bg-color));
  font-size: 12px;
  line-height: 1.55;
  color: color-mix(in srgb, var(--el-color-primary) 58%, var(--el-text-color-secondary));

  svg {
    flex: 0 0 auto;
    margin-top: 2px;
  }
}

.memory-preview-scroll {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);
}

.memory-markdown-preview {
  min-height: 360px;
  padding: 14px 16px;
  font-size: 13px;
  line-height: 1.65;
  color: var(--el-text-color-primary);
}

.memory-dialog-preview {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: color-mix(in srgb, var(--el-fill-color-extra-light) 58%, var(--el-bg-color));
}

.memory-dialog-editor-scroll {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-blank);

  :deep(.el-scrollbar__view) {
    padding: 0;
  }
}

.memory-dialog-editor {
  :deep(.el-textarea__inner) {
    min-height: 62vh !important;
    overflow: hidden !important;
    border: 0;
    border-radius: 10px;
    box-shadow: none;
    font-family: 'JetBrains Mono', 'Fira Code', 'Cascadia Code', 'Consolas', monospace;
    font-size: 13px;
    line-height: 1.65;
    resize: none;
  }
}

.dialog-doc-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.dialog-doc-path-card {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  height: 52px;
  padding: 9px 11px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: color-mix(in srgb, var(--el-fill-color-extra-light) 62%, var(--el-bg-color));
}

.path-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  color: var(--el-color-primary);
  border-radius: 9px;
  background: color-mix(in srgb, var(--el-color-primary-light-8) 70%, var(--el-bg-color));
}

.path-copy {
  min-width: 0;

  small,
  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  small {
    margin-bottom: 2px;
    font-size: 11px;
    line-height: 15px;
    color: var(--el-text-color-secondary);
  }

  strong {
    font-size: 12px;
    line-height: 18px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }
}

.memory-mode-switch {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  width: 100%;
  height: 52px;
  padding: 3px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 10px;
  background: var(--el-fill-color-extra-light);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55);

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    gap: 5px;
    min-width: 0;
    height: 44px;
    padding: 0 10px;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    font-weight: 650;
    border: 0;
    border-radius: 8px;
    background: transparent;
    cursor: pointer;
    transition:
      color 0.16s ease,
      background 0.16s ease,
      box-shadow 0.16s ease;

    &:hover {
      color: var(--el-color-primary);
      background: color-mix(in srgb, var(--el-color-primary-light-9) 66%, transparent);
    }

    &.active {
      color: #fff;
      background: linear-gradient(135deg, var(--el-color-primary), var(--el-color-primary-light-3));
      box-shadow: 0 5px 12px color-mix(in srgb, var(--el-color-primary) 20%, transparent);
    }
  }
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  > span {
    min-width: 0;
    color: var(--el-text-color-secondary);
    font-size: 12px;
    line-height: 1.5;
  }

  > div {
    display: inline-flex;
    flex-shrink: 0;
    gap: 8px;
  }
}

:deep(.memory-doc-dialog .el-dialog__body) {
  padding-top: 8px;
}

@media screen and (width <= 720px) {
  .dialog-doc-toolbar {
    grid-template-columns: 1fr;
  }
}

.memory-collapse {
  margin-top: 12px;
}

.collapse-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.saved-memory-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-right: 8px;
}

.saved-memory {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;

  strong {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    color: var(--el-text-color-primary);
  }

  small {
    color: var(--el-text-color-secondary);
  }
}

.memory-index {
  margin: 0;
  white-space: pre-wrap;
  font-size: 12px;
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
</style>

<style>
.memory-doc-modal {
  background: transparent !important;
}

.memory-doc-dialog.el-dialog {
  background: rgb(255 255 255 / 50%) !important;
  box-shadow: 0 0 30px rgb(0 0 0 / 10%) !important;
  -webkit-backdrop-filter: blur(30px);
  backdrop-filter: blur(30px);
  border-radius: 10px;
}

.memory-doc-dialog .el-dialog__header,
.memory-doc-dialog .el-dialog__body,
.memory-doc-dialog .el-dialog__footer {
  background: transparent;
}

.dark .memory-doc-dialog.el-dialog {
  background: rgb(0 0 0 / 50%) !important;
}
</style>
