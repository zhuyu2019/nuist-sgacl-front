export type MarkdownAiAction = 'expand' | 'continue' | 'polish' | 'explain'

export interface MarkdownSelectionRange {
  from: number
  to: number
}

export interface MarkdownSelectionPayload {
  action: MarkdownAiAction
  selectedText: string
  range: MarkdownSelectionRange
  noteId?: string
  noteTitle?: string
}

export type MarkdownAiApplyMode = 'replace' | 'insertAfter'

export interface MarkdownAiApplyPayload extends MarkdownSelectionPayload {
  resultText: string
  applyMode: MarkdownAiApplyMode
}
