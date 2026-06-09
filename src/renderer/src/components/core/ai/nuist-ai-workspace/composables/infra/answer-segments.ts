type MessageLike = Record<string, any>

interface AnswerSegmentOptions {
  forceNew?: () => boolean
  consumeForceNew?: () => void
  setSegments?: (message: MessageLike, segments: any[]) => void
  isIgnoredContent?: (content: string) => boolean
  shouldDropNextContent?: (content: string) => boolean
  dropAnswerSegmentsOnBlocked?: boolean
}

interface AppendAnswerChunkResult {
  appended: boolean
  blocked: boolean
}

const readSegments = (message: MessageLike) => {
  return Array.isArray(message.segments) ? message.segments : []
}

const setSegments = (message: MessageLike, segments: any[], options: AnswerSegmentOptions) => {
  if (options.setSegments) {
    options.setSegments(message, segments)
    return
  }
  message.segments = [...segments]
}

export function ensureAiAnswerSegment(message: MessageLike, options: AnswerSegmentOptions = {}) {
  const segments = [...readSegments(message)]
  const last = segments.length > 0 ? segments[segments.length - 1] : null
  if (!options.forceNew?.() && last && last.type === 'answer') return last

  const answer = {
    _id: Date.now() + Math.random(),
    type: 'answer',
    content: '',
    label: segments.some((segment: any) => segment.type === 'answer') ? '继续回复' : '回复'
  }
  segments.push(answer)
  setSegments(message, segments, options)
  options.consumeForceNew?.()
  return answer
}

export function appendAiAnswerChunk(
  message: MessageLike,
  chunk: string,
  options: AnswerSegmentOptions = {}
): AppendAnswerChunkResult {
  if (!chunk) return { appended: false, blocked: false }

  const currentContent = String(message.content || '')
  const nextContent = `${currentContent}${chunk}`
  if (options.shouldDropNextContent?.(nextContent)) {
    message.content = ''
    if (options.dropAnswerSegmentsOnBlocked) {
      setSegments(
        message,
        readSegments(message).filter((segment: any) => segment.type !== 'answer'),
        options
      )
    }
    return { appended: false, blocked: true }
  }

  const answer = ensureAiAnswerSegment(message, options)
  answer.content = (answer.content || '') + chunk
  message.content = (message.content || '') + chunk
  setSegments(message, readSegments(message), options)
  return { appended: true, blocked: false }
}

export function buildAiContentFromAnswerSegments(
  message: MessageLike,
  options: AnswerSegmentOptions = {}
) {
  const isIgnoredContent = options.isIgnoredContent || (() => false)
  const parts = readSegments(message)
    .filter((segment: any) => segment.type === 'answer')
    .map((segment: any) => String(segment.content || '').trim())
    .filter((content: string) => content && !isIgnoredContent(content))
  return parts.join('\n\n')
}

export function createAiAnswerSegmentHelpers(options: AnswerSegmentOptions = {}) {
  return {
    ensureAnswerSegment: (message: MessageLike) => ensureAiAnswerSegment(message, options),
    appendAnswerChunk: (message: MessageLike, chunk: string) =>
      appendAiAnswerChunk(message, chunk, options),
    buildContentFromAnswerSegments: (message: MessageLike) =>
      buildAiContentFromAnswerSegments(message, options)
  }
}
