import { onBeforeUnmount, watch, type Ref } from 'vue'
import type * as monaco from 'monaco-editor'

interface ScrollSyncAnchor {
  sourceTop: number
  richTop: number
}

interface ScrollSyncAnchorCache {
  sourceVersion: number
  sourceScrollHeight: number
  sourceLayoutHeight: number
  richScrollHeight: number
  richClientHeight: number
  anchors: ScrollSyncAnchor[]
}

interface UseMarkdownScrollSyncOptions {
  editorScrollbarRef: Ref<any>
  editorPanelViewRef: Ref<HTMLElement | undefined>
  getSourceEditor: () => monaco.editor.IStandaloneCodeEditor | null
  syncScroll: () => boolean
  emitScroll: (scrollTop: number, scrollHeight: number) => void
}

const RICH_SCROLL_ANCHOR_OFFSET = 24
const SOURCE_SCROLL_ANCHOR_OFFSET = 12

const isBlankMarkdownLine = (line: string): boolean => line.trim() === ''

const isMarkdownTableSeparator = (line: string): boolean => {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
}

const isMarkdownTableStart = (lines: string[], index: number): boolean => {
  return (
    index + 1 < lines.length &&
    lines[index].trim().includes('|') &&
    isMarkdownTableSeparator(lines[index + 1])
  )
}

const isMarkdownListLine = (line: string): boolean => {
  return /^\s*(?:[-+*]\s+(?:\[[ xX]\]\s+)?|\d+[.)]\s+)/.test(line)
}

const isMarkdownBlockStart = (lines: string[], index: number): boolean => {
  const line = lines[index] ?? ''
  return (
    /^#{1,6}\s+/.test(line) ||
    /^\s*(?:`{3,}|~{3,})/.test(line) ||
    /^\s*\$\$/.test(line) ||
    /^\s*>/.test(line) ||
    /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line) ||
    /^\s*!\[/.test(line) ||
    isMarkdownListLine(line) ||
    isMarkdownTableStart(lines, index) ||
    /^\s*<(?:table|div|p|img|h[1-6]|ul|ol|blockquote|pre|figure|section|article)\b/i.test(line)
  )
}

const parseMarkdownBlockStartLines = (markdown: string): number[] => {
  const lines = markdown.split(/\r?\n/)
  const starts: number[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index] ?? ''
    if (isBlankMarkdownLine(line)) {
      index += 1
      continue
    }

    starts.push(index + 1)

    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/)
    if (fenceMatch) {
      const fence = fenceMatch[1]
      index += 1
      while (index < lines.length && !new RegExp(`^\\s*${fence}`).test(lines[index] ?? '')) {
        index += 1
      }
      index += 1
      continue
    }

    if (/^\s*\$\$/.test(line)) {
      const sameLineClosed = /^\s*\$\$[\s\S]+\$\$\s*$/.test(line)
      index += 1
      while (!sameLineClosed && index < lines.length && !/^\s*\$\$\s*$/.test(lines[index] ?? '')) {
        index += 1
      }
      if (!sameLineClosed) index += 1
      continue
    }

    if (isMarkdownTableStart(lines, index)) {
      index += 2
      while (index < lines.length && (lines[index] ?? '').trim().includes('|')) {
        index += 1
      }
      continue
    }

    if (isMarkdownListLine(line) || /^\s*>/.test(line)) {
      index += 1
      while (index < lines.length && !isBlankMarkdownLine(lines[index] ?? '')) {
        index += 1
      }
      continue
    }

    if (
      /^#{1,6}\s+/.test(line) ||
      /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line) ||
      /^\s*!\[/.test(line) ||
      /^\s*<(?:img|hr)\b/i.test(line)
    ) {
      index += 1
      continue
    }

    if (/^\s*<table\b/i.test(line)) {
      index += 1
      while (index < lines.length && !/<\/table>\s*$/i.test(lines[index] ?? '')) {
        index += 1
      }
      index += 1
      continue
    }

    index += 1
    while (
      index < lines.length &&
      !isBlankMarkdownLine(lines[index] ?? '') &&
      !isMarkdownBlockStart(lines, index)
    ) {
      index += 1
    }
  }

  return starts
}

const clampScrollTop = (value: number, max: number): number => {
  return Math.max(0, Math.min(value, Math.max(max, 0)))
}

export function useMarkdownScrollSync(options: UseMarkdownScrollSyncOptions) {
  let isSyncingScroll = false
  let anchorCache: ScrollSyncAnchorCache | null = null
  let resizeObserver: ResizeObserver | null = null
  let observeFrame = 0

  const invalidateScrollAnchors = (): void => {
    anchorCache = null
  }

  const getScrollableHeight = (el: HTMLElement): number => {
    return Math.max(el.scrollHeight - el.clientHeight, 0)
  }

  const getEditorScrollWrap = (): HTMLElement | undefined => {
    return (
      (options.editorScrollbarRef.value?.wrapRef as HTMLElement | undefined) ||
      options.editorPanelViewRef.value?.closest<HTMLElement>('.editor-panel-wrap') ||
      undefined
    )
  }

  const observeScrollAnchorLayout = (): void => {
    observeFrame = 0
    resizeObserver?.disconnect()
    resizeObserver = null

    if (typeof ResizeObserver === 'undefined') return

    const wrap = getEditorScrollWrap()
    const proseMirror = options.editorPanelViewRef.value?.querySelector<HTMLElement>('.ProseMirror')
    if (!wrap && !proseMirror) return

    resizeObserver = new ResizeObserver(invalidateScrollAnchors)
    if (wrap) resizeObserver.observe(wrap)
    if (proseMirror) resizeObserver.observe(proseMirror)
  }

  watch(
    () => options.editorPanelViewRef.value,
    () => {
      invalidateScrollAnchors()
      if (observeFrame) {
        cancelAnimationFrame(observeFrame)
      }
      observeFrame = requestAnimationFrame(observeScrollAnchorLayout)
    },
    { immediate: true, flush: 'post' }
  )

  const setEditorScrollTop = (top: number): void => {
    if (typeof options.editorScrollbarRef.value?.setScrollTop === 'function') {
      options.editorScrollbarRef.value.setScrollTop(top)
      return
    }

    const wrap = getEditorScrollWrap()
    if (wrap) {
      wrap.scrollTop = top
    }
  }

  const setSourceScrollTop = (top: number): void => {
    options.getSourceEditor()?.setScrollTop(top)
  }

  const getSourceScrollableHeight = (): number => {
    const sourceEditor = options.getSourceEditor()
    if (!sourceEditor) return 0
    return Math.max(sourceEditor.getScrollHeight() - sourceEditor.getLayoutInfo().height, 0)
  }

  const getRichBlockElements = (): HTMLElement[] => {
    const proseMirror = options.editorPanelViewRef.value?.querySelector<HTMLElement>('.ProseMirror')
    if (!proseMirror) return []

    return Array.from(proseMirror.children).filter((el): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false
      return el.offsetHeight > 0
    })
  }

  const getScrollSyncAnchors = (): ScrollSyncAnchor[] => {
    const wrap = getEditorScrollWrap()
    const sourceEditor = options.getSourceEditor()
    if (!wrap || !sourceEditor) return []

    const sourceModel = sourceEditor.getModel()
    const sourceVersion = sourceModel?.getVersionId() ?? 0
    const sourceScrollHeight = sourceEditor.getScrollHeight()
    const sourceLayoutHeight = sourceEditor.getLayoutInfo().height
    const richScrollHeight = wrap.scrollHeight
    const richClientHeight = wrap.clientHeight

    if (
      anchorCache &&
      anchorCache.sourceVersion === sourceVersion &&
      anchorCache.sourceScrollHeight === sourceScrollHeight &&
      anchorCache.sourceLayoutHeight === sourceLayoutHeight &&
      anchorCache.richScrollHeight === richScrollHeight &&
      anchorCache.richClientHeight === richClientHeight
    ) {
      return anchorCache.anchors
    }

    const richScrollableHeight = getScrollableHeight(wrap)
    const sourceScrollableHeight = getSourceScrollableHeight()
    const sourceLines = parseMarkdownBlockStartLines(sourceEditor.getValue())
    const richBlocks = getRichBlockElements()
    const pairCount = Math.min(sourceLines.length, richBlocks.length)

    if (pairCount <= 0) return []

    const anchors: ScrollSyncAnchor[] = [{ sourceTop: 0, richTop: 0 }]

    for (let index = 0; index < pairCount; index += 1) {
      const sourceTop = clampScrollTop(
        sourceEditor.getTopForLineNumber(sourceLines[index]) - SOURCE_SCROLL_ANCHOR_OFFSET,
        sourceScrollableHeight
      )
      const richTop = clampScrollTop(
        richBlocks[index].offsetTop - RICH_SCROLL_ANCHOR_OFFSET,
        richScrollableHeight
      )
      const lastAnchor = anchors[anchors.length - 1]

      if (sourceTop === lastAnchor.sourceTop && richTop === lastAnchor.richTop) continue
      anchors.push({ sourceTop, richTop })
    }

    const lastAnchor = anchors[anchors.length - 1]
    if (
      lastAnchor.sourceTop !== sourceScrollableHeight ||
      lastAnchor.richTop !== richScrollableHeight
    ) {
      anchors.push({
        sourceTop: sourceScrollableHeight,
        richTop: richScrollableHeight
      })
    }

    anchorCache = {
      sourceVersion,
      sourceScrollHeight,
      sourceLayoutHeight,
      richScrollHeight,
      richClientHeight,
      anchors
    }

    return anchors
  }

  const mapScrollTopByAnchors = (
    scrollTop: number,
    anchors: ScrollSyncAnchor[],
    fromKey: keyof ScrollSyncAnchor,
    toKey: keyof ScrollSyncAnchor,
    fromScrollableHeight: number,
    toScrollableHeight: number
  ): number => {
    if (anchors.length < 2) {
      const ratio = fromScrollableHeight <= 0 ? 0 : scrollTop / fromScrollableHeight
      return clampScrollTop(toScrollableHeight * ratio, toScrollableHeight)
    }

    const sourceTop = clampScrollTop(scrollTop, fromScrollableHeight)
    let previous = anchors[0]
    let next = anchors[anchors.length - 1]

    for (let index = 0; index < anchors.length; index += 1) {
      const anchor = anchors[index]
      if (anchor[fromKey] <= sourceTop) {
        previous = anchor
      }
      if (anchor[fromKey] >= sourceTop) {
        next = anchor
        break
      }
    }

    const distance = next[fromKey] - previous[fromKey]
    const progress = distance <= 0 ? 0 : (sourceTop - previous[fromKey]) / distance
    const targetTop = previous[toKey] + (next[toKey] - previous[toKey]) * progress

    return clampScrollTop(targetTop, toScrollableHeight)
  }

  const syncSourceScrollToRich = (scrollTop: number): void => {
    const wrap = getEditorScrollWrap()
    if (!wrap || !options.getSourceEditor()) return

    const richScrollableHeight = getScrollableHeight(wrap)
    const sourceScrollableHeight = getSourceScrollableHeight()
    if (sourceScrollableHeight <= 0 || richScrollableHeight <= 0) return

    const targetTop = mapScrollTopByAnchors(
      scrollTop,
      getScrollSyncAnchors(),
      'sourceTop',
      'richTop',
      sourceScrollableHeight,
      richScrollableHeight
    )
    setEditorScrollTop(targetTop)
  }

  const syncRichScrollToSource = (scrollTop: number): void => {
    const wrap = getEditorScrollWrap()
    if (!wrap || !options.getSourceEditor()) return

    const richScrollableHeight = getScrollableHeight(wrap)
    const sourceScrollableHeight = getSourceScrollableHeight()
    if (sourceScrollableHeight <= 0 || richScrollableHeight <= 0) return

    const targetTop = mapScrollTopByAnchors(
      scrollTop,
      getScrollSyncAnchors(),
      'richTop',
      'sourceTop',
      richScrollableHeight,
      sourceScrollableHeight
    )
    setSourceScrollTop(targetTop)
  }

  const syncFromSourceScroll = (scrollTop: number): void => {
    if (!options.syncScroll() || isSyncingScroll) return

    isSyncingScroll = true
    syncSourceScrollToRich(scrollTop)
    requestAnimationFrame(() => {
      isSyncingScroll = false
    })
  }

  const handleEditorPanelScroll = ({ scrollTop }: { scrollTop: number }): void => {
    const wrap = getEditorScrollWrap()
    if (!wrap) return

    const scrollableHeight = getScrollableHeight(wrap)
    options.emitScroll(scrollTop, scrollableHeight)

    if (!options.syncScroll() || isSyncingScroll) return
    if (!options.getSourceEditor() || scrollableHeight <= 0) return

    isSyncingScroll = true
    syncRichScrollToSource(scrollTop)
    requestAnimationFrame(() => {
      isSyncingScroll = false
    })
  }

  const setScrollRatio = (ratio: number): void => {
    const wrap = getEditorScrollWrap()
    if (!wrap) return

    const nextRatio = Math.max(0, Math.min(1, ratio))
    isSyncingScroll = true
    setEditorScrollTop(getScrollableHeight(wrap) * nextRatio)

    if (options.getSourceEditor()) {
      setSourceScrollTop(getSourceScrollableHeight() * nextRatio)
    }

    requestAnimationFrame(() => {
      isSyncingScroll = false
    })
  }

  onBeforeUnmount(() => {
    if (observeFrame) {
      cancelAnimationFrame(observeFrame)
    }
    resizeObserver?.disconnect()
    resizeObserver = null
  })

  return {
    getScrollableHeight,
    getEditorScrollWrap,
    setEditorScrollTop,
    invalidateScrollAnchors,
    handleEditorPanelScroll,
    setScrollRatio,
    syncFromSourceScroll,
    syncRichScrollToSource
  }
}
