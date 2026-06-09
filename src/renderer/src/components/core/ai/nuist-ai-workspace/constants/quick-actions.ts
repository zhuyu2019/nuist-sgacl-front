export interface AiQuickActionItem {
  key: string
  label: string
  icon: string
  type: 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info'
}

export const DEFAULT_AI_QUICK_ACTIONS: AiQuickActionItem[] = [
  { key: 'explain', label: '解释', icon: 'ri:lightbulb-line', type: 'primary' },
  { key: 'translate', label: '翻译', icon: 'ri:translate-2', type: 'success' },
  { key: 'summarize', label: '总结', icon: 'ri:file-list-3-line', type: 'warning' },
  { key: 'keywords', label: '关键词', icon: 'ri:key-2-line', type: 'info' }
]

export const AI_QUICK_ACTION_PROMPTS: Record<string, string> = {
  explain: '请解释以下内容：\n\n',
  translate: '请翻译为中文：\n\n',
  summarize: '请总结以下内容：\n\n',
  keywords: '请提取以下内容的关键词：\n\n'
}

export function getAiQuickActionPrompt(key: string) {
  return AI_QUICK_ACTION_PROMPTS[key] || ''
}
