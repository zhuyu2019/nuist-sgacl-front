export interface ApprovalMemoryItem {
  name: string
  args?: Record<string, any>
  risk?: string
  readOnly?: boolean
}

const SUBJECT_KEYS = [
  'command',
  'file_path',
  'filePath',
  'path',
  'file',
  'targetPath',
  'relativePath',
  'absolutePath',
  'pattern',
  'url',
  'uri'
]

export function buildApprovalRule(approval: ApprovalMemoryItem): string {
  const name = normalizeToolName(approval.name)
  if (!name) return ''
  const subject = extractApprovalSubject(approval.args || {})
  return subject ? `${name}(${subject})` : name
}

export function getApprovalMemoryKey(approval: ApprovalMemoryItem) {
  return buildApprovalRule(approval)
}

export function shouldRememberApproval(approval: ApprovalMemoryItem) {
  if (!buildApprovalRule(approval)) return false
  if (approval.readOnly) return false
  const risk = String(approval.risk || '').toLowerCase()
  return !/(high|danger|危险|高风险)/.test(risk)
}

export function rememberApproval(
  approval: ApprovalMemoryItem,
  memory: Set<string>
) {
  const key = getApprovalMemoryKey(approval)
  if (key) memory.add(key)
}

export function isApprovalRemembered(
  approval: ApprovalMemoryItem,
  memory: Set<string>
) {
  const key = getApprovalMemoryKey(approval)
  return Boolean(key && memory.has(key))
}

function normalizeToolName(name: string): string {
  return String(name || '').trim()
}

function extractApprovalSubject(args: Record<string, any>): string {
  for (const key of SUBJECT_KEYS) {
    const value = args[key]
    if (typeof value === 'string' && value.trim()) return normalizeSubject(value)
  }
  return ''
}

function normalizeSubject(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}
