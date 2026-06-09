<template>
  <ElDialog
    v-model="dialogVisible"
    width="420px"
    class="chat-group-detail-dialog"
    :show-close="false"
    :close-on-click-modal="true"
  >
    <div class="group-detail-dialog-content">
      <section class="group-profile">
        <ElAvatar :size="58" :src="groupDetail?.avatar || groupInfo?.avatar">
          {{ (groupDetail?.name || groupInfo?.name || '群').charAt(0) }}
        </ElAvatar>
        <div class="group-profile-main">
          <div class="group-name truncate">
            {{ groupDetail?.name || groupInfo?.name || '未命名群聊' }}
          </div>
          <div class="group-sub">{{ groupDetail?.total || 0 }} 位成员</div>
        </div>
      </section>

      <section class="group-section">
        <div class="section-title">群聊简介</div>
        <p class="section-text">
          {{ groupDetail?.description || groupDetail?.notice || '暂无群聊简介' }}
        </p>
      </section>

      <section class="group-section is-members">
        <div class="section-title">群聊成员</div>
        <ElScrollbar v-loading="loading" class="member-scrollbar">
          <div class="member-grid">
            <div v-for="item in groupDetail?.records || []" :key="item.userId" class="member-item">
              <ElAvatar :size="34" :src="item.avatar">
                {{ item.name.charAt(0) }}
              </ElAvatar>
              <span class="member-name truncate">{{ item.name }}</span>
            </div>
          </div>
        </ElScrollbar>
      </section>
    </div>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchGetChatGroupMemberList } from '@/api/chat'

interface Props {
  visible: boolean
  groupInfo: Api.Chat.ContactItem | null
}

interface Emits {
  (e: 'update:visible', value: boolean): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const loading = ref(false)
const groupDetail = ref<Api.Chat.GroupDetail | null>(null)

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const loadGroupDetail = async () => {
  const conversationId = props.groupInfo?.conversationId
  if (!conversationId) return
  loading.value = true
  try {
    groupDetail.value = await fetchGetChatGroupMemberList(conversationId)
  } finally {
    loading.value = false
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      groupDetail.value = null
      void loadGroupDetail()
    }
  }
)
</script>

<style scoped lang="scss">
.group-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 20px;
  border-bottom: 1px solid var(--nuist-gray-200);
}

.group-profile-main {
  min-width: 0;
  flex: 1;
}

.group-name {
  color: var(--nuist-gray-900);
  font-size: 16px;
  font-weight: 600;
}

.group-sub {
  margin-top: 4px;
  color: var(--nuist-gray-500);
  font-size: 12px;
}

.group-section {
  padding: 16px 20px;
  border-bottom: 1px solid var(--nuist-gray-200);

  &.is-members {
    border-bottom: 0;
    padding-bottom: 20px;
  }
}

.section-title {
  margin-bottom: 10px;
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
}

.section-text {
  margin: 0;
  color: var(--nuist-gray-600);
  font-size: 13px;
  line-height: 1.6;
}

.member-scrollbar {
  max-height: 220px;
}

.member-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 14px 8px;
}

.member-item {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.member-name {
  width: 100%;
  color: var(--nuist-gray-700);
  font-size: 12px;
  text-align: center;
}

:global(.chat-group-detail-dialog.el-dialog) {
  padding: 0;
  border-radius: 8px;
  overflow: hidden;
}

:global(.chat-group-detail-dialog .el-dialog__header) {
  display: none;
}

:global(.chat-group-detail-dialog .el-dialog__body) {
  padding: 0;
}
</style>
