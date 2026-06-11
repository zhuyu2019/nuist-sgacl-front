import type { ToolCallEventItem } from './message-events'
import { isTaskToolName } from './tool-metadata'

export type TaskAutoSelectionFailureType =
  | 'intent_conflict'
  | 'ambiguous_candidates'
  | 'no_candidate'

export interface TaskAutoSelectionCandidate {
  name: string
  title: string
  description: string
  score: number | null
  confidence: string
  reason: string
  tags: string[]
  suggestedTask: string
}

export interface TaskAutoSelectionPanel {
  failureType: TaskAutoSelectionFailureType
  failureLabel: string
  message: string
  guidance: string
  summary: string
  conflictIntents: string[]
  candidates: TaskAutoSelectionCandidate[]
}

const FAILURE_LABELS: Record<TaskAutoSelectionFailureType, string> = {
  intent_conflict: '意图冲突',
  ambiguous_candidates: '候选不明确',
  no_candidate: '无明确候选'
}

const parseJsonObject = (value: unknown): Record<string, any> | null => {
  if (!value) return null
  if (typeof value === 'object') return value as Record<string, any>
  if (typeof value !== 'string') return null
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

const normalizeFailureType = (
  value: unknown,
  candidates: unknown[]
): TaskAutoSelectionFailureType => {
  if (value === 'intent_conflict' || value === 'ambiguous_candidates' || value === 'no_candidate') {
    return value
  }
  return candidates.length ? 'ambiguous_candidates' : 'no_candidate'
}

const normalizeFailureTypeValue = (
  raw: Record<string, any>,
  candidates: unknown[]
): TaskAutoSelectionFailureType => normalizeFailureType(raw.failureType ?? raw.failure_type, candidates)

const normalizeStringArray = (value: unknown): string[] =>
  Array.isArray(value)
    ? value
        .map((item) => String(item || '').trim())
        .filter(Boolean)
    : []

const normalizeStringValue = (values: unknown[]): string => {
  for (const value of values) {
    const text = String(value || '').trim()
    if (text) return text
  }
  return ''
}

const normalizeRequiresSelection = (raw: Record<string, any>): boolean => {
  const candidates = [
    raw.requiresSelection,
    raw.requires_selection,
    raw.needSelection,
    raw.needsSelection
  ]
  return candidates.some((candidate) => candidate === true)
}

const normalizeConflictIntents = (raw: Record<string, any>): string[] => {
  const candidates = [
    raw.conflictIntents,
    raw.conflict_intents,
    raw.conflict_intent_names
  ]
  for (const candidate of candidates) {
    const values = normalizeStringArray(candidate)
    if (values.length) return values
  }
  return []
}

const normalizeMessage = (raw: Record<string, any>): string =>
  normalizeStringValue([
    raw.message,
    raw.errorMessage,
    raw.error_message,
    raw.reason
  ])

const normalizeGuidance = (raw: Record<string, any>): string =>
  normalizeStringValue([
    raw.guidance,
    raw.guidanceText,
    raw.guidance_text,
    raw.userGuidance,
    raw.user_guidance
  ])

const normalizeSummary = (raw: Record<string, any>): string =>
  normalizeStringValue([
    raw.summary,
    raw.summaryText,
    raw.summary_text
  ])

const buildSuggestedTask = (agentName: string, prompt: string): string =>
  `task({ subagent_type: ${JSON.stringify(agentName)}, prompt: ${JSON.stringify(prompt)} })`

const normalizeFallbackArguments = (args: unknown): Record<string, any> | null =>
  parseJsonObject(args)

const normalizeFallbackPrompt = (args: unknown): string => {
  const normalizedArgs = normalizeFallbackArguments(args)
  if (!normalizedArgs) return ''
  const candidates = [
    normalizedArgs.prompt,
    normalizedArgs.subagent_prompt,
    normalizedArgs.subagentPrompt,
    normalizedArgs.message,
    normalizedArgs.input
  ]
  for (const candidate of candidates) {
    const text = String(candidate || '').trim()
    if (text) return text
  }
  return ''
}

const normalizeCandidateName = (raw: Record<string, any>): string => {
  const candidates = [
    raw.name,
    raw.agentType,
    raw.agent_type,
    raw.subagent_type,
    raw.subagentType,
    raw.type
  ]
  for (const candidate of candidates) {
    const text = String(candidate || '').trim()
    if (text) return text
  }
  return ''
}

const normalizeSuggestedTask = (raw: Record<string, any>): string => {
  const candidates = [
    raw.suggestedTask,
    raw.suggested_task,
    raw.suggested_task_call,
    raw.suggestedTaskCall
  ]
  for (const candidate of candidates) {
    const text = String(candidate || '').trim()
    if (text) return text
  }
  return ''
}

const normalizeCandidate = (
  value: unknown,
  fallbackPrompt: string
): TaskAutoSelectionCandidate | null => {
  if (!value || typeof value !== 'object') return null
  const raw = value as Record<string, any>
  const name = normalizeCandidateName(raw)
  if (!name) return null
  const score = Number(raw.score)
  const suggestedTask = normalizeSuggestedTask(raw)
  return {
    name,
    title: String(raw.title || name || '').trim(),
    description: String(raw.description || '').trim(),
    score: Number.isFinite(score) ? score : null,
    confidence: String(raw.confidence || '').trim(),
    reason: String(raw.reason || '').trim(),
    tags: normalizeStringArray(raw.tags),
    suggestedTask: suggestedTask || (fallbackPrompt ? buildSuggestedTask(name, fallbackPrompt) : '')
  }
}

export function getTaskAutoSelectionPanel(tool: ToolCallEventItem): TaskAutoSelectionPanel | null {
  if (!isTaskToolName(String(tool?.name || '').trim())) return null
  const result = parseJsonObject(tool.result)
  if (!result || !normalizeRequiresSelection(result)) return null

  const rawCandidates = Array.isArray(result.candidates)
    ? result.candidates
    : Array.isArray(result.selection?.alternatives)
      ? result.selection.alternatives
      : []
  const fallbackPrompt = normalizeFallbackPrompt(tool.arguments)
  const candidates = rawCandidates
    .map((candidate) => normalizeCandidate(candidate, fallbackPrompt))
    .filter((candidate): candidate is TaskAutoSelectionCandidate => Boolean(candidate))
  const failureType = normalizeFailureTypeValue(result, candidates)

  return {
    failureType,
    failureLabel: FAILURE_LABELS[failureType],
    message: normalizeMessage(result),
    guidance: normalizeGuidance(result),
    summary: normalizeSummary(result),
    conflictIntents: normalizeConflictIntents(result),
    candidates
  }
}
