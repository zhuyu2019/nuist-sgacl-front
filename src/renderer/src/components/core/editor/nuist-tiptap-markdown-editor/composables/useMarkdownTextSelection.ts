import { ref, type Ref } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import type { MarkdownAiAction, MarkdownSelectionPayload } from '@/types/markdown-ai'

interface UseMarkdownTextSelectionOptions {
  editable: () => boolean
  getEditor: () => Editor | null
  containerRef: Ref<HTMLElement | undefined>
  emitAction: (payload: MarkdownSelectionPayload) => void
}

interface SelectionMenuState {
  visible: boolean
  x: number
  y: number
}

const MENU_WIDTH = 382
const MENU_HEIGHT = 38
const MENU_OFFSET_Y = 48
const MENU_PADDING = 8

export function useMarkdownTextSelection(options: UseMarkdownTextSelectionOptions) {
  const menuState = ref<SelectionMenuState>({
    visible: false,
    x: 0,
    y: 0
  })

  const lastSelection = ref<MarkdownSelectionPayload | null>(null)
  let hideTimer: ReturnType<typeof setTimeout> | null = null

  const clearHideTimer = () => {
    if (!hideTimer) return
    clearTimeout(hideTimer)
    hideTimer = null
  }

  const getSelectionText = (from: number, to: number): string => {
    const instance = options.getEditor()
    if (!instance || from === to) return ''
    return instance.state.doc.textBetween(from, to, '\n').trim()
  }

  const isDomSelectionInsideEditor = (range: Range): boolean => {
    const container = options.containerRef.value
    if (!container) return false
    const ancestor = range.commonAncestorContainer
    const element =
      ancestor.nodeType === Node.TEXT_NODE ? ancestor.parentElement : (ancestor as Element | null)
    return Boolean(element && container.contains(element))
  }

  const constrainPosition = (x: number, y: number) => {
    const container = options.containerRef.value
    const containerRect = container?.getBoundingClientRect()
    const boundary = containerRect || {
      left: 0,
      top: 0,
      right: window.innerWidth,
      bottom: window.innerHeight
    }

    let nextX = x
    let nextY = y

    if (nextX + MENU_WIDTH > boundary.right) {
      nextX = boundary.right - MENU_WIDTH - MENU_PADDING
    }
    if (nextX < boundary.left + MENU_PADDING) {
      nextX = boundary.left + MENU_PADDING
    }
    if (nextY + MENU_HEIGHT > boundary.bottom) {
      nextY = boundary.bottom - MENU_HEIGHT - MENU_PADDING
    }
    if (nextY < boundary.top + MENU_PADDING) {
      nextY = boundary.top + MENU_PADDING
    }

    return {
      x: Math.max(MENU_PADDING, nextX),
      y: Math.max(MENU_PADDING, nextY)
    }
  }

  const showMenuFromSelection = () => {
    clearHideTimer()
    if (!options.editable()) {
      hideMenu()
      return
    }

    const instance = options.getEditor()
    if (!instance) return

    const { from, to, empty } = instance.state.selection
    const selectedText = getSelectionText(from, to)
    if (empty || !selectedText) {
      hideMenu()
      return
    }

    const domSelection = window.getSelection()
    const range = domSelection && domSelection.rangeCount > 0 ? domSelection.getRangeAt(0) : null
    if (!range || !isDomSelectionInsideEditor(range)) {
      hideMenu()
      return
    }

    const rect = range?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) {
      hideMenu()
      return
    }

    const position = constrainPosition(
      rect.left + rect.width / 2 - MENU_WIDTH / 2,
      rect.top - MENU_OFFSET_Y
    )
    menuState.value = {
      visible: true,
      x: position.x,
      y: position.y
    }
    lastSelection.value = {
      action: 'polish',
      selectedText,
      range: { from, to }
    }
  }

  const scheduleShowMenu = () => {
    clearHideTimer()
    setTimeout(showMenuFromSelection, 20)
  }

  const hideMenu = () => {
    menuState.value.visible = false
  }

  const copySelectedText = async () => {
    const text = lastSelection.value?.selectedText || ''
    if (!text) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard api unavailable')
      await navigator.clipboard.writeText(text)
      ElMessage.success('已复制到剪贴板')
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.left = '-9999px'
      textarea.style.top = '0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        document.execCommand('copy')
        ElMessage.success('已复制到剪贴板')
      } catch {
        ElMessage.error('复制失败')
      } finally {
        document.body.removeChild(textarea)
      }
    }
    hideMenu()
  }

  const handleAction = (action: MarkdownAiAction) => {
    const selection = lastSelection.value
    if (!selection?.selectedText) return
    options.emitAction({
      ...selection,
      action
    })
    hideMenu()
  }

  const handleSelectionChange = () => {
    const instance = options.getEditor()
    if (!instance || !options.editable()) {
      hideMenu()
      return
    }
    const { empty } = instance.state.selection
    if (empty) {
      hideMenu()
      return
    }
    scheduleShowMenu()
  }

  const handleMouseDown = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null
    if (target?.closest('.markdown-selection-menu')) return
    hideTimer = setTimeout(() => {
      const instance = options.getEditor()
      if (!instance || instance.state.selection.empty) hideMenu()
    }, 80)
  }

  const bind = () => {
    const container = options.containerRef.value
    container?.addEventListener('mouseup', scheduleShowMenu)
    container?.addEventListener('keyup', scheduleShowMenu)
    container?.addEventListener('scroll', hideMenu, true)
    document.addEventListener('selectionchange', handleSelectionChange)
    document.addEventListener('mousedown', handleMouseDown)
  }

  const unbind = () => {
    const container = options.containerRef.value
    container?.removeEventListener('mouseup', scheduleShowMenu)
    container?.removeEventListener('keyup', scheduleShowMenu)
    container?.removeEventListener('scroll', hideMenu, true)
    document.removeEventListener('selectionchange', handleSelectionChange)
    document.removeEventListener('mousedown', handleMouseDown)
    clearHideTimer()
  }

  return {
    menuState,
    copySelectedText,
    handleAction,
    hideMenu,
    bind,
    unbind
  }
}
