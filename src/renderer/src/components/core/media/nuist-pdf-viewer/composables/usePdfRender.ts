import '@/utils/pdfjs-compat'
import { TextLayerBuilder } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { usePdfState } from './core/usePdfState'
import { usePdfViewport } from './core/usePdfViewport'
import { usePdfCursor } from './interaction/usePdfCursor'
import { usePdfViewer } from './usePdfViewer'
import { usePdfEvents } from './usePdfEvents'
import { RenderQueue } from './infra/RenderQueue'
import { VirtualScrollManager } from './infra/VirtualScrollManager'

const TEXT_CONTENT_PARAMS = {
  includeMarkedContent: true,
  disableNormalization: true
}

const renderQueue = new RenderQueue(2)
const virtualScroll = new VirtualScrollManager({
  bufferAbove: 2,
  bufferBelow: 2,
  maxRendered: 8,
  releaseDistance: 8
})

let renderGeneration = 0
let virtualScrollCleanup: (() => void) | null = null
let visibleRenderFrame = 0

export function usePdfRender() {
  const {
    pdfContainer,
    currentScale,
    pdfDocument,
    isEnableTextSelection,
    renderedPages,
    setIsInitialLoading
  } = usePdfState()
  const viewport = usePdfViewport()
  const cursor = usePdfCursor()
  const events = usePdfEvents()

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const loadPdfFromUrl = async (pdfUrl: string) => {
    await loadPdfSource(pdfUrl)
  }

  const loadPdfFromData = async (data: ArrayBuffer) => {
    if (!pdfContainer.value) return

    await loadPdfSource(new Uint8Array(data))
  }

  const loadPdfSource = async (source: string | Uint8Array) => {
    if (!pdfContainer.value) return

    cleanupVirtualScroll()
    renderQueue.clear()
    renderGeneration++

    const { initPdfDocument, totalPages } = usePdfViewer()
    const doc = await initPdfDocument(source)
    if (!doc || !pdfContainer.value) return

    pdfContainer.value.innerHTML = ''
    createAllPageContainers(totalPages.value, pdfContainer.value)
    bindVirtualScroll()

    await renderVisiblePages(true)
    setIsInitialLoading(false)
    cursor.updateTextSelectionState()
  }

  const createAllPageContainers = (total: number, container: HTMLElement) => {
    const fragment = document.createDocumentFragment()
    for (let pageNumber = 1; pageNumber <= total; pageNumber++) {
      fragment.appendChild(createPageContainerElement(pageNumber))
    }
    container.appendChild(fragment)
  }

  const createPageContainerElement = (pageNumber: number) => {
    const container = document.createElement('div')
    container.className = 'pdf-page-container relative block'
    container.style.width = 'fit-content'
    container.style.maxWidth = 'none'
    container.style.margin = '0 auto 16px auto'
    container.setAttribute('data-page-number', pageNumber.toString())

    const placeholder = document.createElement('div')
    placeholder.className = 'pdf-placeholder bg-gray-100'
    placeholder.style.width = `${Math.round(viewport.DEFAULT_PAGE_WIDTH * currentScale.value)}px`
    placeholder.style.height = `${Math.round(viewport.DEFAULT_PAGE_HEIGHT * currentScale.value)}px`
    placeholder.style.margin = '0 auto'

    container.appendChild(placeholder)
    return container
  }

  const renderPage = async (
    pageNumber: number,
    pdfContainer: HTMLElement,
    generation = renderGeneration
  ) => {
    if (generation !== renderGeneration) return

    const container = pdfContainer.querySelector(
      `[data-page-number="${pageNumber}"]`
    ) as HTMLElement
    if (!container) return

    if (container.querySelector('canvas.pdf-page')) return

    const canvas = document.createElement('canvas')
    canvas.className = 'pdf-page bg-white shadow-sm'

    const placeholder = container.querySelector('.pdf-placeholder')
    if (placeholder) {
      container.replaceChild(canvas, placeholder)
    } else {
      container.insertBefore(canvas, container.firstChild)
    }

    if (!pdfDocument.value) return
    const page = await pdfDocument.value.getPage(pageNumber)
    if (generation !== renderGeneration) return

    viewport.cachePageDimensions(pageNumber, page)
    await renderCanvas(canvas, page)

    if (isEnableTextSelection.value) {
      await renderTextLayer(page, canvas)
    }

    setIsInitialLoading(false)
    renderedPages.add(pageNumber)
    events.emit('page:rendered', { pageNumber })
  }

  const renderCanvas = async (canvas: HTMLCanvasElement, page: any) => {
    const context = canvas.getContext('2d')
    if (!context) return

    const view = page.getViewport({ scale: currentScale.value })

    const w = Math.round(view.width)
    const h = Math.round(view.height)

    canvas.width = w
    canvas.height = h
    canvas.style.width = `${w}px`
    canvas.style.height = `${h}px`

    await page.render({
      canvas,
      canvasContext: context,
      viewport: view
    }).promise
  }

  const renderTextLayer = async (page: any, canvas: HTMLCanvasElement) => {
    if (!canvas.parentElement) return

    const container = canvas.parentElement as HTMLElement

    canvas.style.position = 'relative'
    canvas.style.display = 'block'
    container.style.position = 'relative'

    const scaleValue = currentScale.value.toString()
    container.style.setProperty('--scale-factor', scaleValue)
    container.style.setProperty('--total-scale-factor', scaleValue)

    const textLayerBuilder = new TextLayerBuilder({ pdfPage: page })
    const textLayerDiv = textLayerBuilder.div

    const view = page.getViewport({ scale: currentScale.value })
    textLayerDiv.style.width = `${Math.round(view.width)}px`
    textLayerDiv.style.height = `${Math.round(view.height)}px`
    textLayerDiv.style.position = 'absolute'
    textLayerDiv.style.top = '0'
    textLayerDiv.style.left = '0'
    textLayerDiv.style.padding = '0'
    textLayerDiv.style.margin = '0'

    container.appendChild(textLayerDiv)

    await textLayerBuilder.render({
      viewport: view,
      images: null as any,
      textContentParams: TEXT_CONTENT_PARAMS
    })
    ;(textLayerDiv as any)._textLayerBuilder = textLayerBuilder
    ;(textLayerDiv as any)._page = page
    ;(textLayerDiv as any)._viewport = view
  }

  const bindVirtualScroll = () => {
    const wrapper = pdfContainer.value?.closest('.pdf-viewer-wrapper') as HTMLElement | null
    if (!wrapper) return

    const schedule = () => {
      if (visibleRenderFrame) return
      visibleRenderFrame = requestAnimationFrame(() => {
        visibleRenderFrame = 0
        void renderVisiblePages()
      })
    }

    wrapper.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)

    virtualScrollCleanup = () => {
      wrapper.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      if (visibleRenderFrame) {
        cancelAnimationFrame(visibleRenderFrame)
        visibleRenderFrame = 0
      }
    }
  }

  const cleanupVirtualScroll = () => {
    virtualScrollCleanup?.()
    virtualScrollCleanup = null
    renderQueue.clear()
    renderGeneration++
  }

  const renderVisiblePages = async (forceFirstPage = false) => {
    if (!pdfDocument.value || !pdfContainer.value || usePdfState().totalPages.value === 0) return

    const total = usePdfState().totalPages.value
    const visibleRange = forceFirstPage
      ? { start: 1, end: Math.min(total, 3) }
      : viewport.getVisiblePageRange()
    const renderRange = virtualScroll.getRenderRange(visibleRange.start, visibleRange.end, total)
    const generation = renderGeneration

    Array.from(renderedPages).forEach((pageNumber) => {
      if (virtualScroll.shouldRelease(pageNumber, renderRange.start, renderRange.end)) {
        releasePage(pageNumber)
      }
    })

    const tasks: Promise<void>[] = []
    for (let pageNumber = renderRange.start; pageNumber <= renderRange.end; pageNumber++) {
      const container = pdfContainer.value.querySelector(
        `[data-page-number="${pageNumber}"]`
      ) as HTMLElement | null
      if (!container || container.querySelector('canvas.pdf-page')) continue

      tasks.push(
        renderQueue.add(async () => {
          if (!pdfContainer.value || generation !== renderGeneration) return
          await renderPage(pageNumber, pdfContainer.value, generation)
        })
      )
    }

    await Promise.allSettled(tasks)
    cursor.updateTextSelectionState()
  }

  const releasePage = (pageNumber: number) => {
    if (!pdfContainer.value) return

    const container = pdfContainer.value.querySelector(
      `[data-page-number="${pageNumber}"]`
    ) as HTMLElement | null
    if (!container) return

    container.querySelector('canvas.pdf-page')?.remove()
    container.querySelector('.textLayer')?.remove()

    if (!container.querySelector('.pdf-placeholder')) {
      const placeholder = document.createElement('div')
      placeholder.className = 'pdf-placeholder bg-gray-100'
      placeholder.style.width = `${viewport.getPageWidth(pageNumber)}px`
      placeholder.style.height = `${viewport.getPageHeight(pageNumber)}px`
      placeholder.style.margin = '0 auto'
      container.insertBefore(placeholder, container.firstChild)
    }

    renderedPages.delete(pageNumber)
    events.emit('page:released', { pageNumber })
  }

  const updateAllPages = async () => {
    if (!pdfDocument.value || !pdfContainer.value) return

    const renderedPageNumbers = Array.from(renderedPages)
    const updatePromises: Promise<void>[] = []
    const generation = renderGeneration

    for (const pageNumber of renderedPageNumbers) {
      const container = pdfContainer.value?.querySelector(
        `[data-page-number="${pageNumber}"]`
      ) as HTMLElement
      if (container) {
        updatePromises.push(
          renderQueue.add(async () => {
            if (generation !== renderGeneration) return
            await updatePageScale(container, pageNumber, generation)
          })
        )
      }
    }

    await Promise.allSettled(updatePromises)
    await renderVisiblePages()
    cursor.updateTextSelectionState()
  }

  const updatePageScale = async (
    container: HTMLElement,
    pageNumber: number,
    generation = renderGeneration
  ) => {
    if (!pdfDocument.value) return

    const canvas = container.querySelector('canvas.pdf-page') as HTMLCanvasElement
    const textLayer = container.querySelector('.textLayer') as HTMLElement

    if (!canvas || !textLayer) {
      if (pdfContainer.value) {
        await renderPage(pageNumber, pdfContainer.value, generation)
      }
      return
    }

    canvas.style.transform = ''
    canvas.style.marginLeft = ''
    canvas.style.marginRight = ''

    const page = await pdfDocument.value.getPage(pageNumber)
    if (generation !== renderGeneration) return
    await renderCanvas(canvas, page)

    if (isEnableTextSelection.value) {
      await updateTextLayer(textLayer, page)
    }
  }

  const updateTextLayer = async (textLayerDiv: HTMLElement, page: any) => {
    const textLayerBuilder = (textLayerDiv as any)._textLayerBuilder
    if (!textLayerBuilder) return

    const container = textLayerDiv.parentElement
    if (container) {
      const scaleValue = currentScale.value.toString()
      container.style.setProperty('--scale-factor', scaleValue)
      container.style.setProperty('--total-scale-factor', scaleValue)
    }

    const view = page.getViewport({ scale: currentScale.value })
    textLayerDiv.style.width = `${Math.round(view.width)}px`
    textLayerDiv.style.height = `${Math.round(view.height)}px`

    await textLayerBuilder.render({
      viewport: view,
      images: null as any,
      textContentParams: TEXT_CONTENT_PARAMS
    })
  }

  return {
    loadPdfFromUrl,
    loadPdfFromData,
    updateAllPlaceholders: viewport.updateAllPlaceholders,
    updateCanvasesSizeOnly: viewport.updateCanvasCssSizes,
    updateAllPages,
    renderVisiblePages,
    cleanupVirtualScroll
  }
}
