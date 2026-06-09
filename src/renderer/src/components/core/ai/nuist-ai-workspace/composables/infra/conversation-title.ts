export const DEFAULT_AI_CONVERSATION_TITLES = new Set(['', '新会话', '新对话'])

export const DEFAULT_AI_CONVERSATION_TITLE_MAX_LENGTH = 18

const REQUEST_PREFIX_RE =
  /^(请你|请|麻烦你|麻烦|帮我看看|帮我分析|帮我写|帮我生成|帮我总结|帮我解释|帮我|帮忙|你能不能|能不能|可以|我想|我需要)[，,。:：\s]*/

const trimTitlePunctuation = (text: string) =>
  text.replace(/^[，,。.!！?？:：;；、\s]+/, '').replace(/[，,。.!！?？:：;；、\s]+$/, '')

export function cleanAiConversationTitleText(text: string) {
  let cleaned = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^[\s#>*+-]+/gm, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  for (let index = 0; index < 3; index++) {
    const next = trimTitlePunctuation(cleaned.replace(REQUEST_PREFIX_RE, ''))
    if (next === cleaned) break
    cleaned = next
  }

  return trimTitlePunctuation(cleaned)
}

export function generateAiConversationTitle(
  text: string,
  maxLength = DEFAULT_AI_CONVERSATION_TITLE_MAX_LENGTH
) {
  const cleaned = cleanAiConversationTitleText(text)
  if (!cleaned) return '新会话'

  const chars = Array.from(cleaned)
  if (chars.length <= maxLength) {
    return trimTitlePunctuation(cleaned) || '新会话'
  }

  const clipped = trimTitlePunctuation(chars.slice(0, maxLength).join(''))
  return clipped ? `${clipped}...` : '新会话'
}

export function isDefaultAiConversationTitle(title: unknown) {
  return DEFAULT_AI_CONVERSATION_TITLES.has(String(title || '').trim())
}
