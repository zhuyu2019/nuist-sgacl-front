export type AiChatContextType = 'global' | 'pdf' | 'markdown' | 'latex'

export type AiExecutionMode = 'chat' | 'agent'

export type AiAssistantMode = 'full' | 'embedded'

export type AiToolPolicy = 'none' | 'contextual' | 'full'

export interface AiChatRuntimePolicy {
  assistantMode?: AiAssistantMode
  executionMode?: AiExecutionMode
  toolPolicy?: AiToolPolicy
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

export const CONTEXTUAL_RUNTIME_TOOLS: Record<AiChatContextType, string[]> = {
  global: [],
  pdf: ['run_skill', 'app_api_get'],
  markdown: ['run_skill', 'app_api_get', 'app_api_post'],
  latex: ['run_skill', 'app_api_get', 'app_api_post', 'lsp_diagnostics']
}

export const CONTEXTUAL_ALLOWED_TOOL_SCOPES: Record<
  Exclude<AiChatContextType, 'global'>,
  string[]
> = {
  pdf: ['pdf', 'paper', 'backend', 'agent'],
  markdown: ['markdown', 'notebook', 'note', 'backend', 'agent'],
  latex: ['latex', 'diagnostics', 'backend', 'agent']
}

export const EMBEDDED_DENIED_TOOL_SCOPES = ['terminal', 'filesystem', 'project', 'task']

export const LATEX_EMBEDDED_DENIED_TOOL_SCOPES = ['terminal', 'project', 'task']

export const getDefaultDeniedToolScopes = (contextType: AiChatContextType) => {
  return contextType === 'latex' ? LATEX_EMBEDDED_DENIED_TOOL_SCOPES : EMBEDDED_DENIED_TOOL_SCOPES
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

export const resolveRuntimeMode = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
): AiAssistantMode => {
  const executionMode = resolveExecutionMode(runtimePolicy)
  if (runtimePolicy?.assistantMode) return runtimePolicy.assistantMode
  if (executionMode === 'chat') return 'embedded'
  return contextType === 'global' ? 'full' : 'embedded'
}

export const resolveRuntimeToolPolicy = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
): AiToolPolicy => {
  const executionMode = resolveExecutionMode(runtimePolicy)
  if (executionMode === 'chat') return 'none'
  return runtimePolicy?.toolPolicy || (contextType === 'global' ? 'full' : 'contextual')
}

export const resolveRuntimePolicy = (
  contextType: AiChatContextType,
  runtimePolicy?: AiChatRuntimePolicy
) => {
  const executionMode = resolveExecutionMode(runtimePolicy)
  const mode = resolveRuntimeMode(contextType, runtimePolicy)
  return {
    mode,
    executionMode,
    toolPolicy: resolveRuntimeToolPolicy(contextType, runtimePolicy),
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
  if (resolveExecutionMode(runtimePolicy) === 'chat') return []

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
    resolveExecutionMode(runtimePolicy) === 'agent' &&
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
