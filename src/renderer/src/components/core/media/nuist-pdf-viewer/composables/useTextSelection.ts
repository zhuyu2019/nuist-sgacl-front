import { ref } from 'vue'

export type TextSelectionEvent = {
  type: 'translate' | 'copy' | 'highlight' | 'note' | 'explain'
  text: string
  pageNumber?: number
  suffix?: string
}

export interface TextSelectionMenuState {
  visible: boolean
  x: number
  y: number
  selectedText: string
  pageNumber?: number
}

let eventEmitter: ((event: TextSelectionEvent) => void) | null = null

let currentSelectionPageNumber: number | null = null

let currentSelectionRects: Array<{ x: number; y: number; width: number; height: number }> | null =
  null

const saveCurrentSelectionRects = () => {
  const selection = window.getSelection()
  if (!selection || selection.rangeCount === 0) {
    currentSelectionRects = null
    return
  }

  const range = selection.getRangeAt(0)
  const rects = Array.from(range.getClientRects())
  const validRects = rects.filter((rect) => rect.width > 0 && rect.height > 0)

  if (validRects.length === 0) {
    currentSelectionRects = null
    return
  }

  const pageNumber = currentSelectionPageNumber
  if (!pageNumber) {
    currentSelectionRects = null
    return
  }

  let element: Node | null = range.commonAncestorContainer
  element = element.nodeType === Node.TEXT_NODE ? element.parentElement : (element as Element)

  let pageContainer: HTMLElement | null = null
  while (element) {
    if (element instanceof HTMLElement && element.hasAttribute('data-page-number')) {
      const pageNum = parseInt(element.getAttribute('data-page-number') || '0')
      if (pageNum === pageNumber) {
        pageContainer = element
      }
      break
    }
    element = element.parentElement
  }

  if (!pageContainer) {
    currentSelectionRects = null
    return
  }

  const containerRect = pageContainer.getBoundingClientRect()

  currentSelectionRects = validRects.map((rect) => ({
    x: rect.left - containerRect.left,
    y: rect.top - containerRect.top,
    width: rect.width,
    height: rect.height
  }))
}

export const getSavedSelectionRects = () => {
  return currentSelectionRects
}

export function setTextSelectionListener(callback: (event: TextSelectionEvent) => void) {
  eventEmitter = callback
}

export function removeTextSelectionListener() {
  eventEmitter = null
}

export function useTextSelection() {
  const menuState = ref<TextSelectionMenuState>({
    visible: false,
    x: 0,
    y: 0,
    selectedText: ''
  })

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const getSelectedText = (): string => {
    const selection = window.getSelection()
    return selection?.toString().trim() || ''
  }

  const getSelectionPosition = () => {
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) {
      return { x: 0, y: 0 }
    }

    const range = selection.getRangeAt(0)
    const rect = range.getBoundingClientRect()

    return {
      x: rect.left + rect.width / 2 - 100,
      y: rect.top - 50
    }
  }

  const constrainMenuPosition = (x: number, y: number): { x: number; y: number } => {
    const container = document.querySelector('.pdf-viewer-container') as HTMLElement
    if (!container) {
      return {
        x: Math.max(10, x),
        y: Math.max(10, y)
      }
    }

    const containerRect = container.getBoundingClientRect()
    const menuWidth = 340
    const menuHeight = 45
    const extraPadding = 8

    let constrainedX = x
    let constrainedY = y

    if (x + menuWidth > containerRect.right) {
      constrainedX = containerRect.right - menuWidth - extraPadding
    }

    if (constrainedX < containerRect.left + extraPadding) {
      constrainedX = containerRect.left + extraPadding
    }

    if (y + menuHeight > containerRect.bottom) {
      constrainedY = containerRect.bottom - menuHeight - extraPadding
    }

    if (constrainedY < containerRect.top + extraPadding) {
      constrainedY = containerRect.top + extraPadding
    }

    return { x: constrainedX, y: constrainedY }
  }

  const showTextMenu = () => {
    const text = getSelectedText()
    if (!text) return

    currentSelectionPageNumber = getCurrentPageNumber()
    saveCurrentSelectionRects()

    const position = getSelectionPosition()
    const constrained = constrainMenuPosition(position.x, position.y)

    menuState.value = {
      visible: true,
      x: constrained.x,
      y: constrained.y,
      selectedText: text
    }
  }

  const showContextMenu = (event: MouseEvent) => {
    const text = getSelectedText()

    currentSelectionPageNumber = getCurrentPageNumber()
    saveCurrentSelectionRects()

    const constrained = constrainMenuPosition(event.clientX, event.clientY)

    menuState.value = {
      visible: true,
      x: constrained.x,
      y: constrained.y,
      selectedText: text
    }
  }

  const hideMenu = () => {
    menuState.value.visible = false
  }

  const handleMenuAction = (action: string, text: string) => {
    const pageNumber = currentSelectionPageNumber

    switch (action) {
      case 'copy':
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard
            .writeText(text)
            .then(() => {})
            .catch(() => {
              fallbackCopy(text)
            })
        } else {
          fallbackCopy(text)
        }
        break
      case 'highlight':
        if (eventEmitter && pageNumber) {
          eventEmitter({ type: 'highlight', text, pageNumber })
        }
        break
      case 'note':
        if (eventEmitter) {
          eventEmitter({ type: 'note', text })
        }
        break
      case 'translate':
        if (eventEmitter) {
          eventEmitter({ type: 'translate', text, suffix: '\n翻译成中文' })
        }
        break
      case 'explain':
        if (eventEmitter) {
          eventEmitter({ type: 'explain', text, suffix: '\n用中文解释这段话' })
        }
        break
    }
  }

  const getCurrentPageNumber = (): number | null => {
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) {
      return null
    }

    const range = selection.getRangeAt(0)
    const container = range.commonAncestorContainer

    let element: Node | null =
      container.nodeType === Node.TEXT_NODE ? container.parentElement : (container as Element)
    while (element) {
      if (element instanceof HTMLElement && element.hasAttribute('data-page-number')) {
        return parseInt(element.getAttribute('data-page-number') || '0')
      }
      element = element.parentElement
    }

    return null
  }

  const fallbackCopy = (text: string) => {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.top = '0'
    textarea.style.left = '0'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)

    textarea.select()
    textarea.setSelectionRange(0, text.length)

    try {
      document.execCommand('copy')
    } catch (_e) {}
  }

  return {
    menuState,
    showTextMenu,
    showContextMenu,
    hideMenu,
    handleMenuAction
  }
}
