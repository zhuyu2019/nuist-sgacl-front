<template>
  <div class="chat-main box-border flex-1 h-full max-md:h-[calc(70%-30px)]">
    <div v-if="!selectedPerson" class="chat-empty-state">
      <ElEmpty description="请选择联系人" />
    </div>

    <template v-else>
      <div class="chat-conversation-header flex-cb">
        <div class="chat-title-row">
          <span class="text-base font-medium">{{ currentChatName }}</span>
          <div v-if="!isGroupChat" class="flex-c gap-1">
            <div
              class="w-2 h-2 rounded-full"
              :class="isOnline ? 'bg-success/100' : 'bg-danger/100'"
            ></div>
            <span class="text-xs text-g-600">{{ isOnline ? '在线' : '离线' }}</span>
          </div>
        </div>
        <div class="flex-c gap-2">
          <NuistIconButton
            v-if="!isGroupChat"
            icon="ri:phone-line"
            class="chat-action-btn text-g-600"
          />
          <NuistIconButton
            v-if="!isGroupChat"
            icon="ri:video-on-line"
            class="chat-action-btn text-g-600"
          />
          <NuistIconButton
            icon="ri:more-2-fill"
            class="chat-action-btn text-g-600"
            @click="emit('openDetail')"
          />
        </div>
      </div>

      <div class="chat-content">
        <div class="chat-conversation flex flex-col">
          <ElScrollbar ref="messageScrollbarRef" v-loading="loading" class="message-list flex-1">
            <div ref="messageListViewRef" class="message-list-view py-7.5 px-4">
              <template v-if="messages.length > 0">
                <template v-for="message in messages" :key="message.id">
                  <div
                    :class="[
                      'flex gap-2 items-start w-full mb-7.5',
                      message.isMe ? 'flex-row-reverse' : 'flex-row justify-start'
                    ]"
                  >
                    <ElAvatar :size="32" :src="message.senderAvatar" class="flex-shrink-0">
                      {{ (message.senderName || '我').charAt(0) }}
                    </ElAvatar>
                    <div class="message-column" :class="message.isMe ? 'items-end' : 'items-start'">
                      <slot name="messageMeta" :message="message">
                        <div
                          class="message-meta-row"
                          :class="message.isMe ? 'flex-row-reverse' : 'flex-row'"
                        >
                          <span class="message-sender">{{ message.senderName || '我' }}</span>
                          <span
                            v-if="isGroupChat && getRoleText(message.senderRole)"
                            class="message-role"
                          >
                            {{ getRoleText(message.senderRole) }}
                          </span>
                          <span class="message-time">{{ message.time }}</span>
                        </div>
                      </slot>
                      <ElImage
                        v-if="message.contentType === 'image'"
                        :src="normalizeFileUrl(message.content)"
                        :preview-src-list="[normalizeFileUrl(message.content)]"
                        fit="cover"
                        preview-teleported
                        class="message-image"
                      />
                      <div
                        v-else-if="message.contentType === 'mixed'"
                        class="message-mixed-bubble"
                        :class="message.isMe ? 'is-me' : 'is-other'"
                      >
                        <div
                          v-if="getMixedImages(message).length > 0"
                          class="message-mixed-images"
                          :class="{
                            'is-single': getMixedImages(message).length === 1
                          }"
                        >
                          <ElImage
                            v-for="image in getMixedImages(message)"
                            :key="image.url"
                            :src="normalizeFileUrl(image.url)"
                            :preview-src-list="
                              getMixedImages(message).map((item) => normalizeFileUrl(item.url))
                            "
                            fit="cover"
                            preview-teleported
                            class="message-mixed-image"
                          />
                        </div>
                        <div
                          v-if="getMixedText(message)"
                          class="message-mixed-text whitespace-pre-wrap break-words"
                        >
                          {{ getMixedText(message) }}
                        </div>
                      </div>
                      <div
                        v-else-if="message.contentType === 'rich'"
                        class="message-rich-bubble"
                        :class="[
                          message.isMe ? 'is-me' : 'is-other',
                          { 'is-framed': shouldFrameRichMessage(message) }
                        ]"
                      >
                        <div v-if="getRichImageBlocks(message).length > 0" class="message-rich-images">
                          <ElImage
                            v-for="block in getRichImageBlocks(message)"
                            :key="block.attachmentId || block.url || block.localUrl"
                            :src="normalizeFileUrl(block.url || block.localUrl || '')"
                            :preview-src-list="
                              getRichImageBlocks(message).map((item) =>
                                normalizeFileUrl(item.url || item.localUrl || '')
                              )
                            "
                            fit="cover"
                            preview-teleported
                            class="message-rich-image"
                          />
                        </div>
                        <template
                          v-for="block in getRichNonImageBlocks(message)"
                          :key="block.attachmentId || block.title || block.name"
                        >
                          <div
                            v-if="block.type === 'share'"
                            class="message-share-card"
                            :class="{ 'is-imported': isShareImported(block) }"
                          >
                            <span class="message-share-media">
                              <span class="message-share-icon">
                                <NuistSvgIcon :icon="getShareIcon(block.source)" />
                              </span>
                              <span class="message-share-source">
                                {{ getShareSourceText(block.source) }}
                              </span>
                            </span>
                            <span class="message-share-content">
                              <span class="message-share-title">{{ block.title || '未命名分享' }}</span>
                              <span
                                v-if="getShareSummary(block, message.isMe)"
                                class="message-share-summary"
                              >
                                {{ getShareSummary(block, message.isMe) }}
                              </span>
                            </span>
                            <ElButton
                              v-if="!message.isMe"
                              size="small"
                              type="primary"
                              link
                              :loading="importingShareKey === getShareKey(block)"
                              :disabled="isShareImported(block)"
                              @click="importShareBlock(block)"
                            >
                              {{ isShareImported(block) ? '已添加' : '添加' }}
                            </ElButton>
                            <button
                              v-if="message.isMe && canOpenShareSource(block)"
                              class="message-share-source-btn"
                              title="打开来源"
                              @click="openShareSource(block)"
                            >
                              <NuistSvgIcon icon="ri:links-line" />
                            </button>
                          </div>
                          <div v-else-if="block.type === 'video' && block.status === 'ready'">
                            <div v-if="isRichBlockDownloaded(block)" class="message-video-wrap">
                              <video
                                class="message-video"
                                :src="getRichBlockLocalPath(block)"
                                controls
                                controlslist="nofullscreen"
                                disablepictureinpicture
                                preload="metadata"
                                playsinline
                              ></video>
                              <button
                                class="message-video-expand"
                                title="全屏播放"
                                @click="openVideoOverlay(block)"
                              >
                                <NuistSvgIcon icon="ri:fullscreen-line" />
                              </button>
                            </div>
                            <div
                              v-else
                              class="message-media-download"
                              :style="getVideoCoverStyle(block)"
                              @click="downloadRichBlock(block)"
                            >
                              <span class="message-download-mask">
                                <NuistSvgIcon icon="ri:download-2-line" />
                              </span>
                            </div>
                          </div>
                          <div v-else-if="block.type === 'audio' && block.status === 'ready'">
                            <audio
                              v-if="isRichBlockDownloaded(block)"
                              class="message-audio"
                              :src="getRichBlockLocalPath(block)"
                              controls
                            ></audio>
                            <div v-else class="message-file-card is-media-file">
                              <span class="message-file-info">
                                <span class="message-file-name">{{ block.name || block.title }}</span>
                                <span class="message-file-meta">{{ formatFileSize(block.size) }}</span>
                              </span>
                              <button class="message-file-cover" title="下载" @click="downloadRichBlock(block)">
                                <NuistSvgIcon :icon="getBlockIcon(block.type)" />
                                <span class="message-file-cover-mask">
                                  <NuistSvgIcon icon="ri:download-2-line" />
                                </span>
                              </button>
                            </div>
                          </div>
                          <div
                            v-else-if="block.type === 'image' && block.status === 'ready' && block.url"
                            class="message-file-card"
                          >
                            <span class="message-file-info">
                              <span class="message-file-name">{{ block.name || block.title }}</span>
                              <span
                                class="message-file-meta"
                                :class="{ 'is-expired': isRichBlockExpired(block) && !isRichBlockDownloaded(block) }"
                              >
                                {{ getRichBlockFileMeta(block, message) }}
                              </span>
                            </span>
                            <button
                              v-if="!isRichBlockDownloaded(block) && !isRichBlockExpired(block)"
                              class="message-file-cover"
                              title="下载"
                              @click="downloadRichBlock(block)"
                            >
                              <NuistSvgIcon :icon="getBlockIcon(block.type)" />
                              <span class="message-file-cover-mask">
                                <NuistSvgIcon icon="ri:download-2-line" />
                              </span>
                            </button>
                            <span v-else-if="isRichBlockExpired(block)" class="message-file-cover is-expired">
                              <NuistSvgIcon :icon="getBlockIcon(block.type)" />
                            </span>
                          </div>
                          <div
                            v-else-if="block.status === 'ready' && block.url"
                            class="message-file-card"
                            :class="{ 'is-downloaded': isRichBlockDownloaded(block) }"
                          >
                            <span class="message-file-info">
                              <span class="message-file-name">{{ block.name || block.title }}</span>
                              <span
                                class="message-file-meta"
                                :class="{ 'is-expired': isRichBlockExpired(block) && !isRichBlockDownloaded(block) }"
                              >
                                {{ getRichBlockFileMeta(block, message) }}
                              </span>
                            </span>
                            <button
                              v-if="!isRichBlockDownloaded(block) && !isRichBlockExpired(block)"
                              class="message-file-cover"
                              title="下载"
                              @click="downloadRichBlock(block)"
                            >
                              <NuistSvgIcon :icon="getBlockIcon(block.type)" />
                              <span class="message-file-cover-mask">
                                <NuistSvgIcon icon="ri:download-2-line" />
                              </span>
                            </button>
                            <span v-else-if="isRichBlockExpired(block)" class="message-file-cover is-expired">
                              <NuistSvgIcon :icon="getBlockIcon(block.type)" />
                            </span>
                            <span v-else class="message-file-cover is-downloaded">
                              <NuistSvgIcon :icon="getBlockIcon(block.type)" />
                            </span>
                            <button
                              v-if="isRichBlockDownloaded(block)"
                              class="message-file-folder-btn"
                              title="打开所在文件夹"
                              @click="openRichBlockFolder(block)"
                            >
                              <NuistSvgIcon icon="ri:folder-open-line" />
                            </button>
                          </div>
                          <div v-else class="message-file-card is-pending">
                            <span class="message-file-info">
                              <span class="message-file-name">{{ block.name || block.title }}</span>
                              <span class="message-file-meta">
                                {{ getBlockStatusText(block) }}
                              </span>
                              <span
                                v-if="block.status === 'uploading'"
                                class="message-file-progress"
                              >
                                <i :style="{ width: `${block.progress || 0}%` }"></i>
                              </span>
                            </span>
                            <span class="message-file-cover">
                              <NuistSvgIcon :icon="getBlockIcon(block.type)" />
                            </span>
                          </div>
                        </template>
                        <div
                          v-if="getRichText(message)"
                          class="message-rich-text whitespace-pre-wrap break-words"
                          :class="{ 'is-standalone': !shouldFrameRichMessage(message) }"
                        >
                          {{ getRichText(message) }}
                        </div>
                      </div>
                      <div
                        v-else
                        class="py-2.5 px-3.5 text-sm leading-[1.4] rounded-md whitespace-pre-wrap break-words"
                        :class="message.isMe ? '!bg-theme/15' : '!bg-active-color'"
                      >
                        {{ message.content }}
                      </div>
                    </div>
                  </div>
                </template>
              </template>
              <ElEmpty v-else description="暂无消息" />
            </div>
          </ElScrollbar>

          <div class="chat-input-area px-2 pt-1 pb-2" :style="{ height: `${inputAreaHeight}px` }">
            <div class="chat-input-resize-handle" @mousedown="startResize"></div>
            <NuistChatInput
              :model-value="messageText"
              :disabled="sending"
              :has-attachments="pendingAttachments.length > 0 || !!pendingShare"
              placeholder="输入消息"
              @update:model-value="emit('update:messageText', $event)"
              @paste-images="emit('addFiles', $event)"
              @drop-images="emit('addFiles', $event)"
              @paste-files="emit('addFiles', $event)"
              @drop-files="emit('addFiles', $event)"
              @send="emit('send')"
            >
              <template #attachments>
                <div v-if="pendingAttachments.length > 0" class="pending-attachment-list">
                  <div
                    v-for="attachment in pendingAttachments"
                    :key="attachment.id"
                    class="pending-attachment-item"
                  >
                    <img
                      v-if="attachment.type === 'image'"
                      :src="attachment.previewUrl"
                      :alt="attachment.name"
                    />
                    <div v-else class="pending-file-icon">
                      <NuistSvgIcon :icon="getBlockIcon(attachment.type)" />
                    </div>
                    <span v-if="attachment.type !== 'image'" class="pending-file-name">
                      {{ attachment.name }}
                    </span>
                    <button
                      class="pending-image-remove"
                      @click="emit('removeAttachment', attachment.id)"
                    >
                      <NuistSvgIcon icon="ri:close-line" />
                    </button>
                  </div>
                </div>
                <div v-if="pendingShare" class="pending-share-card">
                  <span class="pending-share-media">
                    <span class="pending-share-icon">
                      <NuistSvgIcon :icon="getShareIcon(pendingShare.source)" />
                    </span>
                    <span class="pending-share-label">{{ getShareSourceText(pendingShare.source) }}</span>
                  </span>
                  <span class="pending-share-info">
                    <span class="pending-share-title">{{ pendingShare.title }}</span>
                    <span v-if="getShareSummary(pendingShare)" class="pending-share-summary">
                      {{ getShareSummary(pendingShare) }}
                    </span>
                  </span>
                  <button class="pending-image-remove" @click="emit('removeShare')">
                    <NuistSvgIcon icon="ri:close-line" />
                  </button>
                </div>
              </template>
              <template #prepend>
                <NuistActionButton
                  icon="ri:emotion-happy-line"
                  :size="30"
                  :icon-size="20"
                  shape="rounded"
                  :radius="8"
                  :bordered="false"
                />
                <NuistActionButton
                  icon="ri:scissors-cut-line"
                  :size="30"
                  :icon-size="20"
                  shape="rounded"
                  :radius="8"
                  :bordered="false"
                />
                <NuistActionButton
                  icon="ri:mic-line"
                  :size="30"
                  :icon-size="20"
                  shape="rounded"
                  :radius="8"
                  :bordered="false"
                />
              </template>
              <template #toolbarRight>
                <NuistActionButton
                  icon="ri:history-line"
                  :size="30"
                  :icon-size="20"
                  shape="rounded"
                  :radius="8"
                  :bordered="false"
                />
              </template>
              <template #appendRight>
                <NuistActionButton
                  icon="ri:send-plane-line"
                  text="发送"
                  type="primary"
                  :size="32"
                  :icon-size="16"
                  shape="rounded"
                  :radius="12"
                  :bordered="false"
                  :disabled="
                    (!messageText.trim() && pendingAttachments.length === 0 && !pendingShare) ||
                    sending
                  "
                  @click="emit('send')"
                />
              </template>
            </NuistChatInput>
          </div>
        </div>

        <aside v-if="isGroupChat && groupDetail" class="group-side-panel">
          <section class="group-side-section">
            <button class="group-side-header" @click="emit('openDetail')">
              <span>群公告</span>
              <NuistSvgIcon icon="ri:arrow-right-s-line" />
            </button>
            <div class="group-notice-preview">
              {{ groupDetail.notice || '暂无群公告' }}
            </div>
          </section>
          <section class="group-side-section is-members">
            <div class="group-side-header">
              <span>群聊成员 {{ groupDetail.total }}</span>
              <NuistSvgIcon icon="ri:search-line" />
            </div>
            <ElScrollbar class="group-side-member-scrollbar">
              <div
                v-for="member in groupDetail.records"
                :key="member.userId"
                class="group-side-member"
              >
                <ElAvatar :size="26" :src="member.avatar">
                  {{ member.name.charAt(0) }}
                </ElAvatar>
                <span class="member-name truncate">{{ member.name }}</span>
                <span v-if="getRoleText(member.role)" class="member-role">
                  {{ getRoleText(member.role) }}
                </span>
              </div>
            </ElScrollbar>
          </section>
        </aside>
      </div>
    </template>
    <Teleport to="body">
      <div v-if="videoOverlaySrc" class="chat-video-overlay">
        <button class="chat-video-overlay-close" title="退出全屏" @click="closeVideoOverlay">
          <NuistSvgIcon icon="ri:fullscreen-exit-line" />
        </button>
        <video
          class="chat-video-overlay-player"
          :src="videoOverlaySrc"
          controls
          autoplay
          preload="metadata"
          playsinline
        ></video>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import { useDownloadRecordsStore } from '@/store/modules/downloadRecords'
import NuistChatInput from '@/views/chat/modules/NuistChatInput.vue'
import {
  fetchCreateNotebook,
  fetchGetNotebookList,
  fetchImportNotebookShare,
  fetchImportNoteShare
} from '@/api/note-manage'
import { fetchImportPaperShare } from '@/api/paper-manage'
import { useUserStore } from '@/store/modules/user'

interface Props {
  currentChatName: string
  isGroupChat: boolean
  isOnline: boolean
  loading: boolean
  sending: boolean
  selectedPerson: Api.Chat.ContactItem | null
  groupDetail: Api.Chat.GroupDetail | null
  messages: Api.Chat.MessageItem[]
  messageText: string
  pendingShare: Api.Chat.RichMessageBlock | null
  pendingAttachments: Api.Chat.PendingAttachmentItem[]
  messageContainer: any
}

const props = defineProps<Props>()
const downloadRecordsStore = useDownloadRecordsStore()
const userStore = useUserStore()
const existingLocalFiles = ref<Record<string, boolean>>({})
const videoOverlaySrc = ref('')
const importedShareKeys = ref<Record<string, boolean>>({})
const importingShareKey = ref('')

const emit = defineEmits<{
  (e: 'update:messageText', value: string): void
  (e: 'addFiles', files: File[]): void
  (e: 'removeAttachment', id: string): void
  (e: 'removeShare'): void
  (e: 'send'): void
  (e: 'openDetail'): void
}>()

const messageScrollbarRef = ref()
const messageListViewRef = ref<HTMLElement>()
const inputAreaHeight = ref(166)
const MIN_INPUT_HEIGHT = 154
const MAX_INPUT_HEIGHT = 320
let resizeStartY = 0
let resizeStartHeight = 0
let messageListResizeObserver: ResizeObserver | null = null
let autoScrollUntil = 0

const getRoleText = (role?: string) => {
  const roleMap: Record<string, string> = {
    owner: '群主',
    admin: '管理员',
    member: '群员'
  }
  return role ? roleMap[role] || '' : ''
}

const getBlockIcon = (type?: string) => {
  const iconMap: Record<string, string> = {
    image: 'ri:image-line',
    document: 'ri:file-text-line',
    video: 'ri:video-line',
    audio: 'ri:music-2-line',
    share: 'ri:share-forward-line',
    file: 'ri:file-3-line'
  }
  return iconMap[type || 'file'] || iconMap.file
}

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

const getShareKey = (block: Api.Chat.RichMessageBlock) =>
  `${block.source || 'share'}:${block.sourceId || block.title || ''}`

const getImportedShareStorageKey = () => {
  const userId = userStore.info?.userId || 'anonymous'
  return `nuist-chat-imported-shares:${userId}`
}

const loadImportedShareKeys = () => {
  try {
    const data = JSON.parse(localStorage.getItem(getImportedShareStorageKey()) || '{}')
    importedShareKeys.value = data && typeof data === 'object' ? data : {}
  } catch {
    importedShareKeys.value = {}
  }
}

const persistImportedShareKeys = () => {
  localStorage.setItem(getImportedShareStorageKey(), JSON.stringify(importedShareKeys.value))
}

const getShareSummary = (block: Api.Chat.RichMessageBlock, isMe = true) => {
  if (block.source === 'paper') return isMe ? '已分享' : ''
  return block.summary || ''
}

const isShareImported = (block: Api.Chat.RichMessageBlock) => {
  return importedShareKeys.value[getShareKey(block)] === true
}

const getPaperPdfUrl = (block: Api.Chat.RichMessageBlock) => {
  const payload = block.payload || {}
  return String(payload.pdfUrl || payload.fileUrl || '')
}

const canOpenShareSource = (block: Api.Chat.RichMessageBlock) => {
  if (block.source === 'paper') return Boolean(getPaperPdfUrl(block))
  if (block.source === 'notebook') return Boolean(block.sourceId)
  if (block.source === 'note') return Boolean(block.sourceId && block.payload?.notebookId)
  return false
}

const openShareSource = (block: Api.Chat.RichMessageBlock) => {
  if (block.source === 'paper') {
    const pdfUrl = getPaperPdfUrl(block)
    if (!pdfUrl) {
      ElMessage.warning('未找到论文 PDF')
      return
    }
    window.api?.openPdfReader?.(pdfUrl, block.title || '论文', String(block.sourceId || ''))
    return
  }
  if (block.source === 'notebook') {
    if (!block.sourceId) {
      ElMessage.warning('未找到笔记库')
      return
    }
    window.api?.openNoteEditor?.(String(block.sourceId))
    return
  }
  if (block.source === 'note') {
    const notebookId = block.payload?.notebookId
    if (!notebookId || !block.sourceId) {
      ElMessage.warning('旧分享缺少原始笔记库信息')
      return
    }
    window.api?.openNoteEditor?.(String(notebookId), String(block.sourceId))
  }
}

const markShareImported = (block: Api.Chat.RichMessageBlock) => {
  importedShareKeys.value = {
    ...importedShareKeys.value,
    [getShareKey(block)]: true
  }
  persistImportedShareKeys()
}

const importPaperShare = async (block: Api.Chat.RichMessageBlock) => {
  await fetchImportPaperShare((block.payload || {}) as Api.PaperManage.PaperShareImportParams)
}

const importNotebookShare = async (block: Api.Chat.RichMessageBlock) => {
  await fetchImportNotebookShare(
    (block.payload || {}) as Api.NoteManage.NotebookShareImportParams
  )
}

const importNoteShare = async (block: Api.Chat.RichMessageBlock) => {
  const payload = block.payload || {}
  const notebooks = await fetchGetNotebookList({ current: 1, size: 100 })
  const records = notebooks.records || []
  let selectedNotebookId = records[0]?.id || ''
  const importMode = ref(records.length > 0 ? 'existing' : 'new')
  const selectedNotebook = ref(selectedNotebookId)
  let newNotebookName = `${block.title || payload.title || '分享笔记'}`
  const renderKey = ref(0)
  await ElMessageBox({
    title: '选择导入位置',
    customClass: 'chat-share-import-box',
    message: () =>
      h('div', { class: 'chat-share-import-panel' }, [
        h('div', { class: 'chat-share-import-tip' }, '选择一个笔记库来保存这篇笔记'),
        h(
          ElRadioGroup,
          {
            modelValue: importMode.value,
            'onUpdate:modelValue': (value: string | number | boolean | undefined) => {
              importMode.value = String(value || 'new')
              renderKey.value += 1
            },
            class: 'chat-share-import-radio'
          },
          () => [
            records.length > 0 ? h(ElRadioButton, { value: 'existing' }, () => '已有笔记库') : null,
            h(ElRadioButton, { value: 'new' }, () => '新建笔记库')
          ]
        ),
        h('div', { key: renderKey.value }, [
          importMode.value === 'existing' && records.length > 0
            ? h(
                ElSelect,
                {
                  modelValue: selectedNotebook.value,
                  'onUpdate:modelValue': (value: string) => {
                    selectedNotebook.value = value
                  },
                  class: 'chat-share-import-control',
                  placeholder: '请选择笔记库',
                  filterable: true
                },
                () =>
                  records.map((item) =>
                    h(ElOption, {
                      key: item.id,
                      label: item.name,
                      value: item.id
                    })
                  )
              )
            : h(ElInput, {
                modelValue: newNotebookName,
                'onUpdate:modelValue': (value: string) => {
                  newNotebookName = value
                },
                class: 'chat-share-import-control',
                placeholder: '输入新笔记库名称',
                clearable: true
              })
        ])
      ]),
    confirmButtonText: '添加',
    cancelButtonText: '取消',
    showCancelButton: true,
    beforeClose: (action, _instance, done) => {
      if (action !== 'confirm') {
        done()
        return
      }
      const createNewNotebook = importMode.value === 'new' || records.length === 0
      if (createNewNotebook) {
        newNotebookName = newNotebookName.trim()
        if (!newNotebookName) {
          ElMessage.warning('请输入笔记库名称')
          return
        }
        done()
        return
      }
      if (!selectedNotebook.value) {
        ElMessage.warning('请选择笔记库')
        return
      }
      selectedNotebookId = selectedNotebook.value
      done()
    }
  } as any)
  if (importMode.value === 'new' || records.length === 0) {
    const created = await fetchCreateNotebook({
      name: newNotebookName,
      description: '由聊天分享创建'
    })
    selectedNotebookId = String((created as any)?.id || (created as any)?.notebookId || '')
    if (!selectedNotebookId) {
      const latest = await fetchGetNotebookList({ current: 1, size: 1, name: newNotebookName })
      selectedNotebookId = latest.records?.[0]?.id || ''
    }
  }
  if (!selectedNotebookId) {
    ElMessage.error('未找到目标笔记库')
    return
  }
  await fetchImportNoteShare({
    notebookId: selectedNotebookId,
    title: String(payload.title || block.title || '未命名笔记'),
    content: String(payload.content || '')
  })
}

const importShareBlock = async (block: Api.Chat.RichMessageBlock) => {
  if (isShareImported(block)) return
  const key = getShareKey(block)
  try {
    importingShareKey.value = key
    if (block.source === 'paper') {
      await importPaperShare(block)
    } else if (block.source === 'notebook') {
      await importNotebookShare(block)
    } else if (block.source === 'note') {
      await importNoteShare(block)
    } else {
      ElMessage.warning('暂不支持该分享类型')
      return
    }
    markShareImported(block)
    ElMessage.success('已添加到你的库')
  } finally {
    importingShareKey.value = ''
  }
}

const normalizeFileUrl = (url: string) => {
  if (!url) return ''
  if (url.startsWith('http') || url.startsWith('blob:')) return url
  if (url.startsWith('/files/')) {
    const baseUrl =
      import.meta.env.VITE_API_PROXY_URL ||
      import.meta.env.VITE_API_URL ||
      'http://47.117.90.125:8090'
    return `${baseUrl}${url}`
  }
  return url
}

const getDownloadUrl = (url?: string) => {
  if (!url) return ''
  if (url.startsWith('http')) return url
  if (url.startsWith('/files/')) {
    const baseUrl =
      import.meta.env.VITE_API_PROXY_URL ||
      import.meta.env.VITE_API_URL ||
      window.location.origin
    return `${baseUrl}${url}`
  }
  return url
}

const getComparableUrl = (url?: string) => {
  if (!url) return ''
  try {
    const parsed = new URL(getDownloadUrl(url), window.location.origin)
    return parsed.pathname + parsed.search
  } catch {
    return getDownloadUrl(url)
  }
}

const findDownloadedRecord = (block: Api.Chat.RichMessageBlock) => {
  const downloadUrl = getDownloadUrl(block.url)
  const comparableUrl = getComparableUrl(block.url)
  return downloadRecordsStore.records.find(
    (record) =>
      record.status === 'completed' &&
      record.filePath &&
      (record.url === downloadUrl || getComparableUrl(record.url) === comparableUrl) &&
      existingLocalFiles.value[record.filePath] !== false
  )
}

const getBlockOriginalLocalUrl = (block: Api.Chat.RichMessageBlock) => block.localUrl || ''
const getBlockOriginalLocalPath = (block: Api.Chat.RichMessageBlock) => block.localPath || ''

const isExistingLocalPath = (path: string) => {
  if (!path) return false
  if (path.startsWith('blob:')) return existingLocalFiles.value[path] === true
  return existingLocalFiles.value[path] === true
}

const toPlayableLocalUrl = (path: string) => {
  if (!path) return ''
  if (path.startsWith('blob:') || path.startsWith('http')) return path
  if (path.startsWith('file:')) {
    try {
      const parsed = new URL(path)
      return `nuist-media://local/${encodeURIComponent(parsed.pathname.replace(/^\/([a-zA-Z]:)/, '$1'))}`
    } catch {
      return path
    }
  }
  return `nuist-media://local/${encodeURIComponent(path)}`
}

const isRichBlockDownloaded = (block: Api.Chat.RichMessageBlock) => {
  const localPath = getBlockOriginalLocalPath(block)
  if (localPath) return isExistingLocalPath(localPath)
  const localUrl = getBlockOriginalLocalUrl(block)
  if (localUrl) return isExistingLocalPath(localUrl)
  return Boolean(findDownloadedRecord(block))
}

const getRichBlockLocalPath = (block: Api.Chat.RichMessageBlock) => {
  const local = getBlockOriginalLocalPath(block) || findDownloadedRecord(block)?.filePath || ''
  if (local) return toPlayableLocalUrl(local)
  const localUrl = getBlockOriginalLocalUrl(block)
  return localUrl
}

const getVideoCoverStyle = (block: Api.Chat.RichMessageBlock) => {
  if (!block.thumbnailUrl) return {}
  return {
    backgroundImage: `linear-gradient(rgb(0 0 0 / 18%), rgb(0 0 0 / 18%)), url("${block.thumbnailUrl}")`
  }
}

const getExpireText = (expireAt?: string) => {
  if (!expireAt) return ''
  const expireTime = new Date(expireAt).getTime()
  if (!Number.isFinite(expireTime)) return ''
  const diff = expireTime - Date.now()
  if (diff <= 0) return '已过期'
  const day = 24 * 60 * 60 * 1000
  const hour = 60 * 60 * 1000
  if (diff >= day) return `${Math.ceil(diff / day)}天后过期`
  return `${Math.ceil(diff / hour)}小时后过期`
}

const isRichBlockExpired = (block: Api.Chat.RichMessageBlock) => {
  if (block.status === 'expired') return true
  if (!block.expireAt) return false
  const expireTime = new Date(block.expireAt).getTime()
  return Number.isFinite(expireTime) && expireTime <= Date.now()
}

const getRichBlockFileMeta = (
  block: Api.Chat.RichMessageBlock,
  message?: Api.Chat.MessageItem
) => {
  const parts = [formatFileSize(block.size)]
  if (isRichBlockDownloaded(block)) {
    parts.push(message?.isMe ? '已发送' : '已下载')
  } else {
    parts.push(isRichBlockExpired(block) ? '文件已过期' : getExpireText(block.expireAt))
  }
  return parts.filter(Boolean).join('   ')
}

const downloadRichBlock = (block: Api.Chat.RichMessageBlock) => {
  if (!block.url || block.status !== 'ready') return
  const recordId = `chat-${block.attachmentId || block.id || Date.now()}`
  window.api?.startDownload(
    getDownloadUrl(block.url),
    block.name || block.title || '下载文件',
    recordId,
    'chat'
  )
}

const openRichBlockFolder = (block: Api.Chat.RichMessageBlock) => {
  const localPath = getBlockOriginalLocalPath(block) || findDownloadedRecord(block)?.filePath || ''
  if (!localPath) return
  void window.api?.openDownloadFolder(localPath)
}

const openVideoOverlay = (block: Api.Chat.RichMessageBlock) => {
  const src = getRichBlockLocalPath(block)
  if (!src) return
  videoOverlaySrc.value = src
}

const closeVideoOverlay = () => {
  videoOverlaySrc.value = ''
}

const handleVideoOverlayKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && videoOverlaySrc.value) {
    closeVideoOverlay()
  }
}

const parseMixedMessage = (content: string): Api.Chat.MixedMessageContent => {
  try {
    const data = JSON.parse(content || '{}') as Partial<Api.Chat.MixedMessageContent>
    const images = Array.isArray(data.images)
      ? data.images.filter((item) => item && typeof item.url === 'string' && item.url)
      : []
    return {
      text: typeof data.text === 'string' ? data.text : '',
      images
    }
  } catch {
    return {
      text: content || '',
      images: []
    }
  }
}

const mixedMessageCache = new Map<string, Api.Chat.MixedMessageContent>()

const getMixedMessage = (message: Api.Chat.MessageItem) => {
  const cacheKey = `${message.id}:${message.content}`
  const cached = mixedMessageCache.get(cacheKey)
  if (cached) return cached
  const mixed = parseMixedMessage(message.content)
  mixedMessageCache.set(cacheKey, mixed)
  return mixed
}

const getMixedImages = (message: Api.Chat.MessageItem) => getMixedMessage(message).images

const getMixedText = (message: Api.Chat.MessageItem) => getMixedMessage(message).text

const parseRichMessage = (content: string): Api.Chat.RichMessageContent => {
  try {
    const data = JSON.parse(content || '{}') as Partial<Api.Chat.RichMessageContent>
    return {
      text: typeof data.text === 'string' ? data.text : '',
      blocks: Array.isArray(data.blocks) ? data.blocks : []
    }
  } catch {
    return {
      text: content || '',
      blocks: []
    }
  }
}

const richMessageCache = new Map<string, Api.Chat.RichMessageContent>()

const getRichMessage = (message: Api.Chat.MessageItem) => {
  const cacheKey = `${message.id}:${message.content}`
  const cached = richMessageCache.get(cacheKey)
  if (cached) return cached
  const rich = parseRichMessage(message.content)
  richMessageCache.set(cacheKey, rich)
  return rich
}

const getRichImageBlocks = (message: Api.Chat.MessageItem) =>
  getRichMessage(message).blocks.filter((block) => block.type === 'image')

const getRichNonImageBlocks = (message: Api.Chat.MessageItem) =>
  getRichMessage(message).blocks.filter((block) => block.type !== 'image')

const getRichText = (message: Api.Chat.MessageItem) => getRichMessage(message).text

const shouldFrameRichMessage = (message: Api.Chat.MessageItem) => {
  const rich = getRichMessage(message)
  const hasText = Boolean(rich.text.trim())
  const imageBlocks = rich.blocks.filter((block) => block.type === 'image')
  const nonImageBlocks = rich.blocks.filter((block) => block.type !== 'image')
  return hasText && imageBlocks.length > 0 && nonImageBlocks.length === 0
}

const formatFileSize = (size?: number) => {
  if (!size) return ''
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / 1024 / 1024).toFixed(1)} MB`
}

const getBlockStatusText = (block: Api.Chat.RichMessageBlock) => {
  if (block.status === 'failed') return '上传失败'
  if (block.status === 'expired') return '文件已过期'
  if (block.status === 'uploading') return `上传中 ${block.progress || 0}%`
  return formatFileSize(block.size)
}

const syncMessageContainer = (value?: any) => {
  if (value && props.messageContainer) {
    props.messageContainer.value = value
  }
}

const getMessageWrap = () => messageScrollbarRef.value?.wrapRef as HTMLElement | undefined

const scrollToBottom = (retryCount = 0) => {
  nextTick(() => {
    requestAnimationFrame(() => {
      const scrollbar = messageScrollbarRef.value
      const wrap = getMessageWrap()
      const scrollHeight = wrap?.scrollHeight || 0

      if (scrollbar && wrap && scrollHeight > 0) {
        scrollbar.setScrollTop(scrollHeight)
        wrap.scrollTop = scrollHeight
        if (retryCount < 4) {
          window.setTimeout(() => {
            scrollToBottom(retryCount + 1)
          }, 80)
        }
        return
      }

      if (retryCount < 6) {
        window.setTimeout(() => {
          scrollToBottom(retryCount + 1)
        }, 50)
      }
    })
  })
}

const armAutoScrollToBottom = () => {
  autoScrollUntil = Date.now() + 900
  scrollToBottom()
}

const handleResizeMove = (event: MouseEvent) => {
  const deltaY = resizeStartY - event.clientY
  const nextHeight = resizeStartHeight + deltaY
  inputAreaHeight.value = Math.max(MIN_INPUT_HEIGHT, Math.min(MAX_INPUT_HEIGHT, nextHeight))
}

const stopResize = () => {
  window.removeEventListener('mousemove', handleResizeMove)
  window.removeEventListener('mouseup', stopResize)
  document.body.style.userSelect = ''
}

const startResize = (event: MouseEvent) => {
  resizeStartY = event.clientY
  resizeStartHeight = inputAreaHeight.value
  document.body.style.userSelect = 'none'
  window.addEventListener('mousemove', handleResizeMove)
  window.addEventListener('mouseup', stopResize)
}

watch(
  messageScrollbarRef,
  (value) => {
    syncMessageContainer(value)
  },
  { immediate: true }
)

watch(
  () => [props.selectedPerson?.conversationId, props.messages.length, props.loading] as const,
  ([conversationId, messageCount, loading], [oldConversationId, oldMessageCount]) => {
    if (!conversationId) return
    const conversationChanged = conversationId !== oldConversationId
    const messageCountChanged = messageCount !== oldMessageCount
    const loadingFinished = loading === false

    if (conversationChanged || messageCountChanged || loadingFinished) {
      armAutoScrollToBottom()
    }
  },
  { flush: 'post' }
)

onMounted(() => {
  loadImportedShareKeys()
  window.addEventListener('keydown', handleVideoOverlayKeydown)
  syncMessageContainer(messageScrollbarRef.value)
  if (props.selectedPerson?.conversationId && props.messages.length > 0) {
    armAutoScrollToBottom()
  }
  if (messageListViewRef.value) {
    messageListResizeObserver = new ResizeObserver(() => {
      if (Date.now() <= autoScrollUntil) {
        scrollToBottom()
      }
    })
    messageListResizeObserver.observe(messageListViewRef.value)
  }
  window.api?.onDownloadStarted((data) => {
    if (!data.url) return
    downloadRecordsStore.addRecord({
      id: data.recordId,
      url: data.url,
      name: data.name,
      status: 'downloading',
      progress: 0,
      filePath: ''
    })
  })
  window.api?.onDownloadProgress((data) => {
    downloadRecordsStore.updateProgress(
      data.recordId,
      data.progress,
      data.receivedBytes,
      data.totalBytes
    )
  })
  window.api?.onDownloadComplete((data) => {
    if (data.url && data.name && !downloadRecordsStore.records.some((item) => item.id === data.recordId)) {
      downloadRecordsStore.addRecord({
        id: data.recordId,
        url: data.url,
        name: data.name,
        status: 'completed',
        progress: 100,
        filePath: data.filePath
      })
      return
    }
    downloadRecordsStore.updateStatus(data.recordId, 'completed', data.filePath)
  })
  window.api?.onDownloadError((data) => {
    downloadRecordsStore.updateStatus(data.recordId, 'failed')
  })
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleVideoOverlayKeydown)
  messageListResizeObserver?.disconnect()
  messageListResizeObserver = null
  window.api?.removeDownloadListeners()
})

watch(
  () => [
    props.messages.map((message) => message.content).join('|'),
    downloadRecordsStore.records.map((record) => `${record.filePath}:${record.status}`).join('|')
  ],
  async () => {
    const paths = new Set<string>()
    const next: Record<string, boolean> = { ...existingLocalFiles.value }
    for (const message of props.messages) {
      if (message.contentType !== 'rich') continue
      for (const block of getRichMessage(message).blocks) {
        if (block.localPath) {
          paths.add(block.localPath)
        }
        if (block.localUrl && !block.localUrl.startsWith('blob:')) {
          paths.add(block.localUrl)
        } else if (block.localUrl?.startsWith('blob:')) {
          next[block.localUrl] = false
        }
      }
    }
    downloadRecordsStore.records.forEach((record) => {
      if (record.filePath) paths.add(record.filePath)
    })

    await Promise.all(
      Array.from(paths).map(async (path) => {
        if (path.startsWith('blob:')) {
          next[path] = next[path] === true
          return
        }
        next[path] = (await window.api?.fileExists?.(path)) ?? true
      })
    )
    existingLocalFiles.value = next
  },
  { immediate: true }
)
</script>

<style scoped lang="scss">
.chat-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  height: 100%;
  background: #fff;
}

.chat-conversation-header,
.chat-input-area {
  flex-shrink: 0;
}

.chat-conversation-header {
  min-height: 48px;
  padding: 10px 12px 8px 16px;
  border-bottom: 1px solid var(--nuist-gray-300);
}

.chat-empty-state {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 0;
  background: #fff;
}

.chat-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.chat-action-btn {
  width: 32px !important;
  height: 32px !important;
  border-radius: 6px !important;
  font-size: 20px;

  &:hover {
    background-color: var(--nuist-gray-200) !important;
  }
}

.chat-conversation {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}

.chat-content {
  display: flex;
  flex: 1;
  min-height: 0;
}

.chat-input-area {
  position: relative;
  height: 156px;
  min-height: 138px;
  border-top: 1px solid var(--nuist-gray-200);
}

.chat-input-resize-handle {
  position: absolute;
  top: -3px;
  left: 0;
  width: 100%;
  height: 6px;
  cursor: ns-resize;
}

.message-list {
  flex: 1;
  min-height: 0;
}

.message-column {
  display: flex;
  flex-direction: column;
  max-width: 70%;
}

.message-meta-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 4px;
  color: var(--nuist-gray-600);
  font-size: 12px;
}

.message-sender {
  color: var(--nuist-gray-700);
  font-weight: 500;
}

.message-role,
.member-role {
  flex-shrink: 0;
  padding: 1px 4px;
  border-radius: 4px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 10px;
}

.message-time {
  color: var(--nuist-gray-500);
}

.message-image {
  display: block;
  max-width: 220px;
  max-height: 180px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--nuist-gray-200);
  background: var(--nuist-gray-100);
  cursor: zoom-in;

  :deep(img) {
    display: block;
    max-width: 220px;
    max-height: 180px;
    object-fit: cover;
  }
}

.message-mixed-bubble {
  max-width: 280px;
  padding: 6px;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.45;

  &.is-me {
    background: color-mix(in srgb, var(--theme-color) 14%, #fff);
  }

  &.is-other {
    background: var(--nuist-gray-100);
  }
}

.message-rich-bubble {
  max-width: 320px;
  padding: 0;
  border-radius: 8px;
  font-size: 14px;
  line-height: 1.45;

  &.is-framed {
    padding: 6px;
  }

  &.is-framed.is-me {
    background: color-mix(in srgb, var(--theme-color) 14%, #fff);
  }

  &.is-framed.is-other {
    background: var(--nuist-gray-100);
  }
}

.message-rich-images {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 116px));
  gap: 6px;
}

.message-rich-image {
  display: block;
  width: 116px;
  height: 116px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--nuist-gray-100);
  cursor: zoom-in;

  :deep(img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
}

.message-video {
  display: block;
  width: 280px;
  max-width: 100%;
  height: 158px;
  margin-top: 6px;
  border-radius: 6px;
  background: #000;
  transform: translateZ(0);
  backface-visibility: hidden;
}

.message-audio {
  display: block;
  width: 280px;
  max-width: 100%;
  margin-top: 6px;
}

.message-file-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  width: 228px;
  max-width: 100%;
  min-height: 78px;
  margin-top: 6px;
  padding: 10px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--theme-color) 7%, #fff);
  color: inherit;
  box-shadow: inset 0 0 0 1px rgb(255 255 255 / 58%);

  &.is-pending {
    cursor: default;
  }

  &:hover .message-file-folder-btn {
    opacity: 1;
    pointer-events: auto;
    transform: translateX(0);
  }

  &::after {
    content: '';
    position: absolute;
    top: 0;
    right: -36px;
    width: 36px;
    height: 100%;
  }
}

.message-share-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 280px;
  max-width: 100%;
  min-height: 76px;
  margin-top: 6px;
  padding: 10px;
  border: 1px solid color-mix(in srgb, var(--theme-color) 16%, var(--nuist-gray-200));
  border-radius: 8px;
  background: color-mix(in srgb, var(--theme-color) 7%, #fff);

  &:hover .message-share-source-btn {
    opacity: 1;
    pointer-events: auto;
    transform: translateX(0);
  }

  &::after {
    content: '';
    position: absolute;
    top: 0;
    right: -36px;
    width: 36px;
    height: 100%;
  }
}

.message-share-media,
.pending-share-media {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  flex-direction: column;
  gap: 4px;
  width: 50px;
}

.message-share-icon,
.pending-share-icon {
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

.message-share-content,
.pending-share-info {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.message-share-source,
.pending-share-label {
  color: var(--nuist-gray-500);
  font-size: 11px;
  line-height: 1.1;
  text-align: center;
  white-space: nowrap;
}

.message-share-title,
.pending-share-title {
  overflow: hidden;
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.message-share-summary,
.pending-share-summary {
  overflow: hidden;
  color: var(--nuist-gray-600);
  font-size: 12px;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.message-share-sent {
  flex-shrink: 0;
  color: var(--nuist-gray-500);
  font-size: 12px;
}

.message-share-source-btn {
  position: absolute;
  z-index: 2;
  right: -28px;
  bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: color-mix(in srgb, var(--theme-color) 7%, #fff);
  color: var(--theme-color);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-4px);
  transition:
    opacity 0.16s ease,
    transform 0.16s ease,
    color 0.16s ease;

  &:hover {
    color: var(--theme-color);
  }
}

.message-share-source-btn:hover {
  opacity: 1;
  pointer-events: auto;
  transform: translateX(0);
}

.message-rich-bubble > .message-file-card:first-child,
.message-rich-bubble > .message-video-wrap:first-child,
.message-rich-bubble > .message-audio:first-child {
  margin-top: 0;
}

.message-video-wrap {
  position: relative;
  width: 280px;
  max-width: 100%;
  margin-top: 6px;
}

.message-video-expand {
  position: absolute;
  top: 8px;
  right: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: 0;
  border-radius: 7px;
  background: rgb(0 0 0 / 46%);
  color: #fff;
  cursor: pointer;
  opacity: 0;
  transition:
    opacity 0.16s ease,
    background 0.16s ease;

  .message-video-wrap:hover & {
    opacity: 1;
  }

  &:hover {
    background: rgb(0 0 0 / 68%);
  }
}

.chat-video-overlay {
  position: fixed;
  inset: 0;
  z-index: 10020;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 28px;
  background: #000;
}

.chat-video-overlay-player {
  width: 100%;
  height: 100%;
  background: #000;
  object-fit: contain;
}

.chat-video-overlay-close {
  position: absolute;
  top: 18px;
  right: 18px;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background: rgb(255 255 255 / 12%);
  color: #fff;
  font-size: 20px;
  cursor: pointer;

  &:hover {
    background: rgb(255 255 255 / 22%);
  }
}

.message-file-cover {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  overflow: hidden;
  border: 1px solid var(--nuist-gray-300);
  border-radius: 7px;
  background: color-mix(in srgb, var(--theme-color) 9%, #fff);
  color: var(--theme-color);
  font-size: 22px;
  cursor: pointer;

  &.is-downloaded {
    cursor: default;
  }

  &.is-expired {
    color: var(--el-color-danger);
    cursor: default;
  }
}

button.message-file-cover {
  padding: 0;
}

.message-file-cover-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(0 0 0 / 42%);
  color: #fff;
  font-size: 19px;
  opacity: 0.95;
  transition: background 0.16s ease;

  .message-file-cover:hover & {
    background: color-mix(in srgb, var(--theme-color) 72%, rgb(0 0 0 / 42%));
  }
}

.message-file-folder-btn {
  position: absolute;
  z-index: 2;
  right: -28px;
  bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: color-mix(in srgb, var(--theme-color) 7%, #fff);
  color: var(--theme-color);
  cursor: pointer;
  opacity: 0;
  pointer-events: none;
  transform: translateX(-4px);
  transition:
    opacity 0.16s ease,
    transform 0.16s ease,
    color 0.16s ease;

  &:hover {
    color: var(--theme-color);
  }
}

.message-file-folder-btn:hover {
  opacity: 1;
  pointer-events: auto;
  transform: translateX(0);
}

.message-file-info {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 8px;
}

.message-file-name {
  overflow: hidden;
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.35;
  word-break: break-all;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.message-file-meta {
  color: var(--nuist-gray-500);
  font-size: 12px;

  &.is-expired {
    color: var(--el-color-danger);
  }
}

.message-file-progress {
  position: relative;
  height: 3px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--nuist-gray-200);

  i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--theme-color);
  }
}

.message-media-download {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 280px;
  max-width: 100%;
  height: 158px;
  margin-top: 6px;
  border-radius: 6px;
  background:
    linear-gradient(rgb(0 0 0 / 22%), rgb(0 0 0 / 22%)),
    var(--nuist-gray-300);
  background-position: center;
  background-size: cover;
  color: #fff;
  font-size: 44px;
  cursor: pointer;
}

.message-download-mask {
  display: flex;
  align-items: center;
  justify-content: center;

  :deep(svg) {
    padding: 8px;
    border: 2px solid rgb(255 255 255 / 78%);
    border-radius: 50%;
    background: rgb(0 0 0 / 24%);
  }
}

.message-rich-text {
  clear: both;
  padding: 8px 4px 2px;
  color: var(--nuist-gray-900);

  &.is-standalone {
    margin-top: 6px;
    padding: 8px 12px;
    border-radius: 8px;
    background: var(--nuist-gray-100);
  }
}

.message-column.items-end .message-rich-text.is-standalone {
  background: color-mix(in srgb, var(--theme-color) 14%, #fff);
}

.message-mixed-images {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 112px));
  gap: 6px;

  &.is-single {
    display: block;
  }
}

.message-mixed-image {
  display: block;
  width: 112px;
  height: 112px;
  overflow: hidden;
  border-radius: 6px;
  background: var(--nuist-gray-100);
  cursor: zoom-in;

  :deep(img) {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .is-single & {
    width: auto;
    max-width: 240px;
    height: auto;
    max-height: 190px;

    :deep(img) {
      width: auto;
      max-width: 240px;
      height: auto;
      max-height: 190px;
      object-fit: contain;
    }
  }
}

.message-mixed-text {
  padding: 8px 4px 2px;
  color: var(--nuist-gray-900);
}

.pending-attachment-list {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
  max-height: 66px;
  padding: 4px 0 6px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
}

.pending-attachment-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  min-width: 56px;
  max-width: 180px;
  height: 56px;
  padding: 0 10px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid var(--nuist-gray-200);
  background: var(--nuist-gray-100);

  img {
    margin: 0 -10px;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
}

.pending-share-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 280px;
  max-width: 100%;
  min-height: 56px;
  margin-bottom: 6px;
  padding: 8px 34px 8px 8px;
  border: 1px solid color-mix(in srgb, var(--theme-color) 16%, var(--nuist-gray-200));
  border-radius: 8px;
  background: color-mix(in srgb, var(--theme-color) 6%, #fff);
}

.pending-share-icon {
  width: 34px;
  height: 34px;
  font-size: 20px;
}

.pending-file-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  background: #fff;
  color: var(--theme-color);
  font-size: 18px;
}

.pending-file-name {
  min-width: 0;
  overflow: hidden;
  color: var(--nuist-gray-800);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pending-image-remove {
  position: absolute;
  top: 3px;
  right: 3px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border: none;
  border-radius: 50%;
  background: rgb(0 0 0 / 55%);
  color: #fff;
  cursor: pointer;
}

.hidden-image-input {
  display: none;
}

.group-side-panel {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  width: 220px;
  min-height: 0;
  border-left: 1px solid var(--nuist-gray-200);
  background: #fff;
}

.group-side-section {
  padding: 18px 16px;
  border-bottom: 1px solid var(--nuist-gray-200);

  &.is-members {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    border-bottom: 0;
  }
}

.group-side-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--nuist-gray-900);
  font-size: 14px;
  font-weight: 600;
}

button.group-side-header {
  cursor: pointer;
}

.group-notice-preview {
  margin-top: 14px;
  color: var(--nuist-gray-600);
  font-size: 13px;
  line-height: 1.6;
}

.group-side-member-scrollbar {
  flex: 1;
  min-height: 0;
  margin-top: 12px;
}

.group-side-member {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 34px;
}

.member-name {
  min-width: 0;
  flex: 1;
  color: var(--nuist-gray-700);
  font-size: 13px;
}

:global(.chat-share-import-box) {
  width: 420px;
}

:global(.chat-share-import-box .el-message-box__content) {
  padding-top: 6px;
  padding-bottom: 4px;
}

:global(.chat-share-import-panel) {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

:global(.chat-share-import-tip) {
  color: var(--nuist-gray-600);
  font-size: 13px;
  line-height: 1.5;
}

:global(.chat-share-import-radio) {
  width: 100%;

  .el-radio-button {
    flex: 1;
  }

  .el-radio-button__inner {
    width: 100%;
  }
}

:global(.chat-share-import-control) {
  width: 100%;
}
</style>
