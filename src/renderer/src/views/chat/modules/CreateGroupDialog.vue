<template>
  <ElDialog
    v-model="dialogVisible"
    width="720px"
    align-center
    class="create-group-dialog"
    :close-on-click-modal="false"
    :show-close="false"
  >
    <div class="create-group-panel">
      <section class="candidate-panel">
        <ElInput
          v-model="keyword"
          placeholder="搜索"
          clearable
          :prefix-icon="Search"
          class="candidate-search"
        />

        <div class="candidate-mode-row">
          <span class="candidate-mode-title">选择好友创建</span>
        </div>

        <div class="candidate-section-header">
          <ElIcon class="candidate-section-arrow">
            <ArrowDown />
          </ElIcon>
          <span>最近聊天</span>
        </div>

        <ElScrollbar class="candidate-scrollbar">
          <ElEmpty
            v-if="filteredFriendList.length === 0"
            description="暂无可选择好友"
            :image-size="84"
          />
          <button
            v-for="item in filteredFriendList"
            :key="item.userId || item.id"
            class="candidate-item"
            :class="{ 'is-selected': isSelected(item) }"
            @click="toggleMember(item)"
          >
            <span class="candidate-check">
              <ElIcon v-if="isSelected(item)">
                <Check />
              </ElIcon>
            </span>
            <ElAvatar :size="34" :src="item.avatar">
              {{ item.name.charAt(0) }}
            </ElAvatar>
            <span class="candidate-name truncate">{{ item.name }}</span>
          </button>
        </ElScrollbar>
      </section>

      <section class="selected-panel">
        <div class="selected-header">
          <span>创建群聊</span>
          <span>已选 {{ selectedMembers.length }} 个联系人</span>
        </div>

        <ElScrollbar class="selected-scrollbar">
          <ElEmpty
            v-if="selectedMembers.length === 0"
            description="请选择联系人"
            :image-size="84"
          />
          <div v-for="item in selectedMembers" :key="item.userId || item.id" class="selected-item">
            <ElAvatar :size="34" :src="item.avatar">
              {{ item.name.charAt(0) }}
            </ElAvatar>
            <span class="selected-name truncate">{{ item.name }}</span>
            <ElButton
              text
              circle
              :icon="CircleCloseFilled"
              class="selected-remove"
              @click="removeMember(item)"
            />
          </div>
        </ElScrollbar>

        <div class="selected-footer">
          <ElButton
            type="primary"
            :loading="submitting"
            :disabled="selectedMembers.length === 0"
            @click="handleSubmit"
          >
            确定
          </ElButton>
          <ElButton @click="dialogVisible = false">取消</ElButton>
        </div>
      </section>
    </div>
  </ElDialog>
</template>

<script setup lang="ts">
import { ArrowDown, Check, CircleCloseFilled, Search } from '@element-plus/icons-vue'
import { fetchCreateChatGroup } from '@/api/chat'

interface Props {
  visible: boolean
  friendList?: Api.Chat.ContactItem[]
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'submit'): void
}

const props = withDefaults(defineProps<Props>(), {
  friendList: () => []
})
const emit = defineEmits<Emits>()

const keyword = ref('')
const submitting = ref(false)
const selectedMembers = ref<Api.Chat.ContactItem[]>([])

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const friendCandidates = computed(() =>
  props.friendList.filter((item) => item.userId && item.conversationId)
)

const filteredFriendList = computed(() => {
  const normalizedKeyword = keyword.value.trim().toLowerCase()
  if (!normalizedKeyword) return friendCandidates.value
  return friendCandidates.value.filter((item) =>
    `${item.name} ${item.email} ${item.lastMessage}`.toLowerCase().includes(normalizedKeyword)
  )
})

const selectedIds = computed(() => new Set(selectedMembers.value.map((item) => item.userId)))

const isSelected = (item: Api.Chat.ContactItem) => selectedIds.value.has(item.userId)

const toggleMember = (item: Api.Chat.ContactItem) => {
  if (isSelected(item)) {
    removeMember(item)
    return
  }
  selectedMembers.value = [...selectedMembers.value, item]
}

const removeMember = (item: Api.Chat.ContactItem) => {
  selectedMembers.value = selectedMembers.value.filter((member) => member.userId !== item.userId)
}

const resetState = () => {
  keyword.value = ''
  selectedMembers.value = []
}

const buildGroupName = () => {
  return selectedMembers.value
    .slice(0, 3)
    .map((item) => item.name)
    .join('、')
}

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      resetState()
    }
  }
)

const handleSubmit = async () => {
  if (selectedMembers.value.length === 0) return

  submitting.value = true
  try {
    await fetchCreateChatGroup({
      name: buildGroupName() || '新建群聊',
      memberUserIds: selectedMembers.value.map((item) => item.userId)
    })
    ElMessage.success('群聊创建成功')
    dialogVisible.value = false
    emit('submit')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped lang="scss">
.create-group-panel {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  min-height: 480px;
  overflow: hidden;
  background: #fff;
}

.candidate-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-right: 1px solid var(--nuist-gray-200);
  background: #fff;
}

.candidate-search {
  padding: 16px 16px 10px;

  :deep(.el-input__wrapper) {
    border: 1px solid var(--nuist-gray-200);
    border-radius: 8px;
    box-shadow: none;
    background: var(--nuist-gray-100);
  }
}

.candidate-mode-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 42px;
  padding: 0 16px;
  border-bottom: 1px solid var(--nuist-gray-200);
}

.candidate-mode-title {
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
}

.candidate-section-header {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 42px;
  padding: 0 18px;
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
}

.candidate-section-arrow {
  color: var(--nuist-gray-600);
  font-size: 13px;
}

.candidate-scrollbar,
.selected-scrollbar {
  flex: 1;
  min-height: 0;
}

.candidate-item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 48px;
  padding: 6px 16px;
  border: none;
  background: transparent;
  cursor: pointer;
  transition: background 0.16s ease;

  &:hover {
    background: color-mix(in srgb, var(--theme-color) 6%, white);
  }

  &.is-selected {
    background: color-mix(in srgb, var(--theme-color) 8%, white);
  }
}

.candidate-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin-right: 10px;
  border: 1px solid var(--nuist-gray-300);
  border-radius: 999px;
  color: #fff;
  font-size: 11px;
}

.candidate-item.is-selected .candidate-check {
  border-color: var(--theme-color);
  background: var(--theme-color);
}

.candidate-name {
  min-width: 0;
  margin-left: 10px;
  color: var(--nuist-gray-900);
  font-size: 14px;
}

.selected-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #fff;
}

.selected-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 54px;
  padding: 0 20px;
  color: var(--nuist-gray-900);
  font-size: 14px;

  span:last-child {
    color: var(--nuist-gray-600);
    font-size: 13px;
  }
}

.selected-item {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 54px;
  padding: 0 20px;
}

.selected-name {
  min-width: 0;
  flex: 1;
  color: var(--nuist-gray-900);
  font-size: 14px;
}

.selected-remove {
  width: 24px;
  height: 24px;
  color: var(--nuist-gray-500);
  background: transparent !important;

  &:hover {
    color: var(--el-color-danger);
    background: var(--nuist-gray-100) !important;
  }
}

.selected-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 20px 0;
}

:global(.create-group-dialog .el-dialog__header) {
  display: none;
  height: 0;
  margin: 0;
  padding: 0;
}

:global(.create-group-dialog .el-dialog__body) {
  padding: 0;
}

:global(.create-group-dialog.el-dialog) {
  overflow: hidden;
  border-radius: 8px;
}
</style>
