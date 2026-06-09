import { isTerminalToolName } from '../infra/tool-metadata'

export interface ApprovalMemoryItem {
  name: string
  args?: Record<string, any>
  risk?: string
}

export function getApprovalMemoryKey(
  approval: ApprovalMemoryItem,
  fallbackWorkspace = '.'
) {
  if (!isTerminalToolName(approval.name)) return ''
  const workdir = String(approval.args?.workdir || fallbackWorkspace || '.').trim()
  return `terminal:${workdir || '.'}`
}

export function shouldRememberApproval(approval: ApprovalMemoryItem, workspace = '') {
  if (!isTerminalToolName(approval.name)) return false
  const workdir = String(approval.args?.workdir || '').trim()
  if (workdir && /^[a-zA-Z]:[\\/]/.test(workdir)) {
    const normalizedWorkspace = String(workspace || '')
      .trim()
      .toLowerCase()
    return Boolean(normalizedWorkspace && workdir.toLowerCase().startsWith(normalizedWorkspace))
  }
  return true
}

export function rememberApproval(
  approval: ApprovalMemoryItem,
  memory: Set<string>,
  fallbackWorkspace = '.'
) {
  const key = getApprovalMemoryKey(approval, fallbackWorkspace)
  if (key) memory.add(key)
}

export function isApprovalRemembered(
  approval: ApprovalMemoryItem,
  memory: Set<string>,
  fallbackWorkspace = '.'
) {
  const key = getApprovalMemoryKey(approval, fallbackWorkspace)
  return Boolean(key && memory.has(key))
}
