export type ToolbarConfig = {
  isShowPdfToolBar?: boolean
  isShowFileUpload?: boolean
  isShowZoomControls?: boolean
  isShowTableOfContents?: boolean
  isShowThumbnails?: boolean
  isShowPageNavigation?: boolean
  isEnableTextSelection?: boolean
  isOnlyRenderFirstPage?: boolean
}

export type RendererConfig = {
  width?: string | number
  height?: string | number
  minWidth?: string | number
  minHeight?: string | number
  maxWidth?: string | number
  maxHeight?: string | number
  paddingTop?: boolean
}

export interface TocItem {
  page: number
  title: string
  level: number
}

export interface ThumbnailItem {
  pageNumber: number
  dataUrl: string
}

export type CursorMode = 'pan' | 'select'

export type AnnotationType =
  | 'highlight'
  | 'underline'
  | 'squiggly'
  | 'pen'
  | 'highlighter'
  | 'rectangle'
  | 'ellipse'
  | 'arrow'
  | 'line'
  | 'triangle'
  | 'polygon'
  | 'note'

export type DrawingTool = 'select' | AnnotationType | 'eraser'

export interface TextAnnotationData {
  rects: Array<{ x: number; y: number; width: number; height: number }>
}

export interface PenAnnotationData {
  strokes: Array<{
    points: Array<{ x: number; y: number; pressure: number }>
    width: number
  }>
}

export interface ShapeAnnotationData {
  shape: {
    startX: number
    startY: number
    endX: number
    endY: number
    lineWidth: number
    fillColor?: string | null
  }
}

export interface LineAnnotationData {
  shape: {
    startX: number
    startY: number
    endX: number
    endY: number
    lineWidth: number
  }
}

export interface PolygonAnnotationData {
  shape: {
    points: Array<{ x: number; y: number }>
    lineWidth: number
    fillColor?: string | null
  }
}

export type AnnotationData = TextAnnotationData | PenAnnotationData | ShapeAnnotationData | LineAnnotationData | PolygonAnnotationData

export interface Annotation {
  id: string
  pageNumber: number
  type: AnnotationType
  color: string
  opacity: number
  data: AnnotationData
  text?: string
  noteContent?: string
  createdAt: string
}

export interface PdfState {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pdfDocument: any | null
  currentScale: number
  pdfContainer: HTMLElement | null
  totalPages: number
  currentPage: number
  jumpToPage: number
  isInitialLoading: boolean
  isEnableTextSelection: boolean
  cursorMode: CursorMode
  drawingTool: DrawingTool
  tableOfContents: TocItem[]
  thumbnails: ThumbnailItem[]
  renderedPages: Set<number>
}

export interface PdfActions {
  initPdfDocument: (pdfUrl: string) => Promise<any>
  setCurrentScale: (scale: number) => void
  setPdfContainer: (container: HTMLElement) => void
  setCurrentPage: (page: number) => void
  setPdfDocument: (doc: any) => void
  setTotalPages: (total: number) => void
  setJumpToPage: (page: number) => void
  setIsInitialLoading: (loading: boolean) => void
  clearTableOfContents: () => void
  clearThumbnails: () => void
  addTableOfContents: (page: number, title: string, level: number) => void
  addThumbnail: (pageNumber: number, dataUrl: string) => void
  setCursorMode: (mode: CursorMode) => void
  updateTextSelectionState: () => void
}

export interface PdfViewerProps {
  toolbarConfig?: ToolbarConfig
  pdfFileUrl?: string
  rendererConfig?: RendererConfig
}

export interface PdfViewerEmits {}
