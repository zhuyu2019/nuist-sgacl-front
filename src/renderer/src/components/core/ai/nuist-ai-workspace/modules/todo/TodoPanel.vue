<template>
  <aside v-if="props.todos.length" class="todo-panel">
    <div class="todo-panel-header">
      <div>
        <strong>任务列表</strong>
        <span>{{ summary.completed }} / {{ summary.total }} 已完成</span>
      </div>
      <ElButton size="small" text @click="collapsed = !collapsed">
        {{ collapsed ? '展开' : '收起' }}
      </ElButton>
    </div>

    <div v-show="!collapsed" class="todo-panel-progress">
      <div class="progress-track">
        <span :style="{ width: `${progressPercent}%` }" />
      </div>
      <div class="progress-meta">
        <span>{{ summary.in_progress }} 进行中</span>
        <span>{{ summary.pending }} 待处理</span>
      </div>
    </div>

    <ElScrollbar v-show="!collapsed" class="todo-panel-list">
      <div
        v-for="todo in props.todos"
        :key="todo.id"
        :class="['todo-panel-item', `is-${todo.status}`, `level-${todo.level}`]"
      >
        <NuistSvgIcon :icon="getStatusIcon(todo.status)" :size="14" />
        <div class="todo-content">
          <ElTooltip
            :content="getTodoDisplayText(todo)"
            placement="left"
            :show-after="300"
            :disabled="getTodoDisplayText(todo).length <= 18"
          >
            <span>{{ getTodoDisplayText(todo) }}</span>
          </ElTooltip>
        </div>
      </div>
    </ElScrollbar>
  </aside>
</template>

<script setup lang="ts">
import {
  summarizeTodos,
  type TodoItemStatus,
  type TodoPanelItem
} from '../../composables/features/todo-items'

defineOptions({ name: 'TodoPanel' })

const props = defineProps<{
  todos: TodoPanelItem[]
}>()

const collapsed = ref(false)
const summary = computed(() => summarizeTodos(props.todos))
const progressPercent = computed(() => {
  if (!summary.value.total) return 0
  return Math.round((summary.value.completed / summary.value.total) * 100)
})

watch(
  () => props.todos,
  (todos) => {
    if (!todos.length) {
      collapsed.value = false
    }
  },
  { immediate: true, deep: true }
)

const getStatusIcon = (status: TodoItemStatus): string => {
  if (status === 'completed') return 'ri:checkbox-circle-line'
  if (status === 'in_progress') return 'ri:loader-4-line'
  return 'ri:checkbox-blank-circle-line'
}

const getTodoDisplayText = (todo: TodoPanelItem): string => {
  return todo.status === 'in_progress' && todo.activeForm ? todo.activeForm : todo.content
}
</script>

<style scoped lang="scss">
.todo-panel {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  max-height: min(360px, calc(100vh - 220px));
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--el-border-color) 72%, transparent);
  border-radius: 8px;
  background: rgb(255 255 255 / 50%);
  box-shadow: 0 0 30px rgb(0 0 0 / 10%);
  -webkit-backdrop-filter: blur(30px);
  backdrop-filter: blur(30px);
}

:global(.dark) .todo-panel {
  background: rgb(0 0 0 / 50%);
}

.todo-panel-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px 7px;

  strong {
    display: block;
    color: var(--el-text-color-primary);
    font-size: 12px;
    line-height: 17px;
  }

  span {
    display: block;
    margin-top: 1px;
    color: var(--el-text-color-secondary);
    font-size: 10px;
    line-height: 14px;
  }
}

.todo-panel-progress {
  padding: 6px 12px 8px;
}

.progress-track {
  overflow: hidden;
  height: 6px;
  border-radius: 999px;
  background: var(--el-fill-color-light);

  span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--el-color-primary);
    transition: width 0.2s ease;
  }
}

.progress-meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  margin-top: 7px;
  color: var(--el-text-color-placeholder);
  font-size: 10px;
  line-height: 14px;
}

.todo-panel-list {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    max-height: min(486px, calc(100vh - 220px));
  }

  :deep(.el-scrollbar__view) {
    display: grid;
    gap: 6px;
    padding: 7px 12px 12px;
  }
}

.todo-panel-item {
  display: grid;
  grid-template-columns: 16px minmax(0, 1fr);
  gap: 6px;
  align-items: flex-start;
  min-width: 0;
  padding: 7px 8px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  background: color-mix(in srgb, var(--el-fill-color-extra-light) 72%, var(--el-bg-color));

  &.level-1 {
    margin-left: 10px;
  }

  &.is-completed {
    color: var(--el-text-color-secondary);

    svg {
      color: var(--el-color-success);
    }
  }

  &.is-in_progress {
    svg {
      color: color-mix(in srgb, var(--el-color-primary) 68%, var(--el-text-color-secondary));
    }
  }

  &.is-pending svg {
    color: var(--el-text-color-placeholder);
  }
}

.todo-content {
  min-width: 0;

  span {
    display: block;
    overflow: hidden;
    color: var(--el-text-color-primary);
    font-size: 11px;
    line-height: 16px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

@media (max-width: 1200px) {
  .todo-panel {
    max-height: min(320px, calc(100vh - 200px));
  }
}
</style>
