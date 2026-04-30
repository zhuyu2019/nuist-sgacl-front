<template>
  <div class="editor-floating-toolbar">
    <div class="toolbar-content bg-[var(--default-box-color)] nuist-card-xs shadow-md p-1.5">
      <ElTooltip content="撤销 (Ctrl+Z)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:arrow-go-back-line" @click="handleCommand('undo')" />
      </ElTooltip>
      <ElTooltip content="重做 (Ctrl+Y)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:arrow-go-forward-line" @click="handleCommand('redo')" />
      </ElTooltip>
      <ElDivider direction="vertical" />
      <ElTooltip content="加粗 (Ctrl+B)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:bold" @click="handleCommand('bold')" />
      </ElTooltip>
      <ElTooltip content="斜体 (Ctrl+I)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:italic" @click="handleCommand('italic')" />
      </ElTooltip>
      <ElTooltip content="删除线" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:strikethrough" @click="handleCommand('strikethrough')" />
      </ElTooltip>

      <ElDivider direction="vertical" />

      <ElTooltip content="标题 (Ctrl+1/2/3)" placement="bottom" :show-after="500">
        <ElDropdown trigger="click" @command="handleCommand">
          <NuistIconButton icon="ri:heading" />
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem v-for="i in 6" :key="i" :command="`heading${i}`">
                H{{ i }} 标题
              </ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </ElTooltip>

      <ElDivider direction="vertical" />

      <ElTooltip content="无序列表 (Ctrl+U)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:list-unordered" @click="handleCommand('ul')" />
      </ElTooltip>
      <ElTooltip content="有序列表 (Ctrl+Shift+U)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:list-ordered" @click="handleCommand('ol')" />
      </ElTooltip>
      <ElTooltip content="任务列表 (Ctrl+Alt+U)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:checkbox-line" @click="handleCommand('tasklist')" />
      </ElTooltip>
      <ElTooltip content="引用 (Ctrl+Q)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:double-quotes-l" @click="handleCommand('quote')" />
      </ElTooltip>

      <ElDivider direction="vertical" />

      <ElTooltip content="分隔线 (Ctrl+Shift+-)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:subtract-line" @click="handleCommand('hr')" />
      </ElTooltip>

      <ElDivider direction="vertical" />

      <ElTooltip content="代码块 (Ctrl+Shift+`)" placement="bottom" :show-after="500">
        <ElDropdown trigger="click" @command="handleCommand">
          <NuistIconButton icon="ri:code-line" />
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="code-javascript">JavaScript</ElDropdownItem>
              <ElDropdownItem command="code-typescript">TypeScript</ElDropdownItem>
              <ElDropdownItem command="code-python">Python</ElDropdownItem>
              <ElDropdownItem command="code-java">Java</ElDropdownItem>
              <ElDropdownItem command="code-go">Go</ElDropdownItem>
              <ElDropdownItem command="code-rust">Rust</ElDropdownItem>
              <ElDropdownItem command="code-cpp">C++</ElDropdownItem>
              <ElDropdownItem command="code-html">HTML</ElDropdownItem>
              <ElDropdownItem command="code-css">CSS</ElDropdownItem>
              <ElDropdownItem command="code-sql">SQL</ElDropdownItem>
              <ElDropdownItem command="code-shell">Shell</ElDropdownItem>
              <ElDropdownItem command="code-json">JSON</ElDropdownItem>
              <ElDropdownItem command="code-yaml">YAML</ElDropdownItem>
              <ElDropdownItem command="code-plain">纯文本</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </ElTooltip>
      <ElTooltip content="链接 (Ctrl+K)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:link" @click="handleCommand('link')" />
      </ElTooltip>
      <ElTooltip content="图片 (Ctrl+Shift+I)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:image-line" @click="handleCommand('image')" />
      </ElTooltip>
      <ElTooltip content="表格 (Ctrl+Shift+T)" placement="bottom" :show-after="500">
        <NuistIconButton icon="ri:table-line" @click="handleCommand('table')" />
      </ElTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import NuistIconButton from '@/components/core/widget/nuist-icon-button/index.vue'

interface Emits {
  (e: 'command', command: string): void
}

const emit = defineEmits<Emits>()

const handleCommand = (command: string): void => {
  emit('command', command)
}
</script>

<style scoped lang="scss">
.editor-floating-toolbar {
  display: flex;
  justify-content: center;
  pointer-events: none;

  .toolbar-content {
    display: flex;
    align-items: center;
    gap: 2px;
    pointer-events: auto;
    width: fit-content;
    border-radius: 10px;
  }
}

:deep(.el-divider--vertical) {
  margin: 0 6px;
  height: 16px;
}
</style>
