<template>
  <ElDialog
    v-model="dialogVisible"
    width="360px"
    class="friend-detail-dialog"
    :show-close="false"
    :close-on-click-modal="true"
  >
    <div class="friend-detail">
      <section class="friend-profile">
        <ElAvatar :size="58" :src="friendInfo?.avatar">
          {{ (friendInfo?.name || '友').charAt(0) }}
        </ElAvatar>
        <div class="friend-profile-main">
          <div class="friend-name truncate">{{ friendInfo?.name || '未命名用户' }}</div>
          <div class="friend-sub truncate">{{ friendInfo?.nickName || '暂无昵称' }}</div>
        </div>
      </section>

      <section class="friend-info">
        <div class="info-row">
          <span class="info-label">备注</span>
          <div v-if="editingRemark" class="remark-edit">
            <ElInput v-model="remarkDraft" size="small" maxlength="30" clearable />
            <ElButton size="small" type="primary" :loading="saving" @click="saveRemark">
              保存
            </ElButton>
          </div>
          <button v-else class="info-value editable" @click="startEditRemark">
            <span class="truncate">{{ friendInfo?.remark || '添加备注' }}</span>
            <NuistSvgIcon icon="ri:edit-line" />
          </button>
        </div>
        <div class="info-row">
          <span class="info-label">邮箱</span>
          <span class="info-value truncate">{{ friendInfo?.email || '暂无邮箱' }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">电话</span>
          <span class="info-value truncate">{{ friendInfo?.phone || '暂无电话' }}</span>
        </div>
        <div class="info-block">
          <span class="info-label">简介</span>
          <p>{{ friendInfo?.introduction || '暂无简介' }}</p>
        </div>
      </section>
    </div>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchGetChatFriendDetail, fetchUpdateChatFriend } from '@/api/chat'

interface Props {
  visible: boolean
  friendInfo: Api.Chat.ContactItem | null
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'updated'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const saving = ref(false)
const editingRemark = ref(false)
const remarkDraft = ref('')
const detail = ref<Api.Chat.ContactItem | null>(null)

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const friendInfo = computed(() => detail.value || props.friendInfo)

const loadDetail = async () => {
  const userId = props.friendInfo?.userId
  if (!userId) return
  detail.value = await fetchGetChatFriendDetail(userId)
}

const startEditRemark = () => {
  remarkDraft.value = friendInfo.value?.remark || ''
  editingRemark.value = true
}

const saveRemark = async () => {
  const userId = friendInfo.value?.userId
  if (!userId) return
  saving.value = true
  try {
    detail.value = await fetchUpdateChatFriend(userId, { remark: remarkDraft.value.trim() })
    editingRemark.value = false
    ElMessage.success('备注已更新')
    emit('updated')
  } finally {
    saving.value = false
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      editingRemark.value = false
      detail.value = null
      void loadDetail()
    }
  }
)
</script>

<style scoped lang="scss">
.friend-detail {
  background: #fff;
}

.friend-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px;
  border-bottom: 1px solid var(--nuist-gray-200);
}

.friend-profile-main {
  min-width: 0;
  flex: 1;
}

.friend-name {
  color: var(--nuist-gray-900);
  font-size: 16px;
  font-weight: 600;
}

.friend-sub {
  margin-top: 4px;
  color: var(--nuist-gray-500);
  font-size: 12px;
}

.friend-info {
  padding: 14px 20px 20px;
}

.info-row {
  display: flex;
  align-items: center;
  min-height: 38px;
  gap: 12px;
}

.info-label {
  flex-shrink: 0;
  width: 42px;
  color: var(--nuist-gray-500);
  font-size: 12px;
}

.info-value {
  min-width: 0;
  flex: 1;
  color: var(--nuist-gray-800);
  font-size: 13px;
}

.info-value.editable {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 30px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;

  &:hover {
    color: var(--theme-color);
  }
}

.remark-edit {
  display: flex;
  flex: 1;
  gap: 8px;
  min-width: 0;
}

.info-block {
  margin-top: 8px;

  p {
    margin: 8px 0 0;
    color: var(--nuist-gray-700);
    font-size: 13px;
    line-height: 1.6;
  }
}

:global(.friend-detail-dialog.el-dialog) {
  padding: 0;
  border-radius: 8px;
  overflow: hidden;
}

:global(.friend-detail-dialog .el-dialog__header) {
  display: none;
}

:global(.friend-detail-dialog .el-dialog__body) {
  padding: 0;
}
</style>
