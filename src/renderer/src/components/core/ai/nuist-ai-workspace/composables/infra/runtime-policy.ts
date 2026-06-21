export type AiChatContextType = 'global' | 'pdf' | 'markdown' | 'latex' | 'ssh'

export type AiExecutionMode = 'chat' | 'agent'

export type AiAssistantMode = 'full' | 'embedded'

export type AiToolPolicy = 'none' | 'contextual' | 'full'

export type AiSkillPolicy = 'none' | 'contextual' | 'all'

export interface AiChatRuntimePolicy {
  assistantMode?: AiAssistantMode
  executionMode?: AiExecutionMode
  toolPolicy?: AiToolPolicy
  skillPolicy?: AiSkillPolicy
  skillOnly?: boolean
  allowedSkills?: string[]
  allowedToolScopes?: string[]
  deniedToolScopes?: string[]
  requireUserConfirm?: boolean
  metadata?: Record<string, unknown>
}

export type MaybeGetter<T> = T | (() => T)

export interface UseChatOptions {
  contextTitle?: MaybeGetter<string | undefined>
  selectedText?: MaybeGetter<string | undefined>
  runtimePolicy?: MaybeGetter<AiChatRuntimePolicy | undefined>
  metadata?: MaybeGetter<Record<string, unknown> | undefined>
}

export interface SendMessageOptions {
  enableThinking?: boolean
  selectedText?: string
  action?: string
  onChunk?: (chunk: string) => void
}

export interface RuntimeToolSettings {
  toolsEnabled?: boolean
  allowedTools?: string[]
}

export interface RuntimeMetadataOptions {
  contextType: AiChatContextType
  contextId?: string
  contextTitle?: string
  selectedText?: string
  runtimePolicy?: AiChatRuntimePolicy
  metadata?: Record<string, unknown>
  apiBaseUrl: string
  accessToken?: string
}

export interface RuntimeConversationState {
  mode?: string
  workspace?: string
}

export interface ConversationRuntimePolicyOptions {
  contextType: AiChatContextType
  runtimePolicy?: AiChatRuntimePolicy
  conversation?: RuntimeConversationState | null
  draftWorkspace?: string
  fallbackExecutionMode?: AiExecutionMode
}

export const CONTEXTUAL_RUNTIME_TOOLS: Record<AiChatContextType, string[]> = {
  global: [],
  pdf: ['run_skill', 'app_api_get', 'app_api_post', 'ask'],
  markdown: ['run_skill', 'app_api_get', 'app_api_post', 'ask'],
  latex: ['run_skill', 'app_api_get', 'app_api_post', 'ask', 'lsp_diagnostics'],
  ssh: [
    'ssh_execute_command',
    'ssh_get_server_info',
    'ssh_get_system_status',
    'ssh_list_directory',
    'ssh_read_file',
    'ssh_list_processes',
    'ssh_get_firewall_info',
    'ssh_list_local_directory',
    'ssh_read_local_file',
    'ssh_upload_local_file'
  ]
}

export const CONTEXTUAL_ALLOWED_TOOL_SCOPES: Record<
  Exclude<AiChatContextType, 'global'>,
  string[]
> = {
  pdf: ['pdf', 'paper', 'backend', 'agent', 'ask'],
  markdown: ['markdown', 'notebook', 'note', 'backend', 'agent', 'ask'],
  latex: ['latex', 'diagnostics', 'backend', 'agent', 'ask'],
  ssh: ['ssh']
}

export const CONTEXTUAL_ALLOWED_SKILLS: Partial<Record<AiChatContextType, string[]>> = {
  pdf: ['nuist-pdf-assistant', 'nuist-notebook'],
  markdown: ['nuist-notebook'],
  latex: ['nuist-latex-assistant', 'nuist-notebook']
}

export const EMBEDDED_DENIED_TOOL_SCOPES = ['terminal', 'filesystem', 'project', 'task']

export const getDefaultDeniedToolScopes = (_contextType: AiChatContextType) => {
  return EMBEDDED_DENIED_TOOL_SCOPES
}

export const resolveMaybe = <T>(value: MaybeGetter<T> | undefined): T | undefined => {
  if (typeof value === 'function') {
    return (value as () => T)()
  }
  return value
}

export const normalizeSendOptions = (value?: boolean | SendMessageOptions): SendMessageOptions => {
  if (typeof value === 'object' && value) return value
  return { enableThinking: value }
}

export const buildPromptWithSelection = (text: string, selectedText?: string) => {
  const content = String(text || '').trim()
  const selection = String(selectedText || '').trim()
  if (!selection || content.includes(selection)) return content
  return `${content}\n\n选中内容：\n${selection}`
}

export const getContextualRuntimeTools = (contextType: AiChatContextType) => {
  return CONTEXTUAL_RUNTIME_TOOLS[contextType]
}

export const getDefaultAllowedToolScopes = (contextType: AiChatContextType) => {
  if (contextType === 'global') return undefined
  return CONTEXTUAL_ALLOWED_TOOL_SCOPES[contextType]
}

const mergeStringList = (base?: string[], override?: string[]) => {
  const merged = [...(base || []), ...(override || [])]
  return merged.length ? Array.from(new Set(merged)) : undefined
}

export const resolveExecutionMode = (runtimePolicy?: AiChatRuntimePolicy): AiExecutionMode =>
  runtimePolicy?.executionMode || 'agent'

const resolveContextExecutionMode = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
): AiExecutionMode => runtimePolicy?.executionMode || (contextType === 'global' ? 'chat' : 'agent')

const normalizeRuntimeWorkspace = (workspace?: string) =>
  String(workspace || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+$/, '')

export const resolveConversationExecutionMode = (
  options: ConversationRuntimePolicyOptions
): AiExecutionMode => {
  const runtimePolicy = options.runtimePolicy
  if (options.contextType !== 'global') {
    return runtimePolicy?.executionMode || 'agent'
  }

  const conversation = options.conversation
  const workspace = normalizeRuntimeWorkspace(
    String(conversation?.workspace || options.draftWorkspace || '')
  )

  if (conversation) {
    if (conversation.mode === 'chat') return 'chat'
    if (conversation.mode === 'project' || workspace) return 'agent'
    return 'chat'
  }

  if (workspace) return 'agent'
  return runtimePolicy?.executionMode || options.fallbackExecutionMode || 'chat'
}

export const resolveConversationRuntimePolicy = (
  options: ConversationRuntimePolicyOptions
): AiChatRuntimePolicy => {
  const executionMode = resolveConversationExecutionMode(options)
  const runtimePolicy: AiChatRuntimePolicy = {
    ...options.runtimePolicy,
    executionMode
  }

  if (options.contextType === 'global' && executionMode === 'agent') {
    return {
      ...runtimePolicy,
      assistantMode: runtimePolicy.assistantMode === 'embedded' ? 'full' : runtimePolicy.assistantMode,
      toolPolicy: runtimePolicy.toolPolicy === 'none' ? 'full' : runtimePolicy.toolPolicy,
      skillPolicy: runtimePolicy.skillPolicy === 'none' ? 'all' : runtimePolicy.skillPolicy,
      skillOnly: false,
      requireUserConfirm: runtimePolicy.requireUserConfirm === true ? false : runtimePolicy.requireUserConfirm
    }
  }

  if (options.contextType === 'global' && executionMode === 'chat') {
    return {
      ...runtimePolicy,
      assistantMode: 'embedded',
      toolPolicy: 'none',
      skillPolicy: 'none',
      skillOnly: false
    }
  }

  return runtimePolicy
}

export const buildAssistantReplyStylePrompt = (runtimePolicy?: AiChatRuntimePolicy) => {
  if (resolveExecutionMode(runtimePolicy) === 'chat') return ''
  return '回复中不要使用 emoji、颜文字或装饰性表情符号；需要表达确认、进度、强调或情绪时，使用专业、克制、清晰的普通文本。'
}

export const resolveRuntimeMode = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
): AiAssistantMode => {
  const executionMode = resolveContextExecutionMode(contextType, runtimePolicy)
  if (runtimePolicy?.assistantMode) return runtimePolicy.assistantMode
  if (executionMode === 'chat') return 'embedded'
  return contextType === 'global' ? 'full' : 'embedded'
}

export const resolveRuntimeToolPolicy = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
): AiToolPolicy => {
  const executionMode = resolveContextExecutionMode(contextType, runtimePolicy)
  if (executionMode === 'chat') return 'none'
  return runtimePolicy?.toolPolicy || (contextType === 'global' ? 'full' : 'contextual')
}

export const resolveRuntimePolicy = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
) => {
  const executionMode = resolveContextExecutionMode(contextType, runtimePolicy)
  const mode = resolveRuntimeMode(contextType, runtimePolicy)
  return {
    mode,
    executionMode,
    toolPolicy: resolveRuntimeToolPolicy(contextType, runtimePolicy),
    skillPolicy:
      runtimePolicy?.skillPolicy ||
      (executionMode === 'chat' ? 'none' : contextType === 'global' ? 'all' : 'contextual'),
    skillOnly:
      runtimePolicy?.skillOnly ?? (executionMode === 'agent' && contextType !== 'global' && contextType !== 'ssh'),
    allowedSkills: mergeStringList(CONTEXTUAL_ALLOWED_SKILLS[contextType], runtimePolicy?.allowedSkills),
    allowedToolScopes: mergeStringList(
      getDefaultAllowedToolScopes(contextType),
      runtimePolicy?.allowedToolScopes
    ),
    deniedToolScopes: mergeStringList(
      mode === 'embedded' ? getDefaultDeniedToolScopes(contextType) : undefined,
      runtimePolicy?.deniedToolScopes
    ),
    requireUserConfirm: runtimePolicy?.requireUserConfirm ?? mode === 'embedded'
  }
}

export const resolveRuntimeTools = (
  contextType: AiChatContextType,
  runtimePolicy: AiChatRuntimePolicy | undefined,
  ctxSettings: RuntimeToolSettings
) => {
  if (resolveContextExecutionMode(contextType, runtimePolicy) === 'chat') return []

  const policy = resolveRuntimeToolPolicy(contextType, runtimePolicy)
  if (policy === 'none') return []
  if (policy === 'contextual') return getContextualRuntimeTools(contextType)
  return ctxSettings.toolsEnabled && ctxSettings.allowedTools?.length
    ? ctxSettings.allowedTools
    : undefined
}

export const shouldShowWorkspaceControls = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
) => {
  return (
    resolveContextExecutionMode(contextType, runtimePolicy) === 'agent' &&
    resolveRuntimeToolPolicy(contextType, runtimePolicy) === 'full'
  )
}

export const resolveRuntimeMetadata = (options: RuntimeMetadataOptions) => {
  return {
    contextType: options.contextType,
    contextId: options.contextId,
    contextTitle: options.contextTitle,
    selectedText: options.selectedText,
    apiBaseUrl: options.apiBaseUrl,
    accessToken: options.accessToken,
    ...(options.runtimePolicy?.metadata || {}),
    ...(options.metadata || {})
  }
}
