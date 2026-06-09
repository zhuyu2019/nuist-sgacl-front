<template>
  <div class="page-content chat-ui flex !p-0 max-md:flex-col">
    <div class="chat-sidebar-shell">
      <ChatNavRail
        :active-nav="activeNav"
        @change="handleNavChange"
        @settings="handleOpenSettings"
      />
      <ChatSidebar
        v-model:search-query="searchQuery"
        :active-nav="activeNav"
        :loading="contactLoading"
        :person-list="personList"
        :conversation-list="conversationList"
        :notification-summary="notificationSummary"
        :selected-person="selectedPerson"
        :format-side-time="formatSideTime"
        @select="selectPerson"
        @contact-action="handleContactAction"
        @contact-context-command="handleConversationContextCommand"
        @open-detail="handleOpenContactDetail"
      />
    </div>

    <ChatConversation
      :current-chat-name="currentChatName"
      :is-group-chat="isGroupChat"
      :is-online="isOnline"
      :loading="messageLoading"
      :sending="messageSending"
      :selected-person="selectedPerson"
      :group-detail="groupDetail"
      :messages="messages"
      :message-text="messageText"
      :pending-share="pendingShare"
      :pending-attachments="pendingAttachments"
      :message-container="messageContainer"
      @update:message-text="messageText = $event"
      @add-files="appendPendingFiles"
      @remove-attachment="removePendingAttachment"
      @remove-share="clearPendingShare"
      @send="sendMessage"
      @open-detail="handleOpenConversationDetail"
    />
  </div>

  <AddFriendDialog v-model:visible="showAddFriendDialog" @submit="handleDialogSubmit" />
  <MessageBoxDialog
    v-model:visible="showMessageBoxDialog"
    @submit="handleDialogSubmit"
    @loaded="handleNotificationLoaded"
  />
  <CreateGroupDialog
    v-model:visible="showCreateGroupDialog"
    :friend-list="personList"
    @submit="handleDialogSubmit"
  />
  <GroupDetailDrawer
    v-model:visible="showGroupDetailDrawer"
    :group-info="detailGroup"
    :friend-list="personList"
    @updated="handleDialogSubmit"
  />
  <GroupDetailDialog v-model:visible="showGroupDetailDialog" :group-info="detailGroup" />
  <FriendDetailDialog
    v-model:visible="showFriendDetailDialog"
    :friend-info="detailPerson"
    @updated="handleDialogSubmit"
  />
  <ElDialog
    v-model="showShareTargetDialog"
    title="选择好友"
    width="420px"
    append-to-body
    class="chat-share-target-dialog"
  >
    <div v-if="pendingShare" class="share-target-preview">
      <span class="share-target-preview-icon">
        <NuistSvgIcon :icon="getShareIcon(pendingShare.source)" />
      </span>
      <span class="share-target-preview-info">
        <span>{{ getShareSourceText(pendingShare.source) }}</span>
        <strong>{{ pendingShare.title }}</strong>
      </span>
    </div>
    <ElScrollbar class="share-target-list">
      <button
        v-for="friend in personList"
        :key="friend.id"
        class="share-target-item"
        :class="{ active: shareTargetFriendId === friend.id, disabled: !friend.conversationId }"
        :disabled="!friend.conversationId"
        @click="shareTargetFriendId = friend.id"
      >
        <ElAvatar :size="34" :src="friend.avatar">{{ friend.name.charAt(0) }}</ElAvatar>
        <span class="share-target-name">
          <span>{{ friend.name }}</span>
          <small v-if="!friend.conversationId">暂无会话</small>
        </span>
      </button>
    </ElScrollbar>
    <template #footer>
      <ElButton @click="cancelShareTarget">取消</ElButton>
      <ElButton type="primary" :disabled="!shareTargetFriendId" @click="confirmShareTarget">
        确定
      </ElButton>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import AddFriendDialog from '@/views/chat/modules/AddFriendDialog.vue'
import CreateGroupDialog from '@/views/chat/modules/CreateGroupDialog.vue'
import ChatConversation from './modules/chat-conversation.vue'
import ChatNavRail from './modules/chat-nav-rail.vue'
import ChatSidebar from './modules/chat-sidebar.vue'
import FriendDetailDialog from './modules/friend-detail-dialog.vue'
import GroupDetailDialog from './modules/group-detail-dialog.vue'
import GroupDetailDrawer from './modules/group-detail-drawer.vue'
import MessageBoxDialog from './modules/message-box-dialog.vue'
import { useChatUi } from './composables/useChatUi'

defineOptions({ name: 'NuistChatUi' })

const {
  activeNav,
  searchQuery,
  contactLoading,
  messageLoading,
  messageSending,
  showAddFriendDialog,
  showMessageBoxDialog,
  showCreateGroupDialog,
  showGroupDetailDrawer,
  showGroupDetailDialog,
  showFriendDetailDialog,
  detailPerson,
  detailGroup,
  notificationSummary,
  selectedPerson,
  messageText,
  pendingShare,
  showShareTargetDialog,
  shareTargetFriendId,
  pendingAttachments,
  personList,
  conversationList,
  groupDetail,
  messages,
  messageContainer,
  currentChatName,
  isGroupChat,
  isOnline,
  formatSideTime,
  handleNavChange,
  handleOpenSettings,
  selectPerson,
  handleContactAction,
  handleOpenConversationDetail,
  handleOpenContactDetail,
  handleConversationContextCommand,
  appendPendingFiles,
  removePendingAttachment,
  clearPendingShare,
  cancelShareTarget,
  confirmShareTarget,
  sendMessage,
  handleDialogSubmit,
  handleNotificationLoaded
} = useChatUi()

const getShareIcon = (source?: string) => {
  const iconMap: Record<string, string> = {
    paper: 'ri:article-line',
    notebook: 'ri:book-2-line',
    note: 'ri:sticky-note-line'
  }
  return iconMap[source || ''] || 'ri:share-forward-line'
}

const getShareSourceText = (source?: string) => {
  const textMap: Record<string, string> = {
    paper: '论文分享',
    notebook: '笔记库分享',
    note: '笔记分享'
  }
  return textMap[source || ''] || '分享'
}
</script>

<style scoped lang="scss">
.chat-ui {
  display: flex;
  width: 100%;
  flex: 1;
  min-height: 0;
  height: 100%;
  overflow: hidden;
  background: #fff;
  border-radius: 0 !important;
  border-top: none !important;
}

.chat-sidebar-shell {
  display: flex;
  flex-shrink: 0;
  min-width: 0;
  height: 100%;
}

:global(.chat-share-target-dialog .el-dialog__body) {
  padding-top: 8px;
}

.share-target-preview {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--theme-color) 6%, #fff);
}

.share-target-preview-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--theme-color) 12%, #fff);
  color: var(--theme-color);
  font-size: 22px;
}

.share-target-preview-info {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 2px;
  color: var(--nuist-gray-500);
  font-size: 12px;

  strong {
    overflow: hidden;
    color: var(--nuist-gray-900);
    font-size: 14px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.share-target-list {
  height: 300px;
  margin-top: 12px;
}

.share-target-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 48px;
  padding: 0 10px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;

  &:hover,
  &.active {
    background: color-mix(in srgb, var(--theme-color) 8%, #fff);
  }

  &.disabled {
    cursor: not-allowed;
    opacity: 0.55;

    &:hover {
      background: transparent;
    }
  }
}

.share-target-name {
  display: flex;
  min-width: 0;
  overflow: hidden;
  flex-direction: column;
  gap: 2px;
  color: var(--nuist-gray-900);
  font-size: 14px;
  text-align: left;
  text-overflow: ellipsis;
  white-space: nowrap;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  small {
    color: var(--nuist-gray-500);
    font-size: 11px;
  }
}
</style>
