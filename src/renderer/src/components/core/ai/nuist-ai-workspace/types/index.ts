export type AiContextType = 'global' | 'pdf' | 'markdown' | 'latex' | 'ssh'

export type AiWorkspaceMode = 'window' | 'panel'

export type AiAssistantMode = 'full' | 'embedded'

export type AiExecutionMode = 'chat' | 'agent'

export type AiToolPolicy = 'none' | 'contextual' | 'full'

export type AiSkillPolicy = 'none' | 'contextual' | 'all'

export interface AiRuntimePolicy {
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

export interface AiQuickAction {
  key: string
  label: string
  icon: string
  type: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

export interface AiWorkspaceConfig {
  contextType: AiContextType
  contextId?: string
  contextTitle?: string
  runtimePolicy: AiRuntimePolicy
}
