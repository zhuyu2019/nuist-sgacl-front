import { usePdfState } from '../core/usePdfState'
import { useWindowSettingsStore } from '@/store/modules/windowSettings'
import type { CursorMode, DrawingTool } from '../../types'

const TOOL_CURSOR_MAP: Record<DrawingTool, string> = {
  select: 'default',
  highlight: 'text',
  underline: 'text',
  squiggly: 'text',
  pen: 'crosshair',
  highlighter: 'crosshair',
  rectangle: 'crosshair',
  ellipse: 'crosshair',
  arrow: 'crosshair',
  line: 'crosshair',
  triangle: 'crosshair',
  polygon: 'crosshair',
  eraser: 'cell',
  note: 'text'
}

const TEXT_DISABLED_TOOLS: DrawingTool[] = ['pen', 'highlighter', 'rectangle', 'ellipse', 'arrow', 'line', 'triangle', 'polygon', 'eraser']

export function usePdfCursor() {
  const { cursorMode, drawingTool, isEnableTextSelection } = usePdfState()

  const updateTextSelectionState = () => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!viewerWrapper) return

    const textLayers = viewerWrapper.querySelectorAll('.textLayer')
    const disableText = TEXT_DISABLED_TOOLS.includes(drawingTool.value)

    textLayers.forEach((textLayer) => {
      const layer = textLayer as HTMLElement
      if (cursorMode.value === 'pan' || disableText) {
        layer.style.pointerEvents = 'none'
        layer.style.userSelect = 'none'
        layer.classList.add('pointer-events-none')
      } else {
        layer.style.pointerEvents = 'auto'
        layer.style.userSelect = 'text'
        layer.classList.remove('pointer-events-none')
      }
    })
  }

  const setCursorMode = (mode: CursorMode) => {
    cursorMode.value = mode
    updateViewerCursor()
    updateTextSelectionState()
  }

  const setDrawingTool = (tool: DrawingTool) => {
    drawingTool.value = tool
    updateViewerCursor()
    updateTextSelectionState()
  }

  const updateViewerCursor = (isGrabbing = false) => {
    const viewerWrapper = document.querySelector('.pdf-viewer-wrapper') as HTMLElement
    if (!viewerWrapper) return

    let cursor: string
    if (cursorMode.value === 'pan') {
      cursor = isGrabbing ? 'grabbing' : 'grab'
    } else {
      cursor = TOOL_CURSOR_MAP[drawingTool.value] || 'default'
    }

    viewerWrapper.style.cursor = cursor

    const containers = viewerWrapper.querySelectorAll('.pdf-container, .textLayer')
    containers.forEach((el) => {
      ;(el as HTMLElement).style.cursor = cursor
    })
  }

  const setPanMode = () => {
    setCursorMode('pan')
  }

  const setSelectMode = () => {
    setDrawingTool('select')
    setCursorMode('select')
  }

  const initCursorModeFromSettings = () => {
    try {
      const store = useWindowSettingsStore()
      cursorMode.value = store.pdfDefaultCursorMode as CursorMode
    } catch {
      cursorMode.value = 'select'
    }
  }

  return {
    cursorMode,
    drawingTool,
    isEnableTextSelection,
    setCursorMode,
    setDrawingTool,
    updateTextSelectionState,
    updateViewerCursor,
    setPanMode,
    setSelectMode,
    initCursorModeFromSettings
  }
}
