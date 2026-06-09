<template>
  <div
    class="chat-sidebar box-border w-[16.5rem] h-full py-5 pl-2.5 pr-0 border-r border-g-300 max-md:w-full max-md:h-42 max-md:border-r-0"
  >
    <div class="pb-5 pr-5 max-md:!hidden">
      <div class="chat-search-row">
        <ElInput
          :model-value="searchQuery"
          placeholder="搜索联系人"
          :prefix-icon="Search"
          clearable
          @update:model-value="emit('update:searchQuery', $event)"
        />
        <ElDropdown
          trigger="hover"
          placement="bottom-end"
          @command="emit('contact-action', $event)"
        >
          <NuistIconButton icon="ri:add-line" class="chat-search-add-btn" />
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem command="add-friend">添加好友</ElDropdownItem>
              <ElDropdownItem command="create-group-chat">新建群聊</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </div>

      <template v-if="activeNav === 'messages'">
        <ElDropdown trigger="click" placement="bottom-start">
          <span class="mt-5 c-p text-sm text-g-700">
            消息列表
            <ElIcon class="el-icon--right">
              <ArrowDown />
            </ElIcon>
          </span>
          <template #dropdown>
            <ElDropdownMenu>
              <ElDropdownItem>按时间排序</ElDropdownItem>
              <ElDropdownItem>按名称排序</ElDropdownItem>
              <ElDropdownItem>全部标为已读</ElDropdownItem>
            </ElDropdownMenu>
          </template>
        </ElDropdown>
      </template>
      <template v-else>
        <div class="friend-segment mt-5">
          <button
            class="friend-segment-btn"
            :class="{ 'is-active': friendTab === 'friends' }"
            @click="friendTab = 'friends'"
          >
            好友
          </button>
          <button
            class="friend-segment-btn"
            :class="{ 'is-active': friendTab === 'groups' }"
            @click="friendTab = 'groups'"
          >
            群聊
          </button>
        </div>
      </template>
    </div>

    <ElScrollbar
      v-loading="loading"
      class="contact-scrollbar"
      :class="{ 'is-friend-mode': activeNav === 'friends' }"
    >
      <template v-if="activeNav === 'messages'">
        <div
          v-if="messageBoxVisible"
          class="message-box-contact chat-contact-item flex-c px-3 py-2.5 c-p mb-1"
          @click="emit('contact-action', 'message-box')"
        >
          <div class="message-box-avatar mr-3">
            <NuistSvgIcon icon="ri:inbox-2-line" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex-cb mb-0.5 gap-3">
              <span class="text-sm font-medium truncate">消息盒子</span>
              <span class="text-xs text-g-600 shrink-0">{{
                formatSideTime(messageBoxLatest?.createdAt)
              }}</span>
            </div>
            <div class="flex-cb gap-3">
              <span class="overflow-hidden text-xs text-g-600 text-ellipsis whitespace-nowrap">
                {{ messageBoxLatest?.summary || '好友申请、入群邀请与入群申请' }}
              </span>
              <span
                v-if="notificationSummary.pendingCount > 0"
                class="min-w-4 h-4 px-1 rounded-full bg-[var(--el-color-danger)] text-white text-[10px] leading-4 text-center shrink-0"
              >
                {{ notificationSummary.pendingCount }}
              </span>
            </div>
          </div>
        </div>
        <div
          v-for="item in messageContactList"
          :key="item.id"
          class="chat-contact-item message-contact-item flex-c px-3 py-2.5 c-p mb-1"
          :class="{
            'is-active': selectedPerson?.conversationId === item.conversationId,
            'is-pinned': item.pinned
          }"
          @click="emit('select', item)"
          @contextmenu.prevent="showContactMenu($event, item)"
        >
          <div class="relative mr-3">
            <ElAvatar :size="36" :src="item.avatar">
              {{ item.name.charAt(0) }}
            </ElAvatar>
            <div
              v-if="item.type !== 'group'"
              class="absolute right-1 bottom-1 size-2 rounded-full"
              :class="item.online ? 'bg-success/100' : 'bg-error/100'"
            ></div>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex-cb mb-0.5 gap-3">
              <span class="contact-name text-sm font-medium truncate">{{ item.name }}</span>
              <div class="contact-meta">
                <NuistSvgIcon v-if="item.pinned" icon="ri:pushpin-2-fill" class="pin-icon" />
                <span class="text-xs text-g-600 shrink-0">{{ formatSideTime(item.lastTime) }}</span>
              </div>
            </div>
            <div class="flex-cb gap-3">
              <span class="overflow-hidden text-xs text-g-600 text-ellipsis whitespace-nowrap">
                {{ item.lastMessage || getContactSummary(item) || '暂无消息' }}
              </span>
              <span
                v-if="item.unreadCount > 0"
                class="min-w-4 h-4 px-1 rounded-full bg-[var(--el-color-danger)] text-white text-[10px] leading-4 text-center shrink-0"
              >
                {{ item.unreadCount }}
              </span>
            </div>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="friend-flat-list">
          <button
            v-for="item in visibleContactList"
            :key="item.id"
            class="chat-contact-item friend-flat-item flex-c px-3 py-2.5 c-p mb-1"
            :class="{ 'is-active': selectedPerson?.conversationId === item.conversationId }"
            @click="emit('select', item)"
            @dblclick="emit('open-detail', item)"
          >
            <div class="relative mr-3">
              <ElAvatar :size="36" :src="item.avatar">
                {{ item.name.charAt(0) }}
              </ElAvatar>
              <div
                v-if="friendTab === 'friends'"
                class="absolute right-1 bottom-1 size-2 rounded-full"
                :class="item.online ? 'bg-success/100' : 'bg-error/100'"
              ></div>
            </div>
            <div class="flex-1 min-w-0">
              <div class="flex-cb mb-0.5 gap-3">
                <span class="contact-name text-sm font-medium truncate">{{ item.name }}</span>
              </div>
              <div class="flex-cb gap-3">
                <span class="overflow-hidden text-xs text-g-600 text-ellipsis whitespace-nowrap">
                  {{ getContactSummary(item) }}
                </span>
                <span
                  v-if="friendTab === 'groups' && item.unreadCount > 0"
                  class="min-w-4 h-4 px-1 rounded-full bg-[var(--el-color-danger)] text-white text-[10px] leading-4 text-center shrink-0"
                >
                  {{ item.unreadCount }}
                </span>
              </div>
            </div>
          </button>
        </div>
      </template>

      <ElEmpty
        v-if="!loading && emptyVisible"
        :description="
          activeNav === 'messages'
            ? '暂无消息会话'
            : friendTab === 'friends'
              ? '暂无好友联系人'
              : '暂无群聊'
        "
      />
    </ElScrollbar>

    <NuistMenuRight
      ref="contactMenuRef"
      :menu-items="contactMenuItems"
      :menu-width="136"
      @select="handleContactMenuSelect"
    />
  </div>
</template>

<script setup lang="ts">
import { ArrowDown, Search } from '@element-plus/icons-vue'
import NuistMenuRight, {
  type MenuItemType
} from '@/components/core/others/nuist-menu-right/index.vue'

interface Props {
  activeNav: 'messages' | 'friends'
  searchQuery: string
  loading: boolean
  personList: Api.Chat.ContactItem[]
  conversationList: Api.Chat.ConversationItem[]
  notificationSummary: Api.Chat.NotificationList
  selectedPerson: SidebarContactItem | null
  formatSideTime: (time?: string) => string
}

interface SidebarContactItem extends Api.Chat.ContactItem {
  type?: 'single' | 'group'
  pinned?: boolean
}

type ContactMenuRef = {
  show: (event: MouseEvent) => void
  hide: () => void
}

const props = defineProps<Props>()

const emit = defineEmits<{
  (e: 'update:searchQuery', value: string): void
  (e: 'select', person: Api.Chat.ContactItem): void
  (e: 'contact-action', command: string): void
  (e: 'contact-context-command', command: string, person: Api.Chat.ContactItem): void
  (e: 'open-detail', person: Api.Chat.ContactItem): void
}>()

const friendTab = ref<'friends' | 'groups'>('friends')
const contextContact = ref<SidebarContactItem | null>(null)
const contactMenuRef = ref<ContactMenuRef>()

const normalizedKeyword = computed(() => props.searchQuery.trim().toLowerCase())

const matchesKeyword = (text?: string) => {
  const keyword = normalizedKeyword.value
  if (!keyword) return true
  return (text || '').toLowerCase().includes(keyword)
}

const sortByName = (items: SidebarContactItem[]) =>
  [...items].sort((a, b) => (a.name || '').localeCompare(b.name || '', 'zh-Hans-CN'))

const conversationToContact = (item: Api.Chat.ConversationItem): SidebarContactItem => ({
  id: item.id,
  userId: item.peerUserId || '',
  name: item.name || '未命名会话',
  nickName: item.nickName || item.name || '',
  remark: item.remark || '',
  avatar: item.avatar,
  email: '',
  phone: '',
  introduction: item.description || '',
  online: item.online,
  lastMessage: item.lastMessage,
  lastTime: item.lastTime,
  unreadCount: item.unreadCount,
  conversationId: item.id,
  type: item.type,
  pinned: item.pinned
})

const messageContactList = computed(() =>
  props.conversationList
    .map(conversationToContact)
    .filter((item) =>
      matchesKeyword(`${item.name} ${item.nickName} ${item.remark} ${item.lastMessage}`)
    )
)

const messageBoxLatest = computed(() => props.notificationSummary.records?.[0] || null)

const messageBoxVisible = computed(() => {
  if (props.notificationSummary.total > 0 || props.notificationSummary.pendingCount > 0) return true
  return matchesKeyword('消息盒子 好友申请 入群邀请 入群申请')
})

const groupContacts = computed<SidebarContactItem[]>(() =>
  sortByName(
    props.conversationList
      .filter((item) => item.type === 'group')
      .map(conversationToContact)
      .filter((item) => matchesKeyword(`${item.name} ${item.introduction}`))
  )
)

const friendContacts = computed<SidebarContactItem[]>(() =>
  sortByName(
    props.personList
      .map((item) => ({ ...item, type: 'single' as const }))
      .filter((item) =>
        matchesKeyword(
          `${item.name} ${item.nickName} ${item.remark} ${item.email} ${item.introduction}`
        )
      )
  )
)

const visibleContactList = computed(() =>
  friendTab.value === 'friends' ? friendContacts.value : groupContacts.value
)

const emptyVisible = computed(() => {
  if (props.activeNav === 'messages')
    return messageContactList.value.length === 0 && !messageBoxVisible.value
  return visibleContactList.value.length === 0
})

const contactMenuItems = computed<MenuItemType[]>(() => [
  {
    key: 'pin',
    label: contextContact.value?.pinned ? '取消置顶' : '置顶',
    icon: contextContact.value?.pinned ? 'ri:pushpin-2-fill' : 'ri:pushpin-2-line'
  },
  { key: 'detail', label: '查看信息', icon: 'ri:information-line', showLine: true },
  { key: 'remove', label: '移出消息列表', icon: 'ri:close-circle-line' }
])

const getContactSummary = (item: SidebarContactItem) => {
  return item.introduction || ''
}

const showContactMenu = (event: MouseEvent, item: SidebarContactItem) => {
  contextContact.value = item
  contactMenuRef.value?.show(event)
}

const handleContactMenuSelect = (item: MenuItemType) => {
  if (!contextContact.value) return
  emit('contact-context-command', item.key, contextContact.value)
}
</script>

<style scoped lang="scss">
.chat-sidebar {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  min-height: 0;
  background: #fff;
}

.contact-scrollbar {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__view) {
    padding-right: 14px;
  }

  &.is-friend-mode {
    :deep(.el-scrollbar__view) {
      padding: 0 10px 8px 0;
    }
  }
}

.chat-search-row {
  display: flex;
  align-items: center;
  gap: 8px;

  :deep(.el-input) {
    flex: 1;
    min-width: 0;
  }

  :deep(.el-input__wrapper) {
    min-height: 32px;
    padding: 0 11px;
  }

  :deep(.el-input__inner) {
    height: 30px;
    line-height: 30px;
  }
}

.chat-search-add-btn {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: var(--nuist-gray-100) !important;

  &:hover {
    background: var(--nuist-gray-200) !important;
  }
}

.friend-segment {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  padding: 4px;
  background: var(--nuist-gray-100);
  border-radius: 10px;
  gap: 4px;
}

.friend-segment-btn {
  height: 32px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: var(--nuist-gray-700);
  font-size: 14px;
  cursor: pointer;

  &.is-active {
    background: #fff;
    color: var(--theme-color);
    box-shadow: 0 1px 2px rgb(15 23 42 / 6%);
  }
}

.friend-flat-list {
  display: flex;
  flex-direction: column;
}

.chat-contact-item {
  position: relative;
  min-width: 0;
  width: 100%;
  border: none;
  border-radius: 8px;
  background: transparent;
  text-align: left;
  transition:
    background 0.16s ease,
    box-shadow 0.16s ease,
    color 0.16s ease;

  &:hover {
    background: color-mix(in srgb, var(--theme-color) 6%, white);
  }

  &.is-active {
    background: color-mix(in srgb, var(--theme-color) 12%, white);
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--theme-color) 18%, transparent);

    .contact-name {
      color: var(--theme-color);
    }
  }

  &.is-pinned {
    background: color-mix(in srgb, var(--theme-color) 4%, white);
  }

  &.is-pinned.is-active {
    background: color-mix(in srgb, var(--theme-color) 13%, white);
  }
}

.friend-flat-item {
  min-height: 56px;
}

.contact-meta {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 5px;
}

.pin-icon {
  color: var(--theme-color);
  font-size: 13px;
}

.message-box-contact {
  min-width: 0;
}

.message-box-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 18px;
}
</style>
