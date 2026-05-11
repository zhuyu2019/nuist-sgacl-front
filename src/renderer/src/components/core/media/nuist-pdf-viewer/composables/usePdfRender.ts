import { TextLayerBuilder } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { usePdfState } from './core/usePdfState'
import { usePdfViewport } from './core/usePdfViewport'
import { usePdfCursor } from './interaction/usePdfCursor'
import { usePdfViewer } from './usePdfViewer'

const TEXT_CONTENT_PARAMS = {
  includeMarkedContent: true,
  disableNormalization: true
}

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

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const loadPdfFromUrl = async (pdfUrl: string) => {
    if (!pdfContainer.value) return

    const { initPdfDocument, totalPages } = usePdfViewer()
    await initPdfDocument(pdfUrl)

    const containerPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      containerPromises.push(createPageContainer(pageNumber, pdfContainer.value!))
    }
    await Promise.all(containerPromises)

    const renderPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      renderPromises.push(renderPage(pageNumber, pdfContainer.value!))
    }
    await Promise.all(renderPromises)

    cursor.updateTextSelectionState()
  }

  const loadPdfFromData = async (data: ArrayBuffer) => {
    if (!pdfContainer.value) return

    const { initPdfDocument, totalPages } = usePdfViewer()
    await initPdfDocument(new Uint8Array(data))

    const containerPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      containerPromises.push(createPageContainer(pageNumber, pdfContainer.value!))
    }
    await Promise.all(containerPromises)

    const renderPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      renderPromises.push(renderPage(pageNumber, pdfContainer.value!))
    }
    await Promise.all(renderPromises)

    cursor.updateTextSelectionState()
  }

  const createPageContainer = async (pageNumber: number, pdfContainer: HTMLElement) => {
    const container = document.createElement('div')
    container.className = 'pdf-page-container relative block'
    container.style.width = 'fit-content'
    container.style.maxWidth = '100%'
    container.style.margin = '0 auto 16px auto'
    container.setAttribute('data-page-number', pageNumber.toString())

    const placeholder = document.createElement('div')
    placeholder.className = 'pdf-placeholder bg-gray-100'
    placeholder.style.width = `${Math.round(viewport.DEFAULT_PAGE_WIDTH * currentScale.value)}px`
    placeholder.style.height = `${Math.round(viewport.DEFAULT_PAGE_HEIGHT * currentScale.value)}px`
    placeholder.style.margin = '0 auto'

    container.appendChild(placeholder)
    pdfContainer.appendChild(container)
  }

  const renderPage = async (pageNumber: number, pdfContainer: HTMLElement) => {
    const container = pdfContainer.querySelector(
      `[data-page-number="${pageNumber}"]`
    ) as HTMLElement
    if (!container) return

    if (container.querySelector('canvas')) return

    const canvas = document.createElement('canvas')
    canvas.className = 'pdf-page bg-white shadow-sm'

    const placeholder = container.querySelector('.pdf-placeholder')
    if (placeholder) {
      container.replaceChild(canvas, placeholder)
    } else {
      container.appendChild(canvas)
    }

    if (!pdfDocument.value) return
    const page = await pdfDocument.value.getPage(pageNumber)

    viewport.cachePageDimensions(pageNumber, page)
    await renderCanvas(canvas, page)

    if (isEnableTextSelection.value) {
      await renderTextLayer(page, canvas)
    }

    setIsInitialLoading(false)
    renderedPages.add(pageNumber)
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

    view.width = w
    view.height = h

    await page.render({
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
      textContentParams: TEXT_CONTENT_PARAMS
    })
    ;(textLayerDiv as any)._textLayerBuilder = textLayerBuilder
    ;(textLayerDiv as any)._page = page
    ;(textLayerDiv as any)._viewport = view
  }

  const updateAllPages = async () => {
    if (!pdfDocument.value || !pdfContainer.value) return

    const renderedPageNumbers = Array.from(renderedPages)
    const updatePromises: Promise<void>[] = []

    for (const pageNumber of renderedPageNumbers) {
      const container = pdfContainer.value?.querySelector(
        `[data-page-number="${pageNumber}"]`
      ) as HTMLElement
      if (container) {
        updatePromises.push(updatePageScale(container, pageNumber))
      }
    }

    await Promise.all(updatePromises)
    cursor.updateTextSelectionState()
  }

  const updatePageScale = async (container: HTMLElement, pageNumber: number) => {
    if (!pdfDocument.value) return

    const canvas = container.querySelector('canvas') as HTMLCanvasElement
    const textLayer = container.querySelector('.textLayer') as HTMLElement

    if (!canvas || !textLayer) {
      if (pdfContainer.value) {
        await renderPage(pageNumber, pdfContainer.value)
      }
      return
    }

    canvas.style.transform = ''
    canvas.style.marginLeft = ''
    canvas.style.marginRight = ''

    const page = await pdfDocument.value.getPage(pageNumber)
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
      textContentParams: TEXT_CONTENT_PARAMS
    })
  }

  return {
    loadPdfFromUrl,
    loadPdfFromData,
    updateAllPlaceholders: viewport.updateAllPlaceholders,
    updateCanvasesSizeOnly: viewport.updateCanvasCssSizes,
    updateAllPages
  }
}
