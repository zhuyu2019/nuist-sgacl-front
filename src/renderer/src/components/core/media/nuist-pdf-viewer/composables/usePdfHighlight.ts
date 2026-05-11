import { ref, watch } from 'vue'
import { usePdfViewer } from './usePdfViewer'
import { getSavedSelectionRects } from './useTextSelection'
import type { AnnotationType } from '../types'

export interface Highlight {
  id: string
  pageNumber: number
  type: AnnotationType
  text: string
  color: string
  rects: Array<{ x: number; y: number; width: number; height: number }>
  createdAt: string
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export function usePdfHighlight() {
  const { pdfContainer } = usePdfViewer()

  const highlights = ref<Highlight[]>([])
  const currentHighlightColor = ref('#ffeb3b')

  const generateHighlightId = () => {
    return `highlight-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }

  const getSelectionRects = (pageNumber: number) => {
    if (!pdfContainer.value) {
      return null
    }

    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) {
      return null
    }

    const range = selection.getRangeAt(0)
    const rects = Array.from(range.getClientRects())

    const validRects = rects.filter((rect) => rect.width > 0 && rect.height > 0)

    if (validRects.length === 0) {
      return null
    }

    const pageContainer = pdfContainer.value.querySelector(
      `[data-page-number="${pageNumber}"]`
    ) as HTMLElement
    if (!pageContainer) {
      return null
    }

    const containerRect = pageContainer.getBoundingClientRect()

    const highlightRects = validRects.map((rect) => ({
      x: rect.left - containerRect.left,
      y: rect.top - containerRect.top,
      width: rect.width,
      height: rect.height
    }))

    return {
      rects: highlightRects,
      text: range.toString().trim()
    }
  }

  const addHighlight = (pageNumber: number, color?: string, type: AnnotationType = 'highlight') => {
    let selectionData = getSelectionRects(pageNumber)

    if (!selectionData) {
      const savedRects = getSavedSelectionRects()
      const selection = window.getSelection()
      const text = selection?.toString().trim() || ''

      if (savedRects && savedRects.length > 0) {
        selectionData = {
          rects: savedRects.map((rect) => ({
            ...rect,
            height: rect.height * 0.5,
            y: rect.y + rect.height * 0.25
          })),
          text
        }
      }
    } else {
      selectionData.rects = selectionData.rects.map((rect) => ({
        ...rect,
        height: rect.height * 0.5,
        y: rect.y + rect.height * 0.25
      }))
    }

    if (!selectionData) {
      return null
    }

    const highlight: Highlight = {
      id: generateHighlightId(),
      pageNumber,
      type,
      text: selectionData.text,
      color: color || currentHighlightColor.value,
      rects: selectionData.rects,
      createdAt: new Date().toISOString()
    }

    highlights.value.push(highlight)

    renderHighlight(highlight)

    window.getSelection()?.removeAllRanges()

    return highlight
  }

  const renderHighlight = (highlight: Highlight) => {
    if (!pdfContainer.value) {
      return
    }

    const pageContainer = pdfContainer.value.querySelector(
      `[data-page-number="${highlight.pageNumber}"]`
    ) as HTMLElement
    if (!pageContainer) {
      return
    }

    let highlightLayer = pageContainer.querySelector('.highlight-layer') as HTMLElement
    if (!highlightLayer) {
      highlightLayer = document.createElement('div')
      highlightLayer.className = 'highlight-layer'
      highlightLayer.style.position = 'absolute'
      highlightLayer.style.top = '0'
      highlightLayer.style.left = '0'
      highlightLayer.style.width = '100%'
      highlightLayer.style.height = '100%'
      highlightLayer.style.pointerEvents = 'none'
      highlightLayer.style.zIndex = '3'
      pageContainer.appendChild(highlightLayer)
    }

    highlight.rects.forEach((rect) => {
      const rectEl = document.createElement('div')
      rectEl.style.position = 'absolute'
      rectEl.style.left = `${rect.x}px`
      rectEl.style.top = `${rect.y}px`
      rectEl.style.width = `${rect.width}px`
      rectEl.style.height = `${rect.height}px`
      rectEl.style.pointerEvents = 'auto'
      rectEl.style.cursor = 'pointer'
      rectEl.className = `pdf-highlight-rect pdf-annotation-${highlight.type}`
      rectEl.dataset.highlightId = highlight.id

      switch (highlight.type) {
        case 'highlight':
          rectEl.style.backgroundColor = highlight.color
          rectEl.style.opacity = '0.4'
          break
        case 'underline':
          rectEl.style.borderBottom = `2px solid ${highlight.color}`
          rectEl.style.boxSizing = 'border-box'
          break
        case 'squiggly':
          rectEl.style.background = `linear-gradient(45deg, transparent 40%, ${highlight.color} 40%, ${highlight.color} 60%, transparent 60%)`
          rectEl.style.backgroundSize = '4px 2px'
          rectEl.style.backgroundPosition = '0 100%'
          rectEl.style.backgroundRepeat = 'repeat-x'
          break
      }

      rectEl.addEventListener('click', (e) => {
        e.stopPropagation()
        onHighlightClick(highlight)
      })

      highlightLayer.appendChild(rectEl)
    })
  }

  const onHighlightClick = (_highlight: Highlight) => {}

  const removeHighlight = (highlightId: string) => {
    const index = highlights.value.findIndex((h) => h.id === highlightId)
    if (index === -1) return

    highlights.value.splice(index, 1)

    if (!pdfContainer.value) return

    const highlightEls = pdfContainer.value.querySelectorAll(`[data-highlight-id="${highlightId}"]`)
    highlightEls.forEach((el) => el.remove())
  }

  const clearAllHighlights = () => {
    highlights.value = []

    if (!pdfContainer.value) return

    const highlightLayers = pdfContainer.value.querySelectorAll('.highlight-layer')
    highlightLayers.forEach((layer) => layer.remove())
  }

  const reRenderAllHighlights = () => {
    if (!pdfContainer.value) return

    const highlightLayers = pdfContainer.value.querySelectorAll('.highlight-layer')
    highlightLayers.forEach((layer) => layer.remove())

    highlights.value.forEach((highlight) => {
      renderHighlight(highlight)
    })
  }

  const saveHighlightsToStorage = (paperId: string) => {
    if (!paperId) return
    try {
      const key = `pdf-highlights-${paperId}`
      localStorage.setItem(key, JSON.stringify(highlights.value))
    } catch (error) {}
  }

  const loadHighlightsFromStorage = (paperId: string) => {
    if (!paperId) return
    try {
      const key = `pdf-highlights-${paperId}`
      const data = localStorage.getItem(key)
      if (data) {
        highlights.value = JSON.parse(data)
        highlights.value.forEach((highlight) => {
          renderHighlight(highlight)
        })
      }
    } catch (error) {}
  }

  watch(highlights, () => {}, { deep: true })

  return {
    highlights,
    currentHighlightColor,
    addHighlight,
    removeHighlight,
    clearAllHighlights,
    reRenderAllHighlights,
    saveHighlightsToStorage,
    loadHighlightsFromStorage,
    setHighlightColor: (color: string) => {
      currentHighlightColor.value = color
    }
  }
}
