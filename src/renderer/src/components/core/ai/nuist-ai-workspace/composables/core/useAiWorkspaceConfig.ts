import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { AiContextType, AiRuntimePolicy, AiWorkspaceConfig } from '../../types'
import { CONTEXTUAL_ALLOWED_TOOL_SCOPES, getDefaultDeniedToolScopes } from '../infra/runtime-policy'

const GLOBAL_POLICY: AiRuntimePolicy = {
  assistantMode: 'embedded',
  executionMode: 'chat',
  toolPolicy: 'none',
  skillPolicy: 'none',
  skillOnly: false,
  requireUserConfirm: true
}

const PDF_POLICY: AiRuntimePolicy = {
  assistantMode: 'embedded',
  toolPolicy: 'contextual',
  skillPolicy: 'contextual',
  skillOnly: true,
  allowedSkills: ['nuist-pdf-assistant', 'nuist-notebook'],
  allowedToolScopes: CONTEXTUAL_ALLOWED_TOOL_SCOPES.pdf,
  deniedToolScopes: getDefaultDeniedToolScopes('pdf'),
  requireUserConfirm: true
}

const MARKDOWN_POLICY: AiRuntimePolicy = {
  assistantMode: 'embedded',
  toolPolicy: 'contextual',
  skillPolicy: 'contextual',
  skillOnly: true,
  allowedSkills: ['nuist-notebook'],
  allowedToolScopes: CONTEXTUAL_ALLOWED_TOOL_SCOPES.markdown,
  deniedToolScopes: getDefaultDeniedToolScopes('markdown'),
  requireUserConfirm: true
}

const LATEX_POLICY: AiRuntimePolicy = {
  assistantMode: 'embedded',
  toolPolicy: 'contextual',
  skillPolicy: 'contextual',
  skillOnly: true,
  allowedSkills: ['nuist-latex-assistant', 'nuist-notebook'],
  allowedToolScopes: CONTEXTUAL_ALLOWED_TOOL_SCOPES.latex,
  deniedToolScopes: getDefaultDeniedToolScopes('latex'),
  requireUserConfirm: true
}

const SSH_POLICY: AiRuntimePolicy = {
  assistantMode: 'embedded',
  toolPolicy: 'contextual',
  skillPolicy: 'none',
  skillOnly: false,
  allowedToolScopes: CONTEXTUAL_ALLOWED_TOOL_SCOPES.ssh,
  deniedToolScopes: getDefaultDeniedToolScopes('ssh'),
  requireUserConfirm: true
}

const DEFAULT_CONTEXT_POLICY: Record<AiContextType, AiRuntimePolicy> = {
  global: GLOBAL_POLICY,
  pdf: PDF_POLICY,
  markdown: MARKDOWN_POLICY,
  latex: LATEX_POLICY,
  ssh: SSH_POLICY
}

function mergeStringList(base?: string[], override?: string[]) {
  const merged = [...(base || []), ...(override || [])]
  return merged.length ? Array.from(new Set(merged)) : undefined
}

export function resolveAiRuntimePolicy(
  contextType: AiContextType,
  runtimePolicy?: AiRuntimePolicy
): AiRuntimePolicy {
  const base = DEFAULT_CONTEXT_POLICY[contextType] || GLOBAL_POLICY
  return {
    ...base,
    ...runtimePolicy,
    allowedToolScopes: mergeStringList(base.allowedToolScopes, runtimePolicy?.allowedToolScopes),
    deniedToolScopes: mergeStringList(base.deniedToolScopes, runtimePolicy?.deniedToolScopes),
    metadata: {
      ...(base.metadata || {}),
      ...(runtimePolicy?.metadata || {})
    }
  }
}

export function useAiWorkspaceConfig(options: {
  contextType: MaybeRefOrGetter<AiContextType>
  contextId?: MaybeRefOrGetter<string | undefined>
  contextTitle?: MaybeRefOrGetter<string | undefined>
  runtimePolicy?: MaybeRefOrGetter<AiRuntimePolicy | undefined>
}) {
  const config = computed<AiWorkspaceConfig>(() => {
    const contextType = toValue(options.contextType)
    return {
      contextType,
      contextId: toValue(options.contextId),
      contextTitle: toValue(options.contextTitle),
      runtimePolicy: resolveAiRuntimePolicy(contextType, toValue(options.runtimePolicy))
    }
  })

  const storageScopeKey = computed(() => {
    const contextType = toValue(options.contextType)
    const id = toValue(options.contextId) || 'global'
    return `${contextType}:${id}`
  })

  return {
    config,
    storageScopeKey
  }
}
