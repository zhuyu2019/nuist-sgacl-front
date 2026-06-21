<template>
  <div class="latex-editor-page">
    <!-- Custom Title Bar (matching note-editor) -->
    <div class="latex-editor-header">
      <div class="header-left">
        <NuistLogo :size="28" />
        <span class="app-name">NUIST SGACL</span>
      </div>
      <span class="title">{{ projectName || 'LaTeX 编辑器' }}</span>
      <div class="header-right">
        <NuistIconButton
          :icon="isPinned ? 'ri:pushpin-2-fill' : 'ri:pushpin-2-line'"
          class="window-control-btn"
          :class="{ 'is-pinned': isPinned }"
          @click="togglePin"
        />
        <NuistIconButton
          icon="ri-subtract-line"
          class="window-control-btn"
          @click="handleMinimize"
        />
        <NuistIconButton
          :icon="isMaximized ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-fill'"
          class="window-control-btn"
          @click="handleMaximize"
        />
        <NuistIconButton
          icon="ri-close-line"
          class="window-control-btn close-btn"
          @click="handleClose"
        />
      </div>
    </div>

    <div class="latex-editor-content">
      <!-- Editor Component (file tree + toolbar + editor + preview + statusbar) -->
      <NuistLatexEditor
        ref="editorRef"
        :project-id="projectId"
        :mode="editorMode"
        class="latex-editor-body"
        :style="{ width: showAiPanel ? 100 - aiPanelWidth + '%' : '100%' }"
        :show-ai-panel="showAiPanel"
        @toggle-ai-assistant="showAiPanel = !showAiPanel"
        @context-change="handleEditorContextChange"
      />

      <NuistAiWorkspace
        v-if="showAiPanel && projectId"
        class="latex-ai-panel"
        :style="{ width: aiPanelWidth + '%' }"
        mode="panel"
        context-type="latex"
        :context-id="projectId"
        :context-title="latexAssistantTitle"
        :selected-text="latexEditorContext.selectedText"
        :runtime-policy="latexAssistantRuntimePolicy"
        :initial-conv-id="convIdParam"
        :initial-message-id="messageIdParam"
        @close="showAiPanel = false"
        @resize="handleAiPanelResize"
        @insert-text="handleAiInsert"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistLogo from '@/components/core/base/nuist-logo/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistLatexEditor from '@/components/business/nuist-latex-editor/index.vue'
import { NuistAiWorkspace, type AiRuntimePolicy } from '@/components/core/ai'
import { fetchGetLatexProjectDetail } from '@/api/latex-manage'

defineOptions({ name: 'LatexEditorPage' })

const route = useRoute()
const projectId = computed(() => (route.query.projectId as string) || '')
const editorMode = computed<'project' | 'template'>(() =>
  route.query.mode === 'template' ? 'template' : 'project'
)
const convIdParam = computed(() => (route.query.convId as string) || '')
const messageIdParam = computed(() => (route.query.messageId as string) || '')

// ── Window Controls ──

const isMaximized = ref(false)
const isPinned = ref(false)
const showAiPanel = ref(!!route.query.convId)
const aiPanelWidth = ref(35)

interface LatexEditorExpose {
  insertText: (text: string) => void
}

const editorRef = ref<LatexEditorExpose>()

interface LatexEditorContext {
  currentFileId: string
  currentFileName: string
  currentFilePath: string
  mainFile: string
  compileTargetPath: string
  compileTargetFileId: string
  compileTargetKind: 'main' | 'current' | 'unset'
  compileStatus: 'idle' | 'compiling' | 'success' | 'error'
  compileErrorSummary: string
  compileTargetContentExcerpt: string
  compileTargetContentTruncated: boolean
  compileContentSource: 'editor' | 'backend' | 'unavailable'
  compileErrorContext: string
  selectedText: string
}

const latexEditorContext = ref<LatexEditorContext>({
  currentFileId: '',
  currentFileName: '',
  currentFilePath: '',
  mainFile: '',
  compileTargetPath: '',
  compileTargetFileId: '',
  compileTargetKind: 'unset',
  compileStatus: 'idle',
  compileErrorSummary: '',
  compileTargetContentExcerpt: '',
  compileTargetContentTruncated: false,
  compileContentSource: 'unavailable',
  compileErrorContext: '',
  selectedText: ''
})

const latexAssistantTitle = computed(() => {
  const parts = [projectName.value || 'LaTeX 文稿', latexEditorContext.value.currentFilePath]
  return parts.filter(Boolean).join('：')
})

const latexAssistantRuntimePolicy = computed<AiRuntimePolicy>(() => ({
  assistantMode: 'embedded',
  toolPolicy: 'contextual',
  skillPolicy: 'contextual',
  skillOnly: true,
  allowedSkills: ['nuist-latex-assistant', 'nuist-notebook'],
  allowedToolScopes: ['latex', 'diagnostics', 'backend', 'agent', 'ask'],
  deniedToolScopes: ['terminal', 'filesystem', 'project', 'task'],
  requireUserConfirm: true,
  metadata: {
    projectId: projectId.value,
    projectName: projectName.value,
    currentFileId: latexEditorContext.value.currentFileId,
    currentFileName: latexEditorContext.value.currentFileName,
    currentFilePath: latexEditorContext.value.currentFilePath,
    mainFile: latexEditorContext.value.mainFile,
    compileTargetPath: latexEditorContext.value.compileTargetPath,
    compileTargetFileId: latexEditorContext.value.compileTargetFileId,
    compileTargetKind: latexEditorContext.value.compileTargetKind,
    compileStatus: latexEditorContext.value.compileStatus,
    compileErrorSummary: latexEditorContext.value.compileErrorSummary,
    compileTargetContentExcerpt: latexEditorContext.value.compileTargetContentExcerpt,
    compileTargetContentTruncated: latexEditorContext.value.compileTargetContentTruncated,
    compileContentSource: latexEditorContext.value.compileContentSource,
    compileErrorContext: latexEditorContext.value.compileErrorContext
  }
}))

const togglePin = async () => {
  const result = await window.api?.pinWindow()
  if (result !== null && result !== undefined) {
    isPinned.value = result
  }
}

const handleMinimize = () => window.api?.minimizeWindow()
const handleMaximize = () => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}
const handleClose = () => window.api?.closeWindow()

const handleAiPanelResize = (delta: number) => {
  aiPanelWidth.value = Math.max(24, Math.min(50, aiPanelWidth.value + delta))
}

const handleEditorContextChange = (context: LatexEditorContext) => {
  latexEditorContext.value = context
}

const handleAiInsert = (text: string) => {
  editorRef.value?.insertText(text)
}

// ── Project Info ──

const projectName = ref('')

onMounted(async () => {
  if (!projectId.value) return
  try {
    const project = await fetchGetLatexProjectDetail(projectId.value)
    projectName.value = project.name
  } catch (e) {
    console.error('[LatexEditorPage] Failed to load project:', e)
  }
})
</script>

<style scoped lang="scss">
.latex-editor-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  overflow: hidden;
  background: var(--default-bg-color);
}

.latex-editor-header {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 48px;
  padding: 0 16px;
  background: var(--default-box-color);
  border-bottom: 1px solid var(--nuist-gray-300);
  -webkit-app-region: drag;

  .header-left,
  .header-right {
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    display: flex;
    align-items: center;
    gap: 4px;
    -webkit-app-region: no-drag;
  }

  .header-left { left: 16px; }
  .header-right { right: 16px; }

  .app-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--nuist-gray-700);
    margin-left: 8px;
  }

  .title {
    font-size: 14px;
    color: var(--nuist-gray-500);
    max-width: 300px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .window-control-btn {
    -webkit-app-region: no-drag;
    transition: color 0.2s;
    &:hover { color: var(--el-color-primary); }
  }
}

.latex-editor-content {
  flex: 1;
  position: relative;
  display: flex;
  overflow: hidden;
  min-height: 0;
}

.latex-editor-body {
  flex: 1 1 auto;
  min-width: 0;
  transition: width 0.2s ease;
}

.latex-ai-panel {
  flex: 0 0 auto;
  height: 100%;
  min-width: 320px;
  border-left: 1px solid var(--el-border-color-light);
  background: var(--el-bg-color);
  box-shadow: -4px 0 12px rgba(0, 0, 0, 0.08);
}
</style>
