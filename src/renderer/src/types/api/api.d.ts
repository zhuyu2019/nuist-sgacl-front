/**
 * API 接口类型定义模块
 *
 * 提供所有后端接口的类型定义
 *
 * ## 主要功能
 *
 * - 通用类型（分页参数、响应结构等）
 * - 认证类型（登录、用户信息等）
 * - 系统管理类型（用户、角色等）
 * - 全局命名空间声明
 *
 * ## 使用场景
 *
 * - API 请求参数类型约束
 * - API 响应数据类型定义
 * - 接口文档类型同步
 *
 * ## 注意事项
 *
 * - 在 .vue 文件使用需要在 eslint.config.mjs 中配置 globals: { Api: 'readonly' }
 * - 使用全局命名空间，无需导入即可使用
 *
 * ## 使用方式
 *
 * ```typescript
 * const params: Api.Auth.LoginParams = { userName: 'admin', password: '123456' }
 * const response: Api.Auth.UserInfo = await fetchUserInfo()
 * ```
 *
 * @module types/api/api
 * @author Art Design Pro Team
 */

declare namespace Api {
  /** 通用类型 */
  namespace Common {
    /** 分页参数 */
    interface PaginationParams {
      /** 当前页码 */
      current: number
      /** 每页条数 */
      size: number
      /** 总条数 */
      total: number
    }

    /** 通用搜索参数 */
    type CommonSearchParams = Pick<PaginationParams, 'current' | 'size'>

    /** 分页响应基础结构 */
    interface PaginatedResponse<T = any> {
      records: T[]
      current: number
      size: number
      total: number
    }

    /** 启用状态 */
    type EnableStatus = '1' | '2'
  }

  /** 标签项 */
  interface TagItem {
    name: string
    color: string
  }

  /** 认证类型 */
  namespace Auth {
    /** 登录参数 */
    interface LoginParams {
      userName: string
      password: string
    }

    /** 登录响应 */
    interface LoginResponse {
      token: string
      refreshToken: string
    }

    /** 用户信息 */
    interface UserInfo {
      userId: string
      userName: string
      realName?: string
      nickName?: string
      email: string
      phone?: string
      avatar?: string
      gender?: number
      address?: string
      introduction?: string
      tags?: Api.TagItem[]
    }
  }

  /** 系统管理类型 */
  namespace SystemManage {
    /** 用户列表 */
    type UserList = Api.Common.PaginatedResponse<UserListItem>

    /** 用户列表项 */
    interface UserListItem {
      id: string
      avatar: string
      status: string
      userName: string
      realName: string
      userGender: string
      nickName: string
      userPhone: string
      userEmail: string
      address: string
      createBy: string
      createTime: string
      updateBy: string
      updateTime: string
    }

    /** 用户搜索参数 */
    type UserSearchParams = Partial<
      Pick<UserListItem, 'userName' | 'userGender' | 'userPhone' | 'userEmail' | 'status'> &
        Api.Common.CommonSearchParams
    >

    /** 字典类型列表 */
    type DictTypeList = Api.Common.PaginatedResponse<DictTypeListItem>

    /** 字典类型项 */
    interface DictTypeListItem {
      id: string
      dictName: string
      dictType: string
      status: number
      sortOrder: number
      remark?: string
      createTime?: string
    }

    /** 字典类型搜索参数 */
    type DictTypeSearchParams = Partial<
      Pick<DictTypeListItem, 'dictName' | 'dictType' | 'status'> & Api.Common.CommonSearchParams
    >

    /** 字典数据列表 */
    type DictDataList = Api.Common.PaginatedResponse<DictDataListItem>

    /** 字典数据项 */
    interface DictDataListItem {
      id: string
      dictTypeId: string
      dictLabel: string
      dictValue: string
      sortOrder: number
      status: number
      cssClass?: string
      listClass?: string
      remark?: string
      createTime?: string
    }

    /** 字典数据搜索参数 */
    type DictDataSearchParams = Partial<
      Pick<DictDataListItem, 'dictTypeId' | 'dictLabel' | 'status'> & Api.Common.CommonSearchParams
    >
  }

  interface TagItem {
    name: string
    color: string
  }

  /** 论文管理类型 */
  namespace PaperManage {
    /** 论文列表 */
    type PaperList = Api.Common.PaginatedResponse<PaperListItem>

    /** 论文列表项 */
    interface PaperListItem {
      id: string
      title?: string
      authors?: string
      journal?: string
      doi?: string
      publishYear?: number
      pdfUrl?: string
      pdfName?: string
      keywords?: string
      volume?: string
      issue?: string
      pages?: string
      publisher?: string
      bibType?: string
      abstract?: string
      url?: string
      tags?: Api.TagItem[]
      createTime?: string
      updateTime?: string
    }

    /** 论文搜索参数 */
    type PaperSearchParams = Partial<
      Pick<PaperListItem, 'title' | 'authors' | 'journal'> & Api.Common.CommonSearchParams
    >

    /** PDF上传响应 */
    interface PaperUploadResponse {
      pdfUrl: string
      pdfName: string
      title: string | null
      paperId: string
    }

    /** 论文解析参数 */
    interface PaperParseParams {
      title?: string
      doi?: string
    }

    /** 论文解析结果 */
    interface PaperParseResult {
      title?: string
      authors?: string
      journal?: string
      doi?: string
      publishYear?: number
      keywords?: string
      volume?: string
      issue?: string
      pages?: string
      publisher?: string
      bibType?: string
    }

    /** 引用结果 */
    interface CitationResult {
      format: string
      text: string
      bibtex: string
    }

    /** 批量引用结果 */
    interface BatchCitationResult {
      items: { id: string; text: string; bibtex: string }[]
    }

    type PaperShareImportParams = Partial<PaperListItem>
  }

  /** 笔记库管理类型 */
  namespace NoteManage {
    /** 笔记库列表 */
    type NotebookList = Api.Common.PaginatedResponse<NotebookListItem>

    /** 笔记库列表项 */
    interface NotebookListItem {
      id: string
      userId: string
      name: string
      description?: string
      coverImage?: string
      noteCount: number
      sortOrder: number
      tags?: Api.TagItem[]
      createTime?: string
      updateTime?: string
    }

    /** 笔记库搜索参数 */
    type NotebookSearchParams = Partial<
      Pick<NotebookListItem, 'name'> & Api.Common.CommonSearchParams & { tag?: string }
    >

    /** 笔记库创建参数 */
    interface NotebookCreateParams {
      name: string
      description?: string
      coverImage?: string
      sortOrder?: number
      tags?: Api.TagItem[]
    }

    /** 笔记库更新参数 */
    interface NotebookUpdateParams {
      name?: string
      description?: string
      coverImage?: string
      sortOrder?: number
      tags?: Api.TagItem[]
    }

    /** 笔记列表 */
    type NoteList = {
      records: NoteListItem[]
      total: number
    }

    /** 笔记列表项 */
    interface NoteListItem {
      id: string
      notebookId: string
      title: string
      content?: string
      wordCount: number
      lastEditedAt?: string
      createTime?: string
      searchNotebookId?: string
    }

    /** 笔记搜索参数 */
    type NoteSearchParams = Partial<Pick<NoteListItem, 'title'> & Api.Common.CommonSearchParams>

    /** 笔记库搜索参数 */
    type NotebookSearchParams = Partial<
      Pick<NotebookListItem, 'name'> & Api.Common.CommonSearchParams & { tag?: string }
    >

    /** 笔记库创建参数 */
    interface NotebookCreateParams {
      name: string
      description?: string
      coverImage?: string
      sortOrder?: number
    }

    /** 笔记库更新参数 */
    interface NotebookUpdateParams {
      name?: string
      description?: string
      coverImage?: string
      sortOrder?: number
    }

    /** 笔记列表 */
    type NoteList = {
      records: NoteListItem[]
      total: number
    }

    /** 笔记列表项 */
    interface NoteListItem {
      id: string
      notebookId: string
      title: string
      content?: string
      wordCount: number
      lastEditedAt?: string
      createTime?: string
      updateTime?: string
    }

    /** 笔记搜索参数 */
    type NoteSearchParams = Partial<Pick<NoteListItem, 'title'> & Api.Common.CommonSearchParams>

    /** 笔记创建参数 */
    interface NoteCreateParams {
      title: string
      content?: string
    }

    /** 笔记更新参数 */
    interface NoteUpdateParams {
      title?: string
      content?: string
    }

    /** 笔记搜索参数 */
    type NoteSearchParams = Partial<Pick<NoteListItem, 'title'> & Api.Common.CommonSearchParams>

    /** 笔记创建参数 */
    interface NoteCreateParams {
      title: string
      content?: string
      tags?: Api.TagItem[]
    }

    /** 笔记更新参数 */
    interface NoteUpdateParams {
      title?: string
      content?: string
      tags?: Api.TagItem[]
    }

    /** 笔记搜索参数 */
    type NoteSearchParams = Partial<Pick<NoteListItem, 'title'> & Api.Common.CommonSearchParams>

    /** 笔记创建参数 */
    interface NoteCreateParams {
      title: string
      content?: string
    }

    /** 笔记更新参数 */
    interface NoteUpdateParams {
      title?: string
      content?: string
    }

    interface NotebookShareImportParams extends NotebookCreateParams {
      notes: NoteCreateParams[]
    }

    interface NoteShareImportParams extends NoteCreateParams {
      notebookId: string
    }
  }

  /** 标签管理类型 */
  namespace TagManage {
    /** 标签列表项 */
    interface TagListItem {
      id: string
      name: string
      color: string
      sortOrder: number
    }

    /** 标签列表响应 */
    type TagListResponse = {
      records: TagListItem[]
      total: number
    }

    /** 标签创建参数 */
    interface TagCreateParams {
      name: string
      color?: string
    }

    /** 标签更新参数 */
    interface TagUpdateParams {
      name?: string
      color?: string
      sortOrder?: number
    }
  }

  /** 学习时长管理类型 */
  namespace StudyManage {
    /** 开始学习参数 */
    interface StudyStartParams {
      resourceType: string
      resourceId: string
    }

    /** 心跳更新参数 */
    interface StudyHeartbeatParams {
      resourceType: string
      resourceId: string
      duration: number
    }

    /** 结束学习参数 */
    interface StudyEndParams {
      resourceType: string
      resourceId: string
      duration: number
    }

    /** 学习记录项 */
    interface StudyRecordItem {
      id: string
      resourceType: string
      resourceId: string
      startTime: string
      endTime?: string
      duration: number
    }

    /** 每日统计项 */
    interface StudyDailyItem {
      statDate: string
      paperDuration: number
      noteDuration: number
      totalDuration: number
      paperCount: number
      noteCount: number
    }

    /** 学习汇总 */
    interface StudySummary {
      totalDuration: number
      paperDuration: number
      noteDuration: number
      totalDays: number
      avgDailyDuration: number
    }

    /** 学习记录搜索参数 */
    interface StudySearchParams {
      startDate?: string
      endDate?: string
      current: number
      size: number
    }

    /** 学习记录列表响应 */
    type StudyRecordList = Api.Common.PaginatedResponse<StudyRecordItem>
  }

  namespace TodoManage {
    interface TodoItem {
      id: string
      content: string
      date: string
      completed: number
      createTime?: string
    }

    interface TodoMonthItem {
      date: string
      count: number
      completed: number
    }
  }

  /** AI管理类型 */
  namespace AiManage {
    interface ProviderItem {
      id: string
      name: string
      displayName?: string
      profileId?: string
      apiBaseUrl?: string
      isActive: number
    }

    interface ProviderCreate {
      name: string
      displayName?: string
      profileId?: string
      apiBaseUrl?: string
      isActive?: number
    }

    interface ProviderUpdate {
      name?: string
      displayName?: string
      profileId?: string
      apiBaseUrl?: string
      isActive?: number
    }

    interface ApiKeyItem {
      id: string
      providerId: string
      providerName?: string
      providerProfileId?: string
      supportedReasoningEfforts?: string[]
      maskedApiKey?: string
      displayName?: string
      defaultModel?: string
      reasoningContentMode?: string
      supportImage: number
      supportVideo: number
      supportDocument: number
      enableThinking: number
      contextLength: number
      isDefaultKey: number
      createdAt?: string
    }

    interface ApiKeySearchParams extends Common.CommonSearchParams {
      providerId?: string
      defaultModel?: string
      isDefaultKey?: number
    }

    interface ApiKeyCreate {
      providerId: string
      apiKey: string
      displayName?: string
      defaultModel?: string
      reasoningContentMode?: string
      supportImage?: number
      supportVideo?: number
      supportDocument?: number
      enableThinking?: number
      contextLength?: number
      isDefaultKey?: number
    }

    interface ApiKeyUpdate {
      providerId?: string
      apiKey?: string
      displayName?: string
      defaultModel?: string
      reasoningContentMode?: string
      supportImage?: number
      supportVideo?: number
      supportDocument?: number
      enableThinking?: number
      contextLength?: number
      isDefaultKey?: number
    }

    interface ConversationItem {
      id: string
      title?: string
      contextType?: string
      contextId?: string
      createdAt?: string
      updatedAt?: string
    }

    interface MessageItem {
      id: string
      conversationId: string
      role: 'user' | 'assistant'
      content?: string
      tokens?: number
      createdAt?: string
    }

    interface ChatRequest {
      conversationId?: string
      message: string
      selectedText?: string
      action?: string
    }

    interface AiContext {
      type: 'global' | 'pdf' | 'markdown'
      id?: string
      metadata?: {
        title?: string
        author?: string
        currentPage?: number
        totalPages?: number
      }
      selectedText?: string
    }

    interface ToolItem {
      name: string
      label: string
      icon: string
      category: string
      needs_network: boolean
      is_agent: boolean
      sub_tools?: string[]
    }

    interface AvailableKeyItem {
      id: string
      providerName: string
      displayName?: string
      defaultModel: string
      isDefaultKey: number
    }

    interface AgentMessage {
      role: 'user' | 'assistant' | 'tool'
      content?: string
      reasoning_content?: string
      tool_calls?: { id: string; function: { name: string; arguments: string } }[]
      isAgentThinking?: boolean
    }

    interface ToolCallDetail {
      name: string
      arguments: Record<string, any>
      duration: number
      success: boolean
      tokens?: {
        input_tokens: number
        output_tokens: number
      }
    }

    interface TokenUsage {
      total_tokens: number
      prompt_tokens: number
      completion_tokens: number
      reasoning_tokens: number
    }

    interface TokenDailyItem {
      statDate: string
      promptTokens: number
      completionTokens: number
      reasoningTokens: number
      totalTokens: number
      durationMs: number
      messageCount: number
    }

    interface TokenSummary {
      totalTokens: number
      promptTokens: number
      completionTokens: number
      reasoningTokens: number
      totalDurationMs: number
      conversationCount: number
      avgDailyTokens: number
      avgPerConversation: number
    }

    interface TokenConversationItem {
      conversationId: string
      title: string
      totalTokens: number
      reasoningTokens: number
      durationMs: number
      messageCount: number
      createdAt: string
    }

    interface TokenByKeyItem {
      apiKeyId: number
      keyName: string
      promptTokens: number
      completionTokens: number
      reasoningTokens: number
      totalTokens: number
      durationMs: number
      messageCount: number
    }

    interface TokenConversationResponse {
      records: TokenConversationItem[]
      total: number
      current: number
      size: number
    }

    interface TokenConsumptionSync {
      source?: string
      sourceRunId: string
      sourceRound?: number
      sourceConversationId?: string
      sourceConversationTitle?: string
      sourceKeyName?: string
      model?: string
      promptTokens?: number
      completionTokens?: number
      reasoningTokens?: number
      totalTokens?: number
      durationMs?: number
    }
  }

  namespace Knowledge {
    interface KnowledgeItem {
      id: string
      name: string
      category: string
      description: string
      status: number
      chunkCount: number
      chunkSize: number | null
      chunkOverlap: number | null
      createdAt: string
      updatedAt: string
    }

    interface DocumentItem {
      id: string
      knowledgeId: string
      sourceType: string
      sourceId: string | null
      title: string
      chunkCount: number
      fileUrl: string
      fileName: string
      status: number
      progress: number
      progressMessage: string
      taskId: string
      createdAt: string
    }

    interface UploadResult {
      id: string
      taskId: string
      knowledgeId: string
      title: string
      status: number
      progress: number
      progressMessage: string
    }

    interface AvailableItem {
      id: string
      title: string
      type: string
      authors?: string
    }

    interface RetrieveTestResult {
      text: string
      score: number
      chunk_index: number
      title: string
      doc_id: string
    }
  }

  /** 闪卡复习 */
  namespace Flashcard {
    interface DeckItem {
      id: string
      name: string
      description?: string
      cardCount: number
      dueCount: number
      createTime: string
    }

    interface DeckCreate {
      name: string
      description?: string
    }

    interface DeckUpdate {
      name?: string
      description?: string
    }

    interface DeckListResponse {
      records: DeckItem[]
      total: number
      current: number
      size: number
    }

    interface CardItem {
      id: string
      deckId: string
      front: string
      back: string
      deckName?: string
      easinessFactor: number
      interval: number
      repetitions: number
      totalReviews: number
      correctCount: number
      isFavorite: number
      nextReviewAt?: string
      lastReviewedAt?: string
      source: string
      createTime: string
    }

    interface CardCreate {
      deckId: string
      front: string
      back: string
      source?: string
    }

    interface CardUpdate {
      front?: string
      back?: string
    }

    interface CardListResponse {
      records: CardItem[]
      total: number
      current: number
      size: number
    }

    interface ReviewSubmit {
      quality: number
    }

    interface DeckStats {
      total: number
      dueToday: number
      reviewedToday: number
      retentionRate: number
      deckId?: string
      deckName?: string
    }
  }

  /** 系统监控类型 */
  namespace Monitor {
    /** CPU 信息 */
    interface CpuInfo {
      percent: number
      per_cpu: number[]
      cores: number
    }

    /** 内存信息 */
    interface MemoryInfo {
      total: string
      used: string
      percent: number
    }

    /** 磁盘分区信息 */
    interface DiskInfo {
      mountpoint: string
      total: string
      used: string
      free: string
      percent: number
    }

    /** 系统资源数据 */
    interface SystemResources {
      cpu: CpuInfo
      memory: MemoryInfo
      disks: DiskInfo[]
      timestamp: number
    }

    /** Redis 内存详情 */
    interface RedisMemoryInfo {
      used_memory: string
      used_memory_rss: string
      peak_memory: string
      mem_fragmentation_ratio: number
      maxmemory: string
      maxmemory_policy: string
    }

    /** Redis 客户端信息 */
    interface RedisClientInfo {
      connected_clients: number
      blocked_clients: number
      maxclients: number
    }

    /** Redis 键空间 */
    interface RedisKeyspaceInfo {
      db: string
      keys: number
      expires: number
      avg_ttl: number
    }

    /** Redis 持久化信息 */
    interface RedisPersistenceInfo {
      rdb_last_save_time: number
      rdb_changes_since_last: number
      aof_enabled: boolean
      aof_size: string
    }

    /** Redis 统计信息 */
    interface RedisStatsInfo {
      total_commands_processed: number
      ops_per_sec: number
      hit_rate: number
      miss_rate: number
    }

    /** Redis 慢查询记录 */
    interface RedisSlowLogItem {
      id: number
      timestamp: number
      duration: number
      command: string
    }

    /** Redis 状态数据 */
    interface RedisStatusInfo {
      connected: boolean
      used_memory: string
      total_keys: number
      uptime_days: number
      server_version: string
      memory: RedisMemoryInfo | null
      clients: RedisClientInfo | null
      keyspace: RedisKeyspaceInfo[]
      persistence: RedisPersistenceInfo | null
      stats: RedisStatsInfo | null
      slowlog: RedisSlowLogItem[]
    }

    /** API 统计 - 热门端点 */
    interface TopEndpoint {
      path: string
      count: number
      avg_time: number
      method: string
    }

    /** API 统计信息 */
    interface ApiStats {
      total_requests: number
      avg_response_time: number
      status_codes: Record<string, number>
      top_endpoints: TopEndpoint[]
    }

    /** 全量监控数据 */
    interface MonitorAllData {
      system: SystemResources
      redis: RedisStatusInfo
      api_stats: ApiStats
    }
  }

  namespace Chat {
    interface ContactItem {
      id: string
      userId: string
      name: string
      nickName: string
      remark: string
      avatar: string
      email: string
      phone: string
      introduction: string
      online: boolean
      lastMessage: string
      lastTime: string
      unreadCount: number
      conversationId?: string
    }

    interface ConversationItem {
      id: string
      type: 'single' | 'group'
      name: string
      avatar: string
      description: string
      peerUserId: string
      nickName: string
      remark: string
      lastMessage: string
      lastTime: string
      unreadCount: number
      online: boolean
      pinned: boolean
      updatedAt: string
    }

    interface MessageItem {
      id: string
      conversationId: string
      senderUserId: string
      senderName: string
      senderAvatar: string
      senderRole: string
      content: string
      contentType: string
      isMe: boolean
      createdAt: string
      time: string
    }

    type RichBlockType = 'image' | 'document' | 'video' | 'audio' | 'file' | 'share'
    type ShareSource = 'paper' | 'notebook' | 'note'
    type AttachmentStatus = 'uploading' | 'ready' | 'failed' | 'expired'

    interface PendingAttachmentItem {
      id: string
      file: File
      name: string
      previewUrl: string
      localPath: string
      thumbnailUrl?: string
      size: number
      mime: string
      type: RichBlockType
      progress: number
      status: AttachmentStatus
    }

    interface MixedMessageImage {
      url: string
      name?: string
      size?: number
    }

    interface MixedMessageContent {
      text: string
      images: MixedMessageImage[]
    }

    interface RichMessageBlock {
      id?: string
      type: RichBlockType
      attachmentId?: string
      name?: string
      mime?: string
      size?: number
      status?: AttachmentStatus
      progress?: number
      url?: string
      localUrl?: string
      localPath?: string
      thumbnailUrl?: string
      checksum?: string
      source?: ShareSource | string
      sourceId?: string
      title?: string
      summary?: string
      payload?: Record<string, any>
      expireAt?: string
    }

    interface RichMessageContent {
      text: string
      blocks: RichMessageBlock[]
    }

    interface FriendCreate {
      friendUserId: string
      remark?: string
    }

    interface FriendUpdate {
      remark?: string
    }

    interface ConversationMemberUpdate {
      pinned?: boolean
      hidden?: boolean
    }

    interface FriendRequestHandle {
      action: 'accepted' | 'rejected'
      remark?: string
    }

    interface GroupCreate {
      name: string
      memberUserIds: string[]
      avatar?: string
    }

    interface GroupInvite {
      memberUserIds: string[]
    }

    interface GroupUpdate {
      name?: string
      notice?: string
      avatar?: string
    }

    interface GroupJoinCreate {
      conversationId: string
      remark?: string
    }

    interface GroupMemberItem {
      id: string
      userId: string
      name: string
      avatar: string
      email: string
      role: string
      joinedAt: string
    }

    interface GroupDetail {
      id: string
      name: string
      avatar: string
      description: string
      notice: string
      ownerUserId: string
      currentUserRole: string
      records: GroupMemberItem[]
      total: number
    }

    interface MessageCreate {
      content: string
      contentType?: string
      clientMessageId?: string
    }

    interface UnreadRecord {
      conversationId: string
      unreadCount: number
    }

    interface UnreadSummary {
      records: UnreadRecord[]
      totalUnread: number
    }

    interface ReadResult {
      conversationId: string
      unreadCount: number
      totalUnread: number
    }

    interface FriendRequestItem {
      id: string
      requesterUserId: string
      requesterName: string
      requesterAvatar: string
      requesterEmail: string
      receiverUserId: string
      remark: string
      status: 'pending' | 'accepted' | 'rejected'
      createdAt: string
      handledAt: string
    }

    type NotificationType = 'friend_request' | 'group_invite' | 'group_join_request'
    type NotificationHandleType = 'friend-request' | 'group-invite' | 'group-join-request'

    interface NotificationItem {
      id: string
      type: NotificationType
      title: string
      summary: string
      requesterUserId: string
      requesterName: string
      requesterAvatar: string
      requesterEmail: string
      receiverUserId: string
      receiverName?: string
      conversationId?: string
      groupName?: string
      groupAvatar?: string
      remark: string
      status: 'pending' | 'accepted' | 'rejected'
      createdAt: string
      handledAt: string
    }

    interface NotificationList {
      records: NotificationItem[]
      total: number
      pendingCount: number
    }
  }
}
