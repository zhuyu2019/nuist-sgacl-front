<template>
  <ElDrawer
    v-model="drawerVisible"
    title=""
    direction="rtl"
    size="320px"
    class="group-detail-drawer"
    :with-header="false"
  >
    <div class="group-detail">
      <section class="group-profile">
        <div class="group-avatar-wrap">
          <ElAvatar :size="56" :src="groupAvatar" class="group-avatar" @click="triggerAvatarUpload">
            {{ (groupDetail?.name || groupInfo?.name || '群').charAt(0) }}
          </ElAvatar>
          <button
            v-if="canEditGroup"
            class="group-avatar-action"
            type="button"
            @click="triggerAvatarUpload"
          >
            <NuistSvgIcon icon="ri:camera-line" />
          </button>
          <input
            ref="avatarInput"
            type="file"
            accept="image/*"
            class="hidden"
            @change="handleAvatarChange"
          />
        </div>
        <div class="group-profile-main">
          <div v-if="editingName" class="group-name-edit">
            <ElInput v-model="nameDraft" size="small" maxlength="30" />
            <ElButton size="small" type="primary" :loading="savingName" @click="saveGroupName">
              保存
            </ElButton>
          </div>
          <div v-else class="group-name-row">
            <div class="group-name truncate">
              {{ groupDetail?.name || groupInfo?.name || '未命名群聊' }}
            </div>
            <button v-if="canEditGroup" class="group-edit-btn" @click="startEditName">
              <NuistSvgIcon icon="ri:edit-line" />
            </button>
          </div>
          <div class="group-meta">{{ members.length }} 位成员</div>
        </div>
      </section>

      <section class="group-notice">
        <div class="section-title">群公告</div>
        <div class="notice-text">
          {{ groupDetail?.notice || '暂无群公告' }}
        </div>
      </section>

      <section class="group-members">
        <div class="section-title">群成员</div>
        <ElScrollbar v-loading="loading" class="member-scrollbar">
          <div class="member-grid">
            <div v-for="item in members" :key="item.userId" class="member-item">
              <ElAvatar :size="38" :src="item.avatar">
                {{ item.name.charAt(0) }}
              </ElAvatar>
              <span class="member-name truncate">{{ item.name }}</span>
            </div>
            <button class="member-add" @click="inviteVisible = true">
              <ElIcon>
                <Plus />
              </ElIcon>
            </button>
          </div>
        </ElScrollbar>
      </section>
    </div>

    <ElDialog
      v-model="inviteVisible"
      title="邀请成员"
      width="420px"
      append-to-body
      :close-on-click-modal="false"
    >
      <ElInput
        v-model="inviteKeyword"
        placeholder="搜索好友"
        clearable
        :prefix-icon="Search"
        class="invite-search"
      />
      <ElScrollbar class="invite-scrollbar">
        <ElEmpty v-if="inviteCandidates.length === 0" description="暂无可邀请好友" />
        <button
          v-for="item in inviteCandidates"
          :key="item.userId"
          class="invite-item"
          :class="{ 'is-selected': selectedInviteIds.includes(item.userId) }"
          @click="toggleInvite(item.userId)"
        >
          <span class="invite-check">
            <ElIcon v-if="selectedInviteIds.includes(item.userId)">
              <Check />
            </ElIcon>
          </span>
          <ElAvatar :size="34" :src="item.avatar">
            {{ item.name.charAt(0) }}
          </ElAvatar>
          <div class="invite-info">
            <div class="invite-name truncate">{{ item.name }}</div>
            <div class="invite-email truncate">{{ item.email || '暂无邮箱' }}</div>
          </div>
        </button>
      </ElScrollbar>
      <template #footer>
        <ElButton @click="inviteVisible = false">取消</ElButton>
        <ElButton
          type="primary"
          :loading="inviting"
          :disabled="selectedInviteIds.length === 0"
          @click="handleInvite"
        >
          邀请
        </ElButton>
      </template>
    </ElDialog>
  </ElDrawer>
</template>

<script setup lang="ts">
import { Check, Plus, Search } from '@element-plus/icons-vue'
import {
  fetchGetChatGroupMemberList,
  fetchInviteChatGroupMembers,
  fetchUpdateChatGroup
} from '@/api/chat'

interface Props {
  visible: boolean
  groupInfo: Api.Chat.ContactItem | null
  friendList: Api.Chat.ContactItem[]
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'updated'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const loading = ref(false)
const inviting = ref(false)
const savingName = ref(false)
const savingAvatar = ref(false)
const inviteVisible = ref(false)
const inviteKeyword = ref('')
const avatarInput = ref<HTMLInputElement>()
const members = ref<Api.Chat.GroupMemberItem[]>([])
const groupDetail = ref<Api.Chat.GroupDetail | null>(null)
const selectedInviteIds = ref<string[]>([])
const editingName = ref(false)
const nameDraft = ref('')

const drawerVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const memberUserIds = computed(() => new Set(members.value.map((item) => item.userId)))
const canEditGroup = computed(() => groupDetail.value?.currentUserRole === 'owner')
const groupAvatar = computed(() => groupDetail.value?.avatar || props.groupInfo?.avatar || '')

const inviteCandidates = computed(() => {
  const keyword = inviteKeyword.value.trim().toLowerCase()
  return props.friendList
    .filter((item) => item.userId && !memberUserIds.value.has(item.userId))
    .filter((item) => {
      if (!keyword) return true
      return `${item.name} ${item.email}`.toLowerCase().includes(keyword)
    })
})

const loadMembers = async () => {
  const conversationId = props.groupInfo?.conversationId
  if (!conversationId) return
  loading.value = true
  try {
    const res = await fetchGetChatGroupMemberList(conversationId)
    groupDetail.value = res
    members.value = res.records || []
  } finally {
    loading.value = false
  }
}

const startEditName = () => {
  nameDraft.value = groupDetail.value?.name || props.groupInfo?.name || ''
  editingName.value = true
}

const saveGroupName = async () => {
  const conversationId = props.groupInfo?.conversationId
  const name = nameDraft.value.trim()
  if (!conversationId || !name) {
    ElMessage.warning('请输入群聊名称')
    return
  }
  savingName.value = true
  try {
    await fetchUpdateChatGroup(conversationId, { name })
    editingName.value = false
    await loadMembers()
    ElMessage.success('群聊名称已更新')
    emit('updated')
  } finally {
    savingName.value = false
  }
}

const triggerAvatarUpload = () => {
  if (!canEditGroup.value) return
  avatarInput.value?.click()
}

const handleAvatarChange = async (event: Event) => {
  const conversationId = props.groupInfo?.conversationId
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!conversationId || !file) return

  savingAvatar.value = true
  try {
    const { uploadImage } = await import('@/api/upload')
    const res = await uploadImage(file, 'avatar')
    await fetchUpdateChatGroup(conversationId, { avatar: res.url })
    await loadMembers()
    ElMessage.success('群头像已更新')
    emit('updated')
  } finally {
    savingAvatar.value = false
    target.value = ''
  }
}

const toggleInvite = (userId: string) => {
  if (selectedInviteIds.value.includes(userId)) {
    selectedInviteIds.value = selectedInviteIds.value.filter((item) => item !== userId)
    return
  }
  selectedInviteIds.value = [...selectedInviteIds.value, userId]
}

const handleInvite = async () => {
  const conversationId = props.groupInfo?.conversationId
  if (!conversationId || selectedInviteIds.value.length === 0) return
  inviting.value = true
  try {
    await fetchInviteChatGroupMembers(conversationId, {
      memberUserIds: selectedInviteIds.value
    })
    selectedInviteIds.value = []
    inviteVisible.value = false
    ElMessage.success('邀请已发送，等待对方确认')
    emit('updated')
  } finally {
    inviting.value = false
  }
}

watch(
  () => props.visible,
  (visible) => {
    if (visible) {
      void loadMembers()
      return
    }
    inviteVisible.value = false
    inviteKeyword.value = ''
    selectedInviteIds.value = []
    editingName.value = false
  }
)

watch(
  () => props.groupInfo?.conversationId,
  () => {
    if (props.visible) void loadMembers()
  }
)
</script>

<style scoped lang="scss">
.group-detail {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.group-profile {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 22px 20px;
  border-bottom: 1px solid var(--nuist-gray-200);
}

.group-avatar-wrap {
  position: relative;
  flex-shrink: 0;
  width: 56px;
  height: 56px;
}

.group-avatar {
  cursor: pointer;
}

.group-avatar-action {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  color: #fff;
  cursor: pointer;
  background: var(--el-color-primary);
  border: 2px solid #fff;
  border-radius: 50%;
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

.group-name-row,
.group-name-edit {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.group-name-row .group-name {
  min-width: 0;
}

.group-edit-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--nuist-gray-500);
  cursor: pointer;

  &:hover {
    background: var(--nuist-gray-100);
    color: var(--theme-color);
  }
}

.group-meta {
  margin-top: 5px;
  color: var(--nuist-gray-500);
  font-size: 12px;
}

.group-members {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  padding: 18px 18px 0;
}

.group-notice {
  padding: 16px 18px;
  border-bottom: 1px solid var(--nuist-gray-200);
}

.notice-text {
  min-height: 42px;
  color: var(--nuist-gray-600);
  font-size: 13px;
  line-height: 1.6;
}

.section-title {
  margin-bottom: 14px;
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
}

.member-scrollbar {
  flex: 1;
  min-height: 0;
}

.member-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px 10px;
  padding-bottom: 18px;
}

.member-item,
.member-add {
  display: flex;
  align-items: center;
  flex-direction: column;
  min-width: 0;
  gap: 7px;
}

.member-name {
  width: 100%;
  color: var(--nuist-gray-700);
  font-size: 12px;
  text-align: center;
}

.member-add {
  justify-content: center;
  width: 42px;
  height: 42px;
  margin: 0 auto;
  border: 1px dashed var(--nuist-gray-300);
  border-radius: 10px;
  background: var(--nuist-gray-100);
  color: var(--nuist-gray-600);
  cursor: pointer;

  &:hover {
    border-color: var(--theme-color);
    color: var(--theme-color);
  }
}

.invite-search {
  margin-bottom: 12px;
}

.invite-scrollbar {
  height: 320px;
}

.invite-item {
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 52px;
  padding: 8px 10px;
  border: none;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;

  &:hover,
  &.is-selected {
    background: color-mix(in srgb, var(--theme-color) 7%, white);
  }
}

.invite-check {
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

.invite-item.is-selected .invite-check {
  border-color: var(--theme-color);
  background: var(--theme-color);
}

.invite-info {
  min-width: 0;
  margin-left: 10px;
}

.invite-name {
  color: var(--nuist-gray-900);
  font-size: 14px;
}

.invite-email {
  margin-top: 2px;
  color: var(--nuist-gray-500);
  font-size: 12px;
}

:global(.group-detail-drawer .el-drawer__body) {
  padding: 0;
}

:global(.group-detail-drawer),
:global(.group-detail-drawer *),
:global(.group-detail-drawer .el-drawer__body) {
  -webkit-app-region: no-drag;
}
</style>
