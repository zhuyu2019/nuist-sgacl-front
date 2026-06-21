<template>
  <ElDialog
    v-model="dialogVisible"
    title="消息盒子"
    width="560px"
    align-center
    :close-on-click-modal="false"
  >
    <ElTabs v-model="activeTab" class="message-box-tabs">
      <ElTabPane :label="`全部 ${notificationList.length}`" name="all" />
      <ElTabPane :label="`待处理 ${pendingCount}`" name="pending" />
    </ElTabs>

    <ElScrollbar max-height="430px">
      <div v-if="loading" class="py-8">
        <ElSkeleton :rows="5" animated />
      </div>
      <ElEmpty v-else-if="visibleList.length === 0" description="暂无消息通知" />
      <div v-else class="message-box-list">
        <div v-for="item in visibleList" :key="`${item.type}-${item.id}`" class="message-box-item">
          <div class="message-icon" :class="`is-${item.type}`">
            <NuistSvgIcon :icon="getIcon(item.type)" />
          </div>
          <div class="message-main">
            <div class="message-head">
              <span class="message-title">{{ item.title }}</span>
              <span class="message-time">{{ item.createdAt }}</span>
            </div>
            <div class="message-summary">{{ item.summary }}</div>
            <div v-if="item.remark" class="message-remark">{{ item.remark }}</div>
            <div class="message-meta">
              <ElAvatar :size="22" :src="normalizeAvatar(item.requesterAvatar)">
                {{ (item.requesterName || '用').charAt(0) }}
              </ElAvatar>
              <span class="truncate">{{ item.requesterName || '未知用户' }}</span>
              <span v-if="item.groupName" class="truncate"> / {{ item.groupName }}</span>
            </div>
            <div class="message-actions">
              <template v-if="item.status === 'pending'">
                <ElButton
                  size="small"
                  :loading="actionLoadingKey === getActionKey(item, 'rejected')"
                  @click="handleAction(item, 'rejected')"
                >
                  拒绝
                </ElButton>
                <ElButton
                  size="small"
                  type="primary"
                  :loading="actionLoadingKey === getActionKey(item, 'accepted')"
                  @click="handleAction(item, 'accepted')"
                >
                  同意
                </ElButton>
              </template>
              <span v-else class="message-status" :class="`is-${item.status}`">
                {{ item.status === 'accepted' ? '已同意' : '已拒绝' }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </ElScrollbar>
  </ElDialog>
</template>

<script setup lang="ts">
import { fetchGetChatNotificationList, fetchHandleChatNotification } from '@/api/chat'

interface Props {
  visible: boolean
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'submit'): void
  (e: 'loaded', value: Api.Chat.NotificationList): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const loading = ref(false)
const actionLoadingKey = ref('')
const activeTab = ref<'all' | 'pending'>('all')
const notificationList = ref<Api.Chat.NotificationItem[]>([])
const pendingCount = computed(
  () => notificationList.value.filter((item) => item.status === 'pending').length
)

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const visibleList = computed(() => {
  if (activeTab.value === 'pending') {
    return notificationList.value.filter((item) => item.status === 'pending')
  }
  return notificationList.value
})

const notificationHandleTypeMap: Record<
  Api.Chat.NotificationType,
  Api.Chat.NotificationHandleType
> = {
  friend_request: 'friend-request',
  group_invite: 'group-invite',
  group_join_request: 'group-join-request'
}

const getIcon = (type: Api.Chat.NotificationType) => {
  const iconMap: Record<Api.Chat.NotificationType, string> = {
    friend_request: 'ri:user-add-line',
    group_invite: 'ri:team-line',
    group_join_request: 'ri:group-line'
  }
  return iconMap[type]
}

const normalizeAvatar = (avatar?: string) => {
  if (!avatar) return ''
  if (avatar.startsWith('http')) return avatar
  if (avatar.startsWith('/files/')) {
    const baseUrl =
      import.meta.env.VITE_API_PROXY_URL ||
      import.meta.env.VITE_API_URL ||
      'http://47.117.90.125:8090'
    return `${baseUrl}${avatar}`
  }
  return avatar
}

const getActionKey = (item: Api.Chat.NotificationItem, action: 'accepted' | 'rejected') => {
  return `${item.type}-${item.id}-${action}`
}

const loadNotifications = async () => {
  loading.value = true
  try {
    const res = await fetchGetChatNotificationList()
    notificationList.value = res.records || []
    emit('loaded', res)
  } finally {
    loading.value = false
  }
}

const handleAction = async (item: Api.Chat.NotificationItem, action: 'accepted' | 'rejected') => {
  actionLoadingKey.value = getActionKey(item, action)
  try {
    const res = await fetchHandleChatNotification(notificationHandleTypeMap[item.type], item.id, {
      action
    })
    notificationList.value = res.records || []
    emit('loaded', res)
    ElMessage.success(action === 'accepted' ? '已同意' : '已拒绝')
    emit('submit')
  } finally {
    actionLoadingKey.value = ''
  }
}

watch(
  () => props.visible,
  async (visible) => {
    if (!visible) return
    activeTab.value = 'all'
    await loadNotifications()
  }
)

defineExpose({
  loadNotifications
})
</script>

<style scoped lang="scss">
.message-box-tabs {
  margin-top: -8px;
}

.message-box-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.message-box-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--nuist-gray-200);
  border-radius: 8px;
  background: #fff;
}

.message-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 19px;

  &.is-group_invite {
    background: color-mix(in srgb, var(--el-color-success) 10%, white);
    color: var(--el-color-success);
  }

  &.is-group_join_request {
    background: color-mix(in srgb, var(--el-color-warning) 12%, white);
    color: var(--el-color-warning);
  }
}

.message-main {
  min-width: 0;
  flex: 1;
}

.message-head,
.message-meta,
.message-actions {
  display: flex;
  align-items: center;
}

.message-head {
  justify-content: space-between;
  gap: 12px;
}

.message-title {
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
}

.message-time {
  flex-shrink: 0;
  color: var(--nuist-gray-500);
  font-size: 11px;
}

.message-summary {
  margin-top: 5px;
  color: var(--nuist-gray-700);
  font-size: 13px;
  line-height: 1.5;
}

.message-remark {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 6px;
  background: var(--nuist-gray-100);
  color: var(--nuist-gray-700);
  font-size: 12px;
}

.message-meta {
  gap: 6px;
  min-width: 0;
  margin-top: 10px;
  color: var(--nuist-gray-500);
  font-size: 12px;
}

.message-actions {
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
}

.message-status {
  color: var(--nuist-gray-500);
  font-size: 12px;

  &.is-accepted {
    color: var(--el-color-success);
  }

  &.is-rejected {
    color: var(--el-color-danger);
  }
}
</style>
