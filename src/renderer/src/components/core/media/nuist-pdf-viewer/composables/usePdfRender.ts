import { TextLayerBuilder } from 'pdfjs-dist/web/pdf_viewer.mjs'
import { usePdfViewer } from './usePdfViewer'

export function usePdfRender() {
  const {
    pdfContainer,
    currentScale,
    pdfDocument,
    isEnableTextSelection,
    renderedPages,
    setIsInitialLoading,
    updateTextSelectionState
  } = usePdfViewer()

  const DEFAULT_PAGE_WIDTH = 810
  const DEFAULT_PAGE_HEIGHT = 1144
  const TEXT_CONTENT_PARAMS = {
    includeMarkedContent: true,
    disableNormalization: true
  }

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const loadPdfFromUrl = async (pdfUrl: string) => {
    if (!pdfContainer.value) return

    const { initPdfDocument, totalPages } = usePdfViewer()
    await initPdfDocument(pdfUrl)

    const containerPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      containerPromises.push(createPageContainer(pageNumber, pdfContainer.value))
    }
    await Promise.all(containerPromises)

    const renderPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      renderPromises.push(renderPage(pageNumber, pdfContainer.value))
    }
    await Promise.all(renderPromises)

    updateTextSelectionState()
  }

  const loadPdfFromData = async (data: ArrayBuffer) => {
    if (!pdfContainer.value) return

    const { initPdfDocument, totalPages } = usePdfViewer()
    await initPdfDocument(new Uint8Array(data))

    const containerPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      containerPromises.push(createPageContainer(pageNumber, pdfContainer.value))
    }
    await Promise.all(containerPromises)

    const renderPromises: Promise<void>[] = []
    for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
      renderPromises.push(renderPage(pageNumber, pdfContainer.value))
    }
    await Promise.all(renderPromises)

    updateTextSelectionState()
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
    placeholder.style.width = `${Math.round(DEFAULT_PAGE_WIDTH * currentScale.value)}px`
    placeholder.style.height = `${Math.round(DEFAULT_PAGE_HEIGHT * currentScale.value)}px`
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

    const viewport = page.getViewport({ scale: currentScale.value })

    const w = Math.round(viewport.width)
    const h = Math.round(viewport.height)

    canvas.width = w
    canvas.height = h
    canvas.style.width = `${w}px`
    canvas.style.height = `${h}px`

    viewport.width = w
    viewport.height = h

    await page.render({
      canvasContext: context,
      viewport: viewport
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

    const viewport = page.getViewport({ scale: currentScale.value })
    textLayerDiv.style.width = `${Math.round(viewport.width)}px`
    textLayerDiv.style.height = `${Math.round(viewport.height)}px`
    textLayerDiv.style.position = 'absolute'
    textLayerDiv.style.top = '0'
    textLayerDiv.style.left = '0'
    textLayerDiv.style.padding = '0'
    textLayerDiv.style.margin = '0'

    container.appendChild(textLayerDiv)

    await textLayerBuilder.render({
      viewport: viewport,
      textContentParams: TEXT_CONTENT_PARAMS
    })
    ;(textLayerDiv as any)._textLayerBuilder = textLayerBuilder
    ;(textLayerDiv as any)._page = page
    ;(textLayerDiv as any)._viewport = viewport
  }

  const updateAllPlaceholders = () => {
    if (!pdfContainer.value) return

    const placeholders = pdfContainer.value.querySelectorAll('.pdf-placeholder')
    placeholders.forEach((placeholder) => {
      const ph = placeholder as HTMLElement
      ph.style.width = `${Math.round(DEFAULT_PAGE_WIDTH * currentScale.value)}px`
      ph.style.height = `${Math.round(DEFAULT_PAGE_HEIGHT * currentScale.value)}px`
    })
  }

  const updateCanvasesSizeOnly = () => {
    if (!pdfContainer.value) return

    renderedPages.forEach((pageNumber) => {
      const container = pdfContainer.value?.querySelector(
        `[data-page-number="${pageNumber}"]`
      ) as HTMLElement
      if (!container) return

      const canvas = container.querySelector('canvas') as HTMLCanvasElement
      if (!canvas || !pdfDocument.value) return

      pdfDocument.value.getPage(pageNumber).then((page) => {
        const viewport = page.getViewport({ scale: currentScale.value })
        const w = Math.round(viewport.width)
        const h = Math.round(viewport.height)
        canvas.style.width = `${w}px`
        canvas.style.height = `${h}px`
      })
    })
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
    updateTextSelectionState()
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

    const scrollTop = window.scrollY

    const page = await pdfDocument.value.getPage(pageNumber)
    await renderCanvas(canvas, page)

    if (isEnableTextSelection.value) {
      await updateTextLayer(textLayer, page)
    }

    window.scrollTo(0, scrollTop)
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

    const viewport = page.getViewport({ scale: currentScale.value })
    textLayerDiv.style.width = `${Math.round(viewport.width)}px`
    textLayerDiv.style.height = `${Math.round(viewport.height)}px`

    await textLayerBuilder.render({
      viewport: viewport,
      textContentParams: TEXT_CONTENT_PARAMS
    })
  }

  return {
    loadPdfFromUrl,
    loadPdfFromData,

    updateAllPlaceholders,
    updateCanvasesSizeOnly,
    updateAllPages
  }
}
