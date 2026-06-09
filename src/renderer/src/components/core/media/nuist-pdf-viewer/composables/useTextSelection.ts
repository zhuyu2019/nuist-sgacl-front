import { ref } from 'vue'
import { usePdfEvents } from './usePdfEvents'
import type { AnnotationType } from '../types'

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

let currentSelectionPageNumber: number | null = null

let currentSelectionRects: Array<{ x: number; y: number; width: number; height: number }> | null =
  null

let _handleMouseUp: ((e: MouseEvent) => void) | null = null
let _handleContextMenu: ((e: MouseEvent) => void) | null = null
let _handleMouseDown: ((e: MouseEvent) => void) | null = null
let _handleSelectionChange: (() => void) | null = null
let _handleScrollHide: (() => void) | null = null
let _handleDragStartHide: (() => void) | null = null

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

let textSelectionListenerCleanups: Array<() => void> = []

export function setTextSelectionListener(callback: (event: TextSelectionEvent) => void) {
  const { on } = usePdfEvents()

  const wrappedCallback = (data: any) => {
    callback(data as TextSelectionEvent)
  }

  const cleanups = [
    on('text:highlight', wrappedCallback),
    on('text:note', wrappedCallback),
    on('text:translate', wrappedCallback),
    on('text:explain', wrappedCallback)
  ]
  textSelectionListenerCleanups.push(...cleanups)

  return () => {
    for (const cleanup of cleanups) cleanup()
    textSelectionListenerCleanups = textSelectionListenerCleanups.filter(
      (cleanup) => !cleanups.includes(cleanup)
    )
  }
}

export function removeTextSelectionListener() {
  for (const cleanup of textSelectionListenerCleanups) cleanup()
  textSelectionListenerCleanups = []
}

export function useTextSelection() {
  const events = usePdfEvents()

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
      case 'underline':
      case 'squiggly':
        if (pageNumber) {
          events.emit('text:highlight', { text, pageNumber })
        }
        break
      case 'note':
        events.emit('text:note', { text })
        break
      case 'translate':
        events.emit('text:translate', {
          type: 'translate',
          text,
          suffix: '\n翻译成中文',
          pageNumber: pageNumber || undefined
        })
        break
      case 'explain':
        events.emit('text:explain', {
          type: 'explain',
          text,
          suffix: '\n用中文解释这段话',
          pageNumber: pageNumber || undefined
        })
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

  const bindListeners = (viewerWrapper: HTMLElement) => {
    _handleMouseUp = () => {
      setTimeout(() => {
        const selection = window.getSelection()
        const selectedText = selection?.toString().trim()

        if (selectedText && selectedText.length > 0) {
          showTextMenu()
        } else {
          hideMenu()
        }
      }, 5)
    }

    _handleContextMenu = (e: MouseEvent) => {
      e.preventDefault()
      showContextMenu(e)
    }

    _handleMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement
      const menu = document.querySelector('.pdf-text-menu')

      if (menu && !menu.contains(target)) {
        hideMenu()
      }
    }

    _handleSelectionChange = () => {
      const selection = window.getSelection()
      const selectedText = selection?.toString().trim()

      if (!selectedText || selectedText.length === 0) {
        hideMenu()
      }
    }

    _handleScrollHide = () => {
      hideMenu()
    }

    _handleDragStartHide = () => {
      hideMenu()
    }

    viewerWrapper.addEventListener('mouseup', _handleMouseUp)
    viewerWrapper.addEventListener('contextmenu', _handleContextMenu)
    document.addEventListener('mousedown', _handleMouseDown)
    document.addEventListener('selectionchange', _handleSelectionChange)
    viewerWrapper.addEventListener('scroll', _handleScrollHide)
    viewerWrapper.addEventListener('dragstart', _handleDragStartHide)
  }

  const unbindListeners = () => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (viewerWrapper) {
      if (_handleMouseUp) viewerWrapper.removeEventListener('mouseup', _handleMouseUp)
      if (_handleContextMenu) viewerWrapper.removeEventListener('contextmenu', _handleContextMenu)
      if (_handleScrollHide) viewerWrapper.removeEventListener('scroll', _handleScrollHide)
      if (_handleDragStartHide) viewerWrapper.removeEventListener('dragstart', _handleDragStartHide)
    }
    if (_handleMouseDown) document.removeEventListener('mousedown', _handleMouseDown)
    if (_handleSelectionChange)
      document.removeEventListener('selectionchange', _handleSelectionChange)

    _handleMouseUp = null
    _handleContextMenu = null
    _handleMouseDown = null
    _handleSelectionChange = null
    _handleScrollHide = null
    _handleDragStartHide = null
  }

  const createTextAnnotation = (type: AnnotationType, text: string, pageNumber: number) => {
    if (!currentSelectionRects || !pageNumber) return null

    events.emit('text:highlight', { text, pageNumber })
    return { type, text, pageNumber, rects: currentSelectionRects }
  }

  return {
    menuState,
    showTextMenu,
    showContextMenu,
    hideMenu,
    handleMenuAction,
    createTextAnnotation,
    bindListeners,
    unbindListeners
  }
}
