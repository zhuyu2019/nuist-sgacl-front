import type { ToolPermissionMode } from '@/store/modules/aiSettings'

export interface LocalAgentProviderInfo {
  name: string
  configured: boolean
  profileId?: string
  profileName?: string
  model?: string
  baseUrl?: string
  contextLength?: number
  reasoningContentMode?: string
  supportedReasoningEfforts?: string[]
  saved?: boolean
  maskedApiKey?: string
}

export interface LocalAgentServiceStatus {
  running: boolean
  healthy?: boolean
  pid?: number
  host: string
  port: number
  url: string
  dataDir: string
  workspaceDir: string
  entry?: string
  version?: string
  buildTime?: string
  buildHash?: string
  startedAt?: string
  buildStale?: boolean
  sourceMtimeMs?: number
  distMtimeMs?: number
  lastError?: string
}

export interface ToolGroup {
  name: string
  label: string
  tools: Api.AiManage.ToolItem[]
}

export interface SkillItem {
  name: string
  description: string
  runAs: 'inline' | 'subagent'
  allowedTools: string[]
  scope: string
  path: string
  updatedAt?: string
  bodyBytes?: number
  bodyLines?: number
  frontmatterKeys?: string[]
  issues?: SkillIssue[]
}

export interface SkillIssue {
  code: string
  severity: 'warning' | 'error'
  message: string
  paths?: string[]
}

export interface SkillDocument extends SkillItem {
  body: string
  frontmatter: Record<string, string>
}

export interface AgentOption {
  name: string
  label: string
  icon: string
}

export interface PermissionMeta {
  label: string
  icon: string
}

export type { ToolPermissionMode }
