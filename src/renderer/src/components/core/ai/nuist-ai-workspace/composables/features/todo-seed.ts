export type SeedTodoStatus = 'pending' | 'in_progress' | 'completed'

export interface SeedTodoItem {
  content: string
  status: SeedTodoStatus
  activeForm?: string
  level: 0 | 1
}

const LIST_ITEM_RE = /^(\s*)(?:[-*+]\s+|(?:\d+)[.)]\s+)(.+)$/
const REQUESTED_TASK_COUNT_RE = /(?:建立|创建|生成|列出)\s*(\d+)\s*个(?:任务|待办|todo)/i
const REQUIREMENT_HEADING_RE = /^\s*(?:要求|约束|规则|注意|说明)\s*[:：]?\s*$/
const SEQUENCE_RE = /(先|然后|接着|再|最后|第一步|第二步|第三步)\s*([^，。；;\n]+)/g
const MULTI_STEP_HINT_RE = /分步骤|逐步|一步步|任务列表|待办|todo|计划|先.+再.+/
const EDIT_KEYWORDS = [
  '修改',
  '实现',
  '重构',
  '修复',
  '调整',
  '优化',
  '补齐',
  '接入',
  '改一下',
  '改成',
  '新增',
  '删除'
]
const ANALYZE_KEYWORDS = [
  '查看',
  '看看',
  '分析',
  '对比',
  '比较',
  '排查',
  '定位',
  '阅读',
  '梳理',
  '重看',
  '研究',
  'review'
]
const VERIFY_KEYWORDS = ['验证', '测试', 'test', 'check', '确认']

function hasKeyword(text: string, keywords: string[]) {
  return keywords.some((keyword) => text.includes(keyword))
}

function cleanTodoText(text: string) {
  return text
    .replace(/^[\s:：,，;；]+/, '')
    .replace(/(?:边做边维护任务列表|维护任务列表|同步任务列表|更新任务列表|todo 面板|todo列表).*$/i, '')
    .replace(/[。；;，,\s]+$/, '')
    .trim()
}

function toSeedTodos(items: Array<{ content: string; level?: number }>): SeedTodoItem[] {
  return items
    .map((item, index) => ({
      content: cleanTodoText(item.content),
      status: (index === 0 ? 'in_progress' : 'pending') as SeedTodoStatus,
      level: (Number(item.level) === 1 ? 1 : 0) as 0 | 1
    }))
    .filter((item) => item.content)
    .slice(0, 20)
}

function getRequestedTaskCount(prompt: string): number {
  const matched = prompt.match(REQUESTED_TASK_COUNT_RE)
  const count = Number(matched?.[1])
  return Number.isFinite(count) && count > 0 ? Math.min(count, 20) : 0
}

function extractMarkdownTodos(prompt: string): SeedTodoItem[] {
  const items: Array<{ content: string; level?: number }> = []
  const requestedTaskCount = getRequestedTaskCount(prompt)

  for (const line of prompt.split(/\r?\n/)) {
    if (requestedTaskCount && items.length >= requestedTaskCount) break
    if (items.length >= 2 && REQUIREMENT_HEADING_RE.test(line)) break

    const matched = line.match(LIST_ITEM_RE)
    if (!matched) continue
    const indent = matched[1] || ''
    const rawContent = matched[2] || ''
    const content = rawContent.replace(/^\[[ xX]\]\s*/, '')
    items.push({
      content,
      level: indent.length > 0 ? 1 : 0
    })
  }

  const taskItems = requestedTaskCount ? items.slice(0, requestedTaskCount) : items
  return taskItems.length >= 2 ? toSeedTodos(taskItems) : []
}

function extractSequencedTodos(prompt: string): SeedTodoItem[] {
  const items: Array<{ content: string; level?: number }> = []

  for (const matched of prompt.matchAll(SEQUENCE_RE)) {
    const content = matched[2] || ''
    items.push({ content, level: 0 })
  }

  return items.length >= 2 ? toSeedTodos(items) : []
}

function extractPathHint(prompt: string) {
  const matched = prompt.match(
    /([A-Za-z]:[\\/][^\s，。；;]+|(?:[A-Za-z0-9_.-]+\/)+[A-Za-z0-9_.-]+)/
  )
  return matched?.[1] || ''
}

function isLikelyMultiStep(prompt: string) {
  const text = prompt.replace(/\s+/g, ' ').trim()
  if (!text) return false
  if (MULTI_STEP_HINT_RE.test(text)) return true

  const connectorCount = (text.match(/然后|接着|最后|同时|并且|以及|先|再/g) || []).length
  const hasAction =
    hasKeyword(text, EDIT_KEYWORDS) ||
    hasKeyword(text, ANALYZE_KEYWORDS) ||
    hasKeyword(text, VERIFY_KEYWORDS)

  if (connectorCount >= 2 && hasAction) return true
  if (hasKeyword(text, EDIT_KEYWORDS) && hasKeyword(text, VERIFY_KEYWORDS)) return true
  if (hasKeyword(text, ANALYZE_KEYWORDS) && text.length >= 12) return true
  return false
}

function buildTemplateTodos(prompt: string): SeedTodoItem[] {
  const text = prompt.replace(/\s+/g, ' ').trim()
  const pathHint = extractPathHint(text)
  const targetLabel = pathHint ? `定位 ${pathHint}` : '定位相关代码'
  const verifyLabel = hasKeyword(text, VERIFY_KEYWORDS) ? '运行验证并确认结果' : '检查结果并整理结论'

  if (hasKeyword(text, ANALYZE_KEYWORDS) && !hasKeyword(text, EDIT_KEYWORDS)) {
    if (text.includes('对比') || text.includes('比较')) {
      return toSeedTodos([
        { content: targetLabel },
        { content: '对比关键差异' },
        { content: '总结结论' }
      ])
    }
    return toSeedTodos([
      { content: targetLabel },
      { content: '阅读并分析现状' },
      { content: '总结结论' }
    ])
  }

  return toSeedTodos([
    { content: '分析需求并定位代码' },
    { content: '执行修改' },
    { content: verifyLabel }
  ])
}

export function buildSeedTodosFromPrompt(prompt: string): SeedTodoItem[] {
  const text = String(prompt || '').trim()
  if (!text) return []

  const markdownTodos = extractMarkdownTodos(text)
  if (markdownTodos.length) return markdownTodos

  const sequencedTodos = extractSequencedTodos(text)
  if (sequencedTodos.length) return sequencedTodos

  if (!isLikelyMultiStep(text)) return []
  return buildTemplateTodos(text)
}
