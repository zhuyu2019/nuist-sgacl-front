<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4">
    <div class="nuist-card-header">
      <div class="title">
        <h4>今日待办</h4>
        <p>
          待处理
          <span class="text-danger font-medium">{{ pendingCount }}</span>
        </p>
      </div>
      <NuistIconButton icon="ri:add-line" @click="dialogVisible = true" />
    </div>
    <div class="h-[calc(100%-60px)]">
      <ElScrollbar>
        <div
          v-for="item in todoList"
          :key="item.id"
          class="flex-cb h-15 border-b border-g-300 text-sm last:border-b-0"
        >
          <div>
            <p class="text-sm" :class="{ 'line-through text-g-400': !!item.completed }">
              {{ item.content }}
            </p>
          </div>
          <ElCheckbox :model-value="!!item.completed" @change="() => toggleTodo(item)" />
        </div>
        <div v-if="todoList.length === 0" class="py-8 text-center text-g-400 text-sm">
          今日暂无待办
        </div>
      </ElScrollbar>
    </div>

    <ElDialog v-model="dialogVisible" title="新增待办" width="400px" :close-on-click-modal="false">
      <ElInput
        ref="inputRef"
        v-model="newTodo"
        placeholder="请输入待办内容..."
        type="textarea"
        :rows="3"
        @keyup.enter="handleAdd"
      />
      <template #footer>
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" @click="handleAdd">确定</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import { fetchGetTodoList, fetchCreateTodo, fetchUpdateTodo } from '@/api/todo-manage'
import mittBus from '@/utils/sys/mittBus'

const todoList = ref<Api.TodoManage.TodoItem[]>([])
const newTodo = ref('')
const dialogVisible = ref(false)
const inputRef = ref()

const pendingCount = computed(() => todoList.value.filter((t) => !t.completed).length)

const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const loadTodos = async () => {
  try {
    todoList.value = await fetchGetTodoList(today())
  } catch (error) {
    console.error('加载待办失败:', error)
  }
}

const handleAdd = async () => {
  const content = newTodo.value.trim()
  if (!content) return
  try {
    await fetchCreateTodo({ content, date: today() })
    newTodo.value = ''
    dialogVisible.value = false
    loadTodos()
    mittBus.emit('todoUpdated')
  } catch (error) {
    console.error('添加待办失败:', error)
  }
}

const toggleTodo = async (item: Api.TodoManage.TodoItem) => {
  try {
    await fetchUpdateTodo(item.id, { completed: item.completed ? 0 : 1 })
    item.completed = item.completed ? 0 : 1
    mittBus.emit('todoUpdated')
  } catch (error) {
    console.error('更新待办失败:', error)
  }
}

onMounted(() => {
  loadTodos()
  mittBus.on('todoUpdated', loadTodos)
})

onUnmounted(() => {
  mittBus.off('todoUpdated', loadTodos)
})
</script>

<style scoped>
:deep(.nuist-card-header) {
  padding-right: 2px !important;
}

:deep(.el-scrollbar__bar) {
  display: none;
}
</style>
