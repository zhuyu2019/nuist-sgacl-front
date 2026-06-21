import { useDebounceFn } from '@vueuse/core'
import defaultAvatar from '@/assets/images/avatar/avatar5.webp'
import {
  fetchCreateChatMessage,
  fetchGetChatContactList,
  fetchGetChatConversationList,
  fetchGetChatGroupMemberList,
  fetchGetChatNotificationList,
  fetchUpdateChatMessage,
  fetchUpdateChatConversationMemberState,
  uploadChatAttachment
} from '@/api/chat'
import { useChatNotificationStore } from '@/store/modules/chatNotification'
import { useUserStore } from '@/store/modules/user'

export function useChatUi() {
  const activeNav = ref<'messages' | 'friends'>('messages')
  const searchQuery = ref('')
  const contactLoading = ref(false)
  const messageLoading = ref(false)
  const messageSending = ref(false)
  const showAddFriendDialog = ref(false)
  const showMessageBoxDialog = ref(false)
  const showCreateGroupDialog = ref(false)
  const showGroupDetailDrawer = ref(false)
  const showGroupDetailDialog = ref(false)
  const showFriendDetailDialog = ref(false)
  const showShareTargetDialog = ref(false)
  const detailPerson = ref<Api.Chat.ContactItem | null>(null)
  const detailGroup = ref<(Api.Chat.ContactItem & { type?: 'group' }) | null>(null)
  const notificationSummary = ref<Api.Chat.NotificationList>({
    records: [],
    total: 0,
    pendingCount: 0
  })
  const selectedPerson = ref<Api.Chat.ContactItem | null>(null)
  const messageText = ref('')
  const pendingShare = ref<Api.Chat.RichMessageBlock | null>(null)
  const shareTargetFriendId = ref('')
  const pendingAttachments = ref<Api.Chat.PendingAttachmentItem[]>([])
  const personList = ref<Api.Chat.ContactItem[]>([])
  const conversationList = ref<Api.Chat.ConversationItem[]>([])
  const groupDetail = ref<Api.Chat.GroupDetail | null>(null)
  const messages = ref<Api.Chat.MessageItem[]>([])
  const localAttachmentMap = ref<
    Record<string, Pick<Api.Chat.RichMessageBlock, 'localPath' | 'localUrl' | 'thumbnailUrl'>>
  >({})
  const userStore = useUserStore()
  const chatNotificationStore = useChatNotificationStore()
  const messageContainer = ref<{
    setScrollTop: (scrollTop: number) => void
    wrapRef?: HTMLElement
  } | null>(null)

  let chatWs: WebSocket | null = null
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null

  const currentConversationId = computed(() => selectedPerson.value?.conversationId || '')
  const currentChatName = computed(() => selectedPerson.value?.name || '鑱婂ぉ')
  const isGroupChat = computed(() => {
    const conversationId = selectedPerson.value?.conversationId
    if (!conversationId) return false
    if ((selectedPerson.value as Api.Chat.ContactItem & { type?: string })?.type === 'group')
      return true
    return conversationList.value.some(
      (item) => item.id === conversationId && item.type === 'group'
    )
  })
  const isOnline = computed(() => selectedPerson.value?.online ?? false)
  const currentUserId = computed(() => String(userStore.info?.userId || ''))

  const selectConversationById = (conversationId: string) => {
    const conversation = findConversationById(conversationId)
    if (!conversation) return false
    selectedPerson.value = conversationToContact(conversation)
    clearConversationUnreadLocal(conversationId)
    void markCurrentConversationRead()
    return true
  }

  const normalizeAvatar = (avatar?: string) => {
    if (!avatar) return defaultAvatar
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

  const formatSideTime = (time?: string) => {
    if (!time) return ''
    if (time.length >= 16) return time.slice(5, 16)
    return time
  }

  const parseMixedMessageContent = (content?: string): Api.Chat.MixedMessageContent => {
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

  const parseRichMessageContent = (content?: string): Api.Chat.RichMessageContent => {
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

  const formatMessagePreview = (message: Pick<Api.Chat.MessageItem, 'content' | 'contentType'>) => {
    if (message.contentType === 'image') return '[鍥剧墖]'
    if (message.contentType === 'mixed') {
      const mixed = parseMixedMessageContent(message.content)
      const text = mixed.text.trim()
      if (mixed.images.length > 0) return text ? `[鍥剧墖] ${text}` : '[鍥剧墖]'
      return text
    }
    if (message.contentType === 'image') return '[鍥剧墖]'
    if (message.contentType === 'rich') {
      const rich = parseRichMessageContent(message.content)
      const text = rich.text.trim()
      const hasImage = rich.blocks.some((item) => item.type === 'image')
      const hasFile = rich.blocks.some((item) => item.type !== 'share')
      const share = rich.blocks.find((item) => item.type === 'share')
      if (hasImage) return text ? `[图片] ${text}` : '[图片]'
      if (hasFile) return text ? `[文件] ${text}` : '[文件]'
      if (share) return `[分享] ${share.title || ''}`.trim()
      return text
    }
    return message.content || ''
  }

  const hydrateContact = (item: Api.Chat.ContactItem): Api.Chat.ContactItem => ({
    ...item,
    avatar: normalizeAvatar(item.avatar),
    name: item.name || item.nickName || '未命名用户',
    nickName: item.nickName || item.name || '',
    remark: item.remark || '',
    phone: item.phone || '',
    introduction: item.introduction || ''
  })

  const hydrateMessage = (item: Api.Chat.MessageItem): Api.Chat.MessageItem => ({
    ...item,
    isMe: item.senderUserId === currentUserId.value,
    senderAvatar: normalizeAvatar(item.senderAvatar),
    senderName:
      item.senderName ||
      (item.senderUserId === currentUserId.value
        ? userStore.info?.nickName || userStore.info?.realName || userStore.info?.userName || '我'
        : selectedPerson.value?.name || '')
  })

  const hydrateConversation = (item: Api.Chat.ConversationItem): Api.Chat.ConversationItem => ({
    ...item,
    avatar: normalizeAvatar(item.avatar),
    name: item.name || item.nickName || '未命名会话',
    description: item.description || '',
    peerUserId: item.peerUserId || '',
    nickName: item.nickName || item.name || '',
    remark: item.remark || '',
    pinned: Boolean(item.pinned)
  })

  const getConversationSortTime = (item: Api.Chat.ConversationItem) => {
    return new Date(item.lastTime || item.updatedAt || 0).getTime() || 0
  }

  const sortConversations = (list: Api.Chat.ConversationItem[]) => {
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      return getConversationSortTime(b) - getConversationSortTime(a)
    })
  }

  const applyConversationList = (list: Api.Chat.ConversationItem[]) => {
    conversationList.value = sortConversations(list.map(hydrateConversation))
  }

  const conversationToContact = (
    item: Api.Chat.ConversationItem
  ): Api.Chat.ContactItem & { type: 'single' | 'group'; pinned?: boolean } => ({
    id: item.id,
    userId: item.peerUserId || '',
    name: item.name || (item.type === 'group' ? '未命名群聊' : '未命名用户'),
    avatar: item.avatar,
    email: '',
    nickName: item.nickName || item.name || '',
    remark: item.remark || '',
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

  const scrollToBottom = (retryCount = 0) => {
    nextTick(() => {
      requestAnimationFrame(() => {
        const scrollbar = messageContainer.value
        const wrap = scrollbar?.wrapRef
        const scrollHeight = wrap?.scrollHeight || 0

        if (scrollbar && wrap && scrollHeight > 0) {
          scrollbar.setScrollTop(scrollHeight)
          wrap.scrollTop = scrollHeight
          if (retryCount < 2) {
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

  const loadLocalMessages = async (conversationId: string) => {
    const userId = currentUserId.value
    if (!userId || !conversationId || typeof window.api?.loadLocalChatMessages !== 'function') {
      return []
    }
    try {
      const local = await window.api.loadLocalChatMessages(userId, conversationId)
      return (local.messages || []).map((message) => mergeLocalRichContent(hydrateMessage(message)))
    } catch {
      return []
    }
  }

  const upsertLocalMessage = async (message: Api.Chat.MessageItem) => {
    const userId = currentUserId.value
    if (
      !userId ||
      !message.conversationId ||
      typeof window.api?.upsertLocalChatMessage !== 'function'
    ) {
      return
    }
    try {
      await window.api.upsertLocalChatMessage(userId, message)
    } catch {
      // 本地缓存失败不影响在线聊天。
    }
  }

  const getAttachmentType = (file: File): Api.Chat.RichBlockType => {
    const name = file.name.toLowerCase()
    if (file.type.startsWith('image/')) return 'image'
    if (file.type.startsWith('video/')) return 'video'
    if (file.type.startsWith('audio/')) return 'audio'
    if (/\.(md|markdown|pdf|doc|docx|ppt|pptx|xls|xlsx|txt)$/i.test(name)) return 'document'
    return 'file'
  }

  const revokePendingAttachment = (item: Api.Chat.PendingAttachmentItem) => {
    if (item.previewUrl) URL.revokeObjectURL(item.previewUrl)
  }

  const createVideoThumbnail = (file: File, attachmentId: string) => {
    const videoUrl = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true
    video.src = videoUrl

    const cleanup = () => {
      URL.revokeObjectURL(videoUrl)
      video.removeAttribute('src')
      video.load()
    }

    video.addEventListener(
      'loadeddata',
      () => {
        try {
          const canvas = document.createElement('canvas')
          const width = video.videoWidth || 560
          const height = video.videoHeight || 316
          canvas.width = width
          canvas.height = height
          const context = canvas.getContext('2d')
          if (!context) return
          context.drawImage(video, 0, 0, width, height)
          const thumbnailUrl = canvas.toDataURL('image/jpeg', 0.72)
          const pending = pendingAttachments.value.find((item) => item.id === attachmentId)
          if (pending) {
            ;(pending as Api.Chat.PendingAttachmentItem & { thumbnailUrl?: string }).thumbnailUrl =
              thumbnailUrl
          }
          const next = { ...localAttachmentMap.value }
          next[attachmentId] = {
            ...next[attachmentId],
            thumbnailUrl
          }
          localAttachmentMap.value = next
        } finally {
          cleanup()
        }
      },
      { once: true }
    )

    video.addEventListener('error', cleanup, { once: true })
  }

  const appendPendingFiles = (files: File[]) => {
    const usefulFiles = files.filter((file) => file.size > 0)
    if (usefulFiles.length === 0) return

    pendingAttachments.value = [
      ...pendingAttachments.value,
      ...usefulFiles.map((file) => {
        const type = getAttachmentType(file)
        const canPreview = type === 'image' || type === 'video' || type === 'audio'
        const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`
        if (type === 'video') {
          window.setTimeout(() => createVideoThumbnail(file, id), 0)
        }
        return {
          id,
          file,
          name: file.name,
          previewUrl: canPreview ? URL.createObjectURL(file) : '',
          localPath: window.api?.getPathForFile?.(file) || '',
          size: file.size,
          mime: file.type || 'application/octet-stream',
          type,
          progress: 0,
          status: 'uploading' as Api.Chat.AttachmentStatus
        }
      })
    ]
  }

  const removePendingAttachment = (id: string) => {
    const attachment = pendingAttachments.value.find((item) => item.id === id)
    if (attachment) revokePendingAttachment(attachment)
    pendingAttachments.value = pendingAttachments.value.filter((item) => item.id !== id)
  }

  const clearPendingAttachments = (revokePreview = true) => {
    if (revokePreview) {
      pendingAttachments.value.forEach(revokePendingAttachment)
    }
    pendingAttachments.value = []
  }

  const revokeCachedLocalAttachments = () => {
    Object.values(localAttachmentMap.value).forEach((item) => {
      if (item.localUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(item.localUrl)
      }
    })
    localAttachmentMap.value = {}
  }

  const moveContactToTop = (contactId: string) => {
    const index = personList.value.findIndex((item) => item.id === contactId)
    if (index <= 0) return
    const [current] = personList.value.splice(index, 1)
    personList.value.unshift(current)
  }

  const findContactByConversationId = (conversationId: string) => {
    return personList.value.find((item) => item.conversationId === conversationId) || null
  }

  const findConversationById = (conversationId: string) => {
    return conversationList.value.find((item) => item.id === conversationId) || null
  }

  const clearConversationUnreadLocal = (conversationId: string) => {
    const contact = findContactByConversationId(conversationId)
    if (contact && contact.unreadCount > 0) {
      contact.unreadCount = 0
    }
    const conversation = findConversationById(conversationId)
    if (conversation && conversation.unreadCount > 0) {
      conversation.unreadCount = 0
    }
  }

  const upsertCurrentConversationMessage = (message: Api.Chat.MessageItem) => {
    if (selectedPerson.value?.conversationId !== message.conversationId) return
    const index = messages.value.findIndex((item) => item.id === message.id)
    if (index >= 0) {
      messages.value[index] = message
      return
    }
    messages.value.push(message)
    scrollToBottom()
  }

  const syncContactPreviewByMessage = (message: Api.Chat.MessageItem) => {
    const contact = findContactByConversationId(message.conversationId)
    const conversation = findConversationById(message.conversationId)

    if (!contact && !conversation) {
      void loadContacts()
      void loadConversations()
      return
    }

    const isCurrentConversation = selectedPerson.value?.conversationId === message.conversationId

    if (contact) {
      contact.lastMessage = formatMessagePreview(message)
      contact.lastTime = message.createdAt
      if (isCurrentConversation) {
        contact.unreadCount = 0
      } else if (!message.isMe) {
        contact.unreadCount = (contact.unreadCount || 0) + 1
      }
      moveContactToTop(contact.id)
    }

    if (conversation) {
      conversation.lastMessage = formatMessagePreview(message)
      conversation.lastTime = message.createdAt
      conversation.updatedAt = message.createdAt
      if (isCurrentConversation) {
        conversation.unreadCount = 0
      } else if (!message.isMe) {
        conversation.unreadCount = (conversation.unreadCount || 0) + 1
      }
      conversationList.value = sortConversations([
        conversation,
        ...conversationList.value.filter((item) => item.id !== conversation.id)
      ])
    }
  }

  const markCurrentConversationRead = async () => {
    const conversationId = currentConversationId.value
    if (!conversationId) return
    clearConversationUnreadLocal(conversationId)
    await chatNotificationStore.markConversationRead(conversationId)
  }

  const handleIncomingMessage = (message: Api.Chat.MessageItem) => {
    if (!message.conversationId) return
    const hydratedMessage = mergeLocalRichContent(hydrateMessage(message))
    syncContactPreviewByMessage(hydratedMessage)
    upsertCurrentConversationMessage(hydratedMessage)
    void upsertLocalMessage(hydratedMessage)
    if (!hydratedMessage.isMe && hydratedMessage.conversationId === currentConversationId.value) {
      void markCurrentConversationRead()
    }
  }

  const handleMessageUpdate = (message: Api.Chat.MessageItem) => {
    if (!message.conversationId) return
    const hydratedMessage = mergeLocalRichContent(hydrateMessage(message))
    const contact = findContactByConversationId(hydratedMessage.conversationId)
    const conversation = findConversationById(hydratedMessage.conversationId)

    if (contact) {
      contact.lastMessage = formatMessagePreview(hydratedMessage)
    }

    if (conversation) {
      conversation.lastMessage = formatMessagePreview(hydratedMessage)
      conversationList.value = sortConversations([
        conversation,
        ...conversationList.value.filter((item) => item.id !== conversation.id)
      ])
    }

    upsertCurrentConversationMessage(hydratedMessage)
    void upsertLocalMessage(hydratedMessage)
  }

  const loadContacts = async () => {
    contactLoading.value = true
    try {
      const res = await fetchGetChatContactList(searchQuery.value.trim())
      personList.value = (res.records || []).map(hydrateContact)
      if (selectedPerson.value) {
        const matched = personList.value.find((item) => item.id === selectedPerson.value?.id)
        if (matched) selectedPerson.value = matched
      }
      if (selectedPerson.value?.conversationId) {
        void markCurrentConversationRead()
      }
    } finally {
      contactLoading.value = false
    }
  }

  const loadConversations = async () => {
    try {
      const res = await fetchGetChatConversationList()
      applyConversationList(res.records || [])
      const selectedConversationId = selectedPerson.value?.conversationId
      if (selectedConversationId) {
        const conversation = conversationList.value.find(
          (item) => item.id === selectedConversationId
        )
        if (conversation) {
          selectedPerson.value = conversationToContact(conversation)
        }
      }
    } catch {
      conversationList.value = []
    }
  }

  const loadNotifications = async () => {
    try {
      const res = await fetchGetChatNotificationList()
      notificationSummary.value = res
    } catch {
      notificationSummary.value = {
        records: [],
        total: 0,
        pendingCount: 0
      }
    }
  }

  const loadMessages = async (conversationId: string) => {
    if (!conversationId) {
      messages.value = []
      return
    }

    messageLoading.value = true
    try {
      const localMessages = await loadLocalMessages(conversationId)
      if (currentConversationId.value === conversationId) {
        messages.value = localMessages
      }
      await markCurrentConversationRead()
    } finally {
      messageLoading.value = false
    }
  }

  const loadCurrentGroupDetail = async () => {
    const conversationId = currentConversationId.value
    if (!conversationId || !isGroupChat.value) {
      groupDetail.value = null
      return
    }
    try {
      groupDetail.value = await fetchGetChatGroupMemberList(conversationId)
    } catch {
      groupDetail.value = null
    }
  }

  const selectPerson = (person: Api.Chat.ContactItem) => {
    selectedPerson.value = person
    clearConversationUnreadLocal(person.conversationId || '')
    void markCurrentConversationRead()
  }

  const handleContactAction = (command: string) => {
    const actionMap: Record<string, () => void> = {
      'add-friend': () => {
        showAddFriendDialog.value = true
      },
      'message-box': () => {
        showMessageBoxDialog.value = true
      },
      'create-group-chat': () => {
        showCreateGroupDialog.value = true
      }
    }
    actionMap[command]?.()
  }

  const handleNavChange = (tab: 'messages' | 'friends') => {
    activeNav.value = tab
  }

  const handleOpenSettings = () => {
    ElMessage.info('鑱婂ぉ璁剧疆寮€鍙戜腑')
  }

  const handleOpenConversationDetail = () => {
    if (!selectedPerson.value) return
    if (!isGroupChat.value) {
      detailPerson.value = selectedPerson.value
      showFriendDetailDialog.value = true
      return
    }
    detailGroup.value = selectedPerson.value as Api.Chat.ContactItem & { type?: 'group' }
    showGroupDetailDrawer.value = true
  }

  const handleOpenContactDetail = (person: Api.Chat.ContactItem) => {
    if ((person as Api.Chat.ContactItem & { type?: string }).type === 'group') {
      detailGroup.value = person as Api.Chat.ContactItem & { type?: 'group' }
      showGroupDetailDialog.value = true
      return
    }
    detailPerson.value = person
    showFriendDetailDialog.value = true
  }

  const handleToggleConversationPin = async (person: Api.Chat.ContactItem) => {
    const conversationId = person.conversationId
    if (!conversationId) return
    const conversation = findConversationById(conversationId)
    await fetchUpdateChatConversationMemberState(conversationId, {
      pinned: !(conversation?.pinned || false)
    })
    await loadConversations()
  }

  const handleHideConversation = async (person: Api.Chat.ContactItem) => {
    const conversationId = person.conversationId
    if (!conversationId) return
    await fetchUpdateChatConversationMemberState(conversationId, { hidden: true })
    if (selectedPerson.value?.conversationId === conversationId) {
      selectedPerson.value = null
      messages.value = []
      groupDetail.value = null
    }
    await loadConversations()
  }

  const handleConversationContextCommand = async (
    command: string,
    person: Api.Chat.ContactItem
  ) => {
    const actionMap: Record<string, () => void | Promise<void>> = {
      pin: () => handleToggleConversationPin(person),
      detail: () => handleOpenContactDetail(person),
      remove: () => handleHideConversation(person)
    }
    await actionMap[command]?.()
  }

  const createRichContent = (
    text: string,
    attachments: Api.Chat.PendingAttachmentItem[],
    share?: Api.Chat.RichMessageBlock | null
  ): Api.Chat.RichMessageContent => ({
    text,
    blocks: [
      ...(share
        ? [
            {
              ...share,
              type: 'share' as const,
              status: 'ready' as Api.Chat.AttachmentStatus
            }
          ]
        : []),
      ...attachments.map((item) => ({
        type: item.type,
        attachmentId: item.id,
        name: item.name,
        mime: item.mime,
        size: item.size,
        status: item.status,
        progress: item.progress
      }))
    ]
  })

  const cacheLocalAttachments = (attachments: Api.Chat.PendingAttachmentItem[]) => {
    const next = { ...localAttachmentMap.value }
    attachments.forEach((item) => {
      const thumbnailUrl = (item as Api.Chat.PendingAttachmentItem & { thumbnailUrl?: string })
        .thumbnailUrl
      next[item.id] = {
        localUrl: item.previewUrl,
        localPath: item.localPath,
        ...(thumbnailUrl ? { thumbnailUrl } : {})
      }
    })
    localAttachmentMap.value = next
  }

  const mergeLocalRichContent = (message: Api.Chat.MessageItem): Api.Chat.MessageItem => {
    if (message.contentType !== 'rich') return message
    try {
      const rich = parseRichMessageContent(message.content)
      rich.blocks = rich.blocks.map((block) => ({
        ...block,
        ...(block.attachmentId ? localAttachmentMap.value[block.attachmentId] || {} : {})
      }))
      return {
        ...message,
        content: JSON.stringify(rich)
      }
    } catch {
      return message
    }
  }

  const stripLocalRichContent = (content: string) => {
    const rich = parseRichMessageContent(content)
    rich.blocks = rich.blocks.map(({ localPath: _localPath, localUrl: _localUrl, ...block }) => block)
    return JSON.stringify(rich)
  }

  const updateLocalRichBlock = (
    messageId: string,
    attachmentId: string,
    patch: Partial<Api.Chat.RichMessageBlock>
  ) => {
    const message = messages.value.find((item) => item.id === messageId)
    if (!message || message.contentType !== 'rich') return null
    const rich = parseRichMessageContent(message.content)
    rich.blocks = rich.blocks.map((block) =>
      block.attachmentId === attachmentId ? { ...block, ...patch } : block
    )
    const nextMessage = {
      ...message,
      content: JSON.stringify(rich)
    }
    handleIncomingMessage(nextMessage)
    return nextMessage
  }

  const sendMessage = async () => {
    const text = messageText.value.trim()
    const attachments = [...pendingAttachments.value]
    const share = pendingShare.value
    if ((!text && attachments.length === 0 && !share) || messageSending.value) return
    if (!currentConversationId.value) {
      ElMessage.warning('请先选择联系人')
      return
    }

    try {
      messageSending.value = true
      const clientMessageId = `${Date.now()}-${Math.random().toString(36).slice(2)}`
      const contentType = attachments.length > 0 || share ? 'rich' : 'text'
      const rich = createRichContent(text, attachments, share)
      cacheLocalAttachments(attachments)
      rich.blocks = rich.blocks.map((block) => ({
        ...block,
        ...(block.attachmentId ? localAttachmentMap.value[block.attachmentId] || {} : {})
      }))
      const message = await fetchCreateChatMessage(currentConversationId.value, {
        content: contentType === 'rich' ? stripLocalRichContent(JSON.stringify(rich)) : text,
        contentType,
        clientMessageId
      })
      handleIncomingMessage(message)
      messageText.value = ''
      pendingShare.value = null
      clearPendingAttachments(false)

      if (attachments.length > 0) {
        for (const attachment of attachments) {
          try {
            const uploaded = await uploadChatAttachment(
              currentConversationId.value,
              message.id,
              attachment,
              (progress) => {
                updateLocalRichBlock(message.id, attachment.id, { progress, status: 'uploading' })
              }
            )
            rich.blocks = rich.blocks.map((block) =>
              block.attachmentId === attachment.id
                ? {
                    ...block,
                    url: uploaded.url,
                    checksum: uploaded.checksum,
                    status: 'ready',
                    progress: 100,
                    expireAt: uploaded.expireAt
                  }
                : block
            )
            updateLocalRichBlock(message.id, attachment.id, {
              url: uploaded.url,
              checksum: uploaded.checksum,
              status: 'ready',
              progress: 100,
              expireAt: uploaded.expireAt
            })
          } catch {
            rich.blocks = rich.blocks.map((block) =>
              block.attachmentId === attachment.id
                ? { ...block, status: 'failed', progress: 0 }
                : block
            )
            updateLocalRichBlock(message.id, attachment.id, { status: 'failed', progress: 0 })
          }
        }
        const updatedMessage = await fetchUpdateChatMessage(currentConversationId.value, message.id, {
          content: stripLocalRichContent(JSON.stringify(rich)),
          contentType: 'rich'
        })
        handleIncomingMessage(updatedMessage)
      }
      void loadConversations()
    } finally {
      messageSending.value = false
    }
  }
  const handleSearch = useDebounceFn(() => {
    loadContacts()
  }, 300)

  const handleDialogSubmit = async () => {
    await loadContacts()
    await loadConversations()
    await loadNotifications()
    await loadCurrentGroupDetail()
  }

  const handleNotificationLoaded = (summary: Api.Chat.NotificationList) => {
    notificationSummary.value = summary
  }

  const getChatWsUrl = () => {
    const token = userStore.accessToken
    const proxyUrl = import.meta.env.VITE_API_PROXY_URL?.trim()
    const apiUrl = import.meta.env.VITE_API_URL?.trim()
    const baseUrl =
      proxyUrl && proxyUrl !== '/'
        ? proxyUrl
        : apiUrl && apiUrl !== '/'
          ? apiUrl
          : window.location.origin.startsWith('http')
          ? window.location.origin
          : 'http://47.117.90.125:8090'
    const normalizedBaseUrl = baseUrl.replace(/\/$/, '')
    const wsUrl = normalizedBaseUrl.replace(/^http/, 'ws') + '/api/ws'
    return `${wsUrl}${token ? `?token=${encodeURIComponent(token)}` : ''}`
  }

  const refreshCurrentConversation = async (conversationId?: string) => {
    if (!conversationId || conversationId !== currentConversationId.value) return
    await loadMessages(conversationId)
  }

  const handleWsMessage = async (event: MessageEvent) => {
    try {
      const data = JSON.parse(event.data as string)
      if (data.type === 'chat_message') {
        if (data.message) {
          handleIncomingMessage(data.message)
          return
        }
        await refreshCurrentConversation(data.conversationId)
        return
      }
      if (data.type === 'chat_message_update') {
        if (data.message) {
          handleMessageUpdate(data.message)
          return
        }
        await refreshCurrentConversation(data.conversationId)
        return
      }
      if (data.type === 'chat_contact_refresh') {
        await loadContacts()
        await loadConversations()
        await loadCurrentGroupDetail()
        return
      }
      if (data.type === 'chat_unread_sync') {
        clearConversationUnreadLocal(data.conversationId || '')
        return
      }
      if (data.type === 'chat_friend_request_refresh') {
        await loadNotifications()
        return
      }
      if (data.type === 'chat_notification_refresh') {
        await loadNotifications()
        return
      }
    } catch {
      // ignore
    }
  }

  const connectChatWs = () => {
    if (!userStore.accessToken) return
    if (
      chatWs &&
      (chatWs.readyState === WebSocket.OPEN || chatWs.readyState === WebSocket.CONNECTING)
    ) {
      return
    }

    chatWs = new WebSocket(getChatWsUrl())

    chatWs.onmessage = (event) => {
      void handleWsMessage(event)
    }

    chatWs.onclose = () => {
      chatWs = null
      if (reconnectTimer) clearTimeout(reconnectTimer)
      reconnectTimer = setTimeout(() => {
        connectChatWs()
      }, 2000)
    }
  }

  const disconnectChatWs = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (chatWs) {
      chatWs.onclose = null
      chatWs.close()
      chatWs = null
    }
  }

  const loadPendingChatShare = async (nextShareId?: string) => {
    const route = useRoute()
    const shareId = String(nextShareId || route.query.shareId || '')
    if (!shareId || typeof window.api?.getPendingChatShare !== 'function') return
    try {
      const share = (await window.api.getPendingChatShare(shareId)) as Api.Chat.RichMessageBlock | null
      if (!share || share.type !== 'share') return
      pendingShare.value = {
        ...share,
        type: 'share',
        status: 'ready'
      }
      if (personList.value.length === 0) {
        await loadContacts()
      }
      activeNav.value = 'messages'
      shareTargetFriendId.value = ''
      showShareTargetDialog.value = true
    } catch {
      ElMessage.error('读取分享内容失败')
    }
  }

  const clearPendingShare = () => {
    pendingShare.value = null
    shareTargetFriendId.value = ''
    showShareTargetDialog.value = false
  }

  const cancelShareTarget = () => {
    clearPendingShare()
  }

  const confirmShareTarget = () => {
    if (!shareTargetFriendId.value) {
      ElMessage.warning('请选择好友')
      return
    }
    const friend = personList.value.find((item) => item.id === shareTargetFriendId.value)
    if (!friend) {
      ElMessage.error('好友不存在')
      return
    }
    if (!friend.conversationId || !selectConversationById(friend.conversationId)) {
      ElMessage.error('未找到与该好友的会话')
      return
    }
    showShareTargetDialog.value = false
    nextTick(() => {
      void sendMessage()
    })
  }

  watch(searchQuery, () => {
    handleSearch()
  })

  watch(
    () => selectedPerson.value?.conversationId,
    (conversationId, oldConversationId) => {
      if (!conversationId || conversationId === oldConversationId) return
      void loadMessages(conversationId)
      void loadCurrentGroupDetail()
    }
  )

  watch(
    () => messageContainer.value,
    (container) => {
      if (container && messages.value.length > 0) {
        scrollToBottom()
      }
    }
  )

  onMounted(() => {
    void loadContacts()
    void loadConversations()
    void loadNotifications()
    void loadPendingChatShare()
    window.api?.onChatOpenParams?.((params) => {
      void loadPendingChatShare(params.shareId)
    })
    connectChatWs()
  })

  onBeforeUnmount(() => {
    clearPendingAttachments()
    revokeCachedLocalAttachments()
    disconnectChatWs()
    window.api?.removeChatOpenParamsListeners?.()
  })

  return {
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
    showShareTargetDialog,
    detailPerson,
    detailGroup,
    notificationSummary,
    selectedPerson,
    messageText,
    pendingShare,
    shareTargetFriendId,
    pendingAttachments,
    personList,
    conversationList,
    groupDetail,
    messages,
    messageContainer,
    currentConversationId,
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
  }
}
