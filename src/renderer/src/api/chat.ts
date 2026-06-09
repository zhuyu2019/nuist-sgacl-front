import request from '@/utils/http'

export function fetchGetChatContactList(keyword = '') {
  return request.get<{ records: Api.Chat.ContactItem[]; total: number }>({
    url: '/api/chat/contact/list',
    params: { keyword }
  })
}

export function fetchCreateChatFriend(data: Api.Chat.FriendCreate) {
  return request.post<Api.Chat.FriendRequestItem>({
    url: '/api/chat/contact/friend/create',
    data
  })
}

export function fetchGetChatFriendDetail(friendUserId: string) {
  return request.get<Api.Chat.ContactItem>({
    url: `/api/chat/contact/friend/${friendUserId}`
  })
}

export function fetchUpdateChatFriend(friendUserId: string, data: Api.Chat.FriendUpdate) {
  return request.put<Api.Chat.ContactItem>({
    url: `/api/chat/contact/friend/${friendUserId}`,
    data
  })
}

export function fetchGetChatFriendRequestList() {
  return request.get<{ records: Api.Chat.FriendRequestItem[]; total: number }>({
    url: '/api/chat/contact/friend-request/list'
  })
}

export function fetchHandleChatFriendRequest(
  requestId: string,
  data: Api.Chat.FriendRequestHandle
) {
  return request.post<Api.Chat.FriendRequestItem>({
    url: `/api/chat/contact/friend-request/${requestId}/handle`,
    data
  })
}

export function fetchGetChatConversationList() {
  return request.get<{ records: Api.Chat.ConversationItem[]; total: number }>({
    url: '/api/chat/conversation/list'
  })
}

export function fetchCreateChatGroup(data: Api.Chat.GroupCreate) {
  return request.post<Api.Chat.ConversationItem>({
    url: '/api/chat/conversation/group/create',
    data
  })
}

export function fetchGetChatGroupMemberList(conversationId: string) {
  return request.get<Api.Chat.GroupDetail>({
    url: `/api/chat/conversation/${conversationId}/member/list`
  })
}

export function fetchUpdateChatGroup(conversationId: string, data: Api.Chat.GroupUpdate) {
  return request.put<Api.Chat.ConversationItem>({
    url: `/api/chat/conversation/${conversationId}/group`,
    data
  })
}

export function fetchUpdateChatConversationMemberState(
  conversationId: string,
  data: Api.Chat.ConversationMemberUpdate
) {
  return request.put<Api.Chat.ConversationItem>({
    url: `/api/chat/conversation/${conversationId}/member-state`,
    data
  })
}

export function fetchInviteChatGroupMembers(conversationId: string, data: Api.Chat.GroupInvite) {
  return request.post<{ records: Api.Chat.NotificationItem[]; total: number }>({
    url: `/api/chat/conversation/${conversationId}/member/invite`,
    data
  })
}

export function fetchGetChatNotificationList() {
  return request.get<Api.Chat.NotificationList>({
    url: '/api/chat/notification/list'
  })
}

export function fetchHandleChatNotification(
  type: Api.Chat.NotificationHandleType,
  requestId: string,
  data: Api.Chat.FriendRequestHandle
) {
  return request.post<Api.Chat.NotificationList>({
    url: `/api/chat/notification/${type}/${requestId}/handle`,
    data
  })
}

export function fetchCreateChatGroupJoinRequest(data: Api.Chat.GroupJoinCreate) {
  return request.post<Api.Chat.NotificationItem>({
    url: '/api/chat/notification/group-join/create',
    data
  })
}

export function fetchGetChatMessageList(
  conversationId: string,
  params?: { page?: number; pageSize?: number }
) {
  return request.get<{ records: Api.Chat.MessageItem[]; total: number }>({
    url: `/api/chat/conversation/${conversationId}/message/list`,
    params
  })
}

export function fetchCreateChatMessage(conversationId: string, data: Api.Chat.MessageCreate) {
  return request.post<Api.Chat.MessageItem>({
    url: `/api/chat/conversation/${conversationId}/message/create`,
    data
  })
}

export function fetchUpdateChatMessage(
  conversationId: string,
  messageId: string,
  data: Api.Chat.MessageCreate
) {
  return request.put<Api.Chat.MessageItem>({
    url: `/api/chat/conversation/${conversationId}/message/${messageId}`,
    data
  })
}

export function uploadChatAttachment(
  conversationId: string,
  messageId: string,
  attachment: Api.Chat.PendingAttachmentItem,
  onProgress?: (progress: number) => void
) {
  const formData = new FormData()
  formData.append('attachmentId', attachment.id)
  formData.append('type', attachment.type)
  formData.append('file', attachment.file)

  return request.post<Api.Chat.RichMessageBlock>({
    url: `/api/chat/conversation/${conversationId}/message/${messageId}/attachment/upload`,
    params: formData,
    timeout: 0,
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    onUploadProgress: (event) => {
      if (!event.total) return
      onProgress?.(Math.round((event.loaded / event.total) * 100))
    }
  })
}

export function fetchGetChatUnreadSummary() {
  return request.get<Api.Chat.UnreadSummary>({
    url: '/api/chat/conversation/unread/summary'
  })
}

export function fetchMarkChatConversationRead(conversationId: string) {
  return request.post<Api.Chat.ReadResult>({
    url: `/api/chat/conversation/${conversationId}/read`
  })
}
