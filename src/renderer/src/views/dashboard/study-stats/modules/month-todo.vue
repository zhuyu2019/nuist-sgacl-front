<template>
  <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4">
    <div class="nuist-card-header">
      <div class="title">
        <h4>本月待办</h4>
        <p>完成率 {{ completionRate }}</p>
      </div>
      <div class="flex items-center gap-2">
        <span class="text-lg cursor-pointer text-g-500 hover:text-theme" @click="prevMonth">
          <NuistSvgIcon icon="ri:arrow-left-s-line" />
        </span>
        <span class="text-sm font-medium text-g-700 min-w-16 text-center"
          >{{ currentYear }}年{{ currentMonth }}月</span
        >
        <span class="text-lg cursor-pointer text-g-500 hover:text-theme" @click="nextMonth">
          <NuistSvgIcon icon="ri:arrow-right-s-line" />
        </span>
      </div>
    </div>
    <div class="calendar-wrapper">
      <div class="weekday-labels">
        <span v-for="w in weekdays" :key="w">{{ w }}</span>
      </div>
      <div class="calendar-grid">
        <div
          v-for="(day, i) in calendarDays"
          :key="i"
          class="cell"
          :class="[day.color, { clickable: day.hasTodo }]"
          :title="day.tooltip"
          @click="day.hasTodo && showDayTodos(day.dateStr)"
        >
          <span v-if="day.label" class="cell-text">{{ day.label }}</span>
        </div>
      </div>
    </div>

    <ElDialog v-model="dialogVisible" :title="dialogTitle" width="400px">
      <div v-if="dialogTodos.length === 0" class="py-4 text-center text-g-400 text-sm">
        暂无待办
      </div>
      <div v-else class="space-y-2">
        <div
          v-for="item in dialogTodos"
          :key="item.id"
          class="flex items-center justify-between py-2 px-3 rounded bg-g-100"
        >
          <div class="flex items-center gap-3 flex-1 min-w-0">
            <ElCheckbox :model-value="!!item.completed" @change="() => toggleDialogTodo(item)" />
            <span class="text-sm truncate" :class="{ 'line-through text-g-400': !!item.completed }">
              {{ item.content }}
            </span>
          </div>
          <ElTag :type="item.completed ? 'success' : 'warning'" size="small">
            {{ item.completed ? '已完成' : '未完成' }}
          </ElTag>
        </div>
      </div>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import { fetchGetMonthTodo, fetchGetTodoList, fetchUpdateTodo } from '@/api/todo-manage'
import mittBus from '@/utils/sys/mittBus'

const weekdays = ['一', '二', '三', '四', '五', '六', '日']
const completionRate = ref('0%')

interface CalendarDay {
  label: string
  color: string
  tooltip: string
  dateStr: string
  hasTodo: boolean
}

const calendarDays = ref<CalendarDay[]>([])
const currentYear = ref(new Date().getFullYear())
const currentMonth = ref(new Date().getMonth() + 1)
const dialogVisible = ref(false)
const dialogTitle = ref('')
const dialogTodos = ref<Api.TodoManage.TodoItem[]>([])

const loadMonth = async () => {
  const year = currentYear.value
  const month = currentMonth.value

  try {
    const rows = await fetchGetMonthTodo(year, month)
    const map = new Map<string, { count: number; completed: number }>()
    rows.forEach((r) => {
      map.set(r.date, { count: r.count, completed: r.completed })
    })
    buildCalendar(year, month, map)
  } catch (error) {
    console.error('加载本月待办失败:', error)
  }
}

const showDayTodos = async (dateStr: string) => {
  dialogTitle.value = `${dateStr} 待办`
  dialogTodos.value = []
  dialogVisible.value = true
  try {
    dialogTodos.value = await fetchGetTodoList(dateStr)
  } catch (error) {
    console.error('加载待办详情失败:', error)
  }
}

const toggleDialogTodo = async (item: Api.TodoManage.TodoItem) => {
  const newVal = item.completed ? 0 : 1
  try {
    await fetchUpdateTodo(item.id, { completed: newVal })
    item.completed = newVal
    loadMonth()
    mittBus.emit('todoUpdated')
  } catch (error) {
    console.error('更新待办失败:', error)
  }
}

const buildCalendar = (
  year: number,
  month: number,
  todoMap: Map<string, { count: number; completed: number }>
) => {
  const firstDay = new Date(year, month - 1, 1)
  const lastDay = new Date(year, month, 0)
  const totalDays = lastDay.getDate()
  const startWeekday = firstDay.getDay() || 7

  const days: CalendarDay[] = []

  for (let i = 1; i < startWeekday; i++) {
    days.push({ label: '', color: 'empty', tooltip: '', dateStr: '', hasTodo: false })
  }

  let completedCount = 0
  let totalCount = 0

  for (let d = 1; d <= totalDays; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const info = todoMap.get(dateStr)

    let color = 'none'
    let tooltip = dateStr
    let hasTodo = false

    if (info) {
      hasTodo = true
      totalCount += info.count
      if (info.completed === info.count) {
        color = 'green'
        completedCount += info.count
        tooltip = `${dateStr}  全部完成(${info.count}项)`
      } else {
        color = 'red'
        completedCount += info.completed
        tooltip = `${dateStr}  完成${info.completed}/${info.count}项`
      }
    }

    days.push({ label: String(d), color, tooltip, dateStr, hasTodo })
  }

  completionRate.value =
    totalCount > 0 ? `${Math.round((completedCount / totalCount) * 100)}%` : '0%'
  calendarDays.value = days
}

const prevMonth = () => {
  if (currentMonth.value === 1) {
    currentMonth.value = 12
    currentYear.value--
  } else {
    currentMonth.value--
  }
  loadMonth()
}

const nextMonth = () => {
  if (currentMonth.value === 12) {
    currentMonth.value = 1
    currentYear.value++
  } else {
    currentMonth.value++
  }
  loadMonth()
}

onMounted(() => {
  loadMonth()
  mittBus.on('todoUpdated', loadMonth)
})

onUnmounted(() => {
  mittBus.off('todoUpdated', loadMonth)
})
</script>

<style lang="scss" scoped>
.calendar-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 8px;
}

.weekday-labels {
  display: grid;
  grid-template-columns: repeat(7, 48px);
  gap: 8px;
  margin-bottom: 6px;
  text-align: center;
  font-size: 12px;
  color: var(--nuist-gray-600);
  font-weight: 500;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 48px);
  gap: 8px;
}

.cell {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;

  &.empty {
    background: transparent;
  }

  &.none {
    background: var(--nuist-gray-200);
  }

  &.green {
    background: #d4edda;
  }

  &.red {
    background: #f8d7da;
  }

  &.clickable {
    cursor: pointer;
  }
}

.cell-text {
  font-size: 12px;
  color: var(--nuist-gray-600);
  line-height: 1;
  pointer-events: none;
}
</style>
