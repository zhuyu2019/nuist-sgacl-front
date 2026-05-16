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

    <!-- Editor Component (file tree + toolbar + editor + preview + statusbar) -->
    <NuistLatexEditor :project-id="projectId" class="latex-editor-body" />
  </div>
</template>

<script setup lang="ts">
import NuistLogo from '@/components/core/base/nuist-logo/index.vue'
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'
import NuistLatexEditor from '@/components/business/nuist-latex-editor/index.vue'
import { fetchGetLatexProjectDetail } from '@/api/latex-manage'

defineOptions({ name: 'LatexEditorPage' })

const route = useRoute()
const projectId = computed(() => (route.query.projectId as string) || '')

// ── Window Controls ──

const isMaximized = ref(false)
const isPinned = ref(false)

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

.latex-editor-body {
  flex: 1;
  display: flex;
  overflow: hidden;
  min-height: 0;
}
</style>
