import { ref, computed } from 'vue'
import { usePdfState } from '../core/usePdfState'
import type {
  Annotation,
  AnnotationType,
  PenAnnotationData,
  ShapeAnnotationData
} from '../../types'

export function usePdfDrawing(options?: { onSaveAnnotation?: (annotation: Annotation) => void; onRemoveAnnotation?: (annotation: Annotation) => void }) {
  const onSaveAnnotation = options?.onSaveAnnotation
  const onRemoveAnnotation = options?.onRemoveAnnotation
  const { pdfContainer, drawingTool } = usePdfState()

  const currentColor = ref('#ffeb3b')
  const currentPenWidth = ref(3)

  const drawingCanvases = new Map<number, HTMLCanvasElement>()
  const drawingContexts = new Map<number, CanvasRenderingContext2D>()

  let isDrawing = false
  let currentStroke: Array<{ x: number; y: number; pressure: number }> = []
  let shapeStart: { x: number; y: number } | null = null
  let shapeSnapshot: ImageData | null = null

  // 橡皮擦模式
  const eraserMode = ref<'slide' | 'box'>('slide')
  let eraserSnapshot: ImageData | null = null

  const annotations = ref<Annotation[]>([])

  const undoStack = ref<Annotation[][]>([])
  const redoStack = ref<Annotation[][]>([])
  const canUndo = computed(() => undoStack.value.length > 0)
  const canRedo = computed(() => redoStack.value.length > 0)
  const MAX_UNDO = 20

  const pushUndoState = () => {
    undoStack.value.push(JSON.parse(JSON.stringify(annotations.value)))
    if (undoStack.value.length > MAX_UNDO) {
      undoStack.value.shift()
    }
    redoStack.value = []
  }

  const undo = () => {
    if (!canUndo.value) return
    redoStack.value.push(JSON.parse(JSON.stringify(annotations.value)))
    const prev = undoStack.value.pop()!
    annotations.value = prev
    reRenderAllDrawings()
  }

  const redo = () => {
    if (!canRedo.value) return
    undoStack.value.push(JSON.parse(JSON.stringify(annotations.value)))
    const next = redoStack.value.pop()!
    annotations.value = next
    reRenderAllDrawings()
  }

  const generateId = () => `ann-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

  // ─── Canvas 管理 ────────────────────────────────────────────

  const createDrawingCanvas = (
    pageContainer: HTMLElement,
    pageNumber: number
  ): HTMLCanvasElement => {
    const canvas = document.createElement('canvas')
    canvas.className = 'drawing-layer'
    canvas.style.position = 'absolute'
    canvas.style.top = '0'
    canvas.style.left = '0'
    canvas.style.width = '100%'
    canvas.style.height = '100%'
    canvas.style.zIndex = '4'
    canvas.style.pointerEvents = 'none'
    pageContainer.appendChild(canvas)

    updateCanvasSize(canvas, pageNumber)

    drawingCanvases.set(pageNumber, canvas)
    drawingContexts.set(pageNumber, canvas.getContext('2d')!)

    return canvas
  }

  const updateCanvasSize = (canvas: HTMLCanvasElement, pageNumber: number) => {
    const pageContainer = pdfContainer.value?.querySelector(
      `[data-page-number="${pageNumber}"]`
    ) as HTMLElement
    if (!pageContainer) return

    const rect = pageContainer.getBoundingClientRect()
    canvas.width = Math.round(rect.width)
    canvas.height = Math.round(rect.height)
  }

  const ensureCanvas = (pageNumber: number): HTMLCanvasElement | null => {
    let canvas = drawingCanvases.get(pageNumber)
    const pageContainer = pdfContainer.value?.querySelector(
      `[data-page-number="${pageNumber}"]`
    ) as HTMLElement
    if (!pageContainer) return null

    if (!canvas) {
      canvas = createDrawingCanvas(pageContainer, pageNumber)
    } else {
      updateCanvasSize(canvas, pageNumber)
      // 重新绘制已有批注（设置 canvas.width/height 会清空画布）
      reRenderPageDrawings(pageNumber)
    }
    return canvas
  }

  const setPointerEvents = (enabled: boolean) => {
    drawingCanvases.forEach((canvas) => {
      canvas.style.pointerEvents = enabled ? 'auto' : 'none'
    })
  }

  // ─── 坐标转换 ──────────────────────────────────────────────

  const eventToNormalized = (
    e: PointerEvent,
    pageNumber: number
  ): { x: number; y: number; pressure: number } => {
    const canvas = drawingCanvases.get(pageNumber)
    if (!canvas) return { x: 0, y: 0, pressure: e.pressure || 0.5 }

    const rect = canvas.getBoundingClientRect()
    const pixelX = e.clientX - rect.left
    const pixelY = e.clientY - rect.top

    return {
      x: canvas.width > 0 ? pixelX / canvas.width : 0,
      y: canvas.height > 0 ? pixelY / canvas.height : 0,
      pressure: e.pressure || 0.5
    }
  }

  const normalizedToPixel = (
    nx: number,
    ny: number,
    pageNumber: number
  ): { x: number; y: number } => {
    const canvas = drawingCanvases.get(pageNumber)
    if (!canvas) return { x: 0, y: 0 }
    return { x: nx * canvas.width, y: ny * canvas.height }
  }

  const getPageNumberFromEvent = (e: PointerEvent): number => {
    const pageEl = (e.target as HTMLElement).closest('[data-page-number]')
    return pageEl ? parseInt((pageEl as HTMLElement).dataset.pageNumber!) : 1
  }

  const getCanvasPixelCoords = (e: PointerEvent, pageNumber: number): { x: number; y: number } => {
    const ctx = drawingContexts.get(pageNumber)
    if (!ctx) return { x: e.offsetX, y: e.offsetY }
    const rect = ctx.canvas.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }

  // ─── Pointer 事件路由 ──────────────────────────────────────

  const onPointerDown = (e: PointerEvent) => {
    const tool = drawingTool.value

    if (tool === 'highlight' || tool === 'underline' || tool === 'squiggly' || tool === 'note') {
      return
    }

    const pageNumber = getPageNumberFromEvent(e)
    ensureCanvas(pageNumber)

    if (tool === 'pen') {
      onPenPointerDown(e, pageNumber)
    } else if (tool === 'highlighter') {
      onHighlighterPointerDown(e, pageNumber)
    } else if (tool === 'eraser') {
      onEraserPointerDown(e, pageNumber)
    } else if (tool === 'rectangle' || tool === 'ellipse' || tool === 'arrow' || tool === 'line' || tool === 'triangle' || tool === 'polygon') {
      onShapePointerDown(e, pageNumber)
    }
  }

  const onPointerMove = (e: PointerEvent) => {
    const tool = drawingTool.value
    if (tool === 'pen') {
      const pageNumber = getPageNumberFromEvent(e)
      onPenPointerMove(e, pageNumber)
    } else if (tool === 'highlighter') {
      const pageNumber = getPageNumberFromEvent(e)
      onHighlighterPointerMove(e, pageNumber)
    } else if (tool === 'rectangle' || tool === 'ellipse' || tool === 'arrow' || tool === 'line' || tool === 'triangle' || tool === 'polygon') {
      const pageNumber = getPageNumberFromEvent(e)
      onShapePointerMove(e, pageNumber)
    } else if (tool === 'eraser') {
      const pageNumber = getPageNumberFromEvent(e)
      onEraserPointerMove(e, pageNumber)
    }
  }

  const onPointerUp = (e: PointerEvent) => {
    const tool = drawingTool.value
    const pageNumber = getPageNumberFromEvent(e)

    if (tool === 'pen') {
      onPenPointerUp(pageNumber)
    } else if (tool === 'highlighter') {
      onHighlighterPointerUp(pageNumber)
    } else if (tool === 'rectangle' || tool === 'ellipse' || tool === 'arrow' || tool === 'line' || tool === 'triangle' || tool === 'polygon') {
      onShapePointerUp(e, pageNumber)
    } else if (tool === 'eraser') {
      onEraserPointerUp(pageNumber)
    }
  }

  // ─── 画笔 ─────────────────────────────────────────────────

  const onPenPointerDown = (e: PointerEvent, pageNumber: number) => {
    isDrawing = true
    const ctx = drawingContexts.get(pageNumber)
    if (!ctx) return

    const pos = eventToNormalized(e, pageNumber)
    currentStroke = [pos]
    const cp = getCanvasPixelCoords(e, pageNumber)

    ctx.beginPath()
    ctx.moveTo(cp.x, cp.y)
    ctx.lineWidth = currentPenWidth.value * pos.pressure
    ctx.strokeStyle = currentColor.value
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }

  const onPenPointerMove = (e: PointerEvent, pageNumber: number) => {
    if (!isDrawing) return
    const ctx = drawingContexts.get(pageNumber)
    if (!ctx) return

    const pos = eventToNormalized(e, pageNumber)
    currentStroke.push(pos)
    const cp = getCanvasPixelCoords(e, pageNumber)

    ctx.lineWidth = currentPenWidth.value * pos.pressure
    ctx.lineTo(cp.x, cp.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cp.x, cp.y)
  }

  const onPenPointerUp = (pageNumber: number) => {
    if (!isDrawing) return
    isDrawing = false

    if (currentStroke.length < 2) {
      currentStroke = []
      return
    }

    const annotation: Annotation = {
      id: generateId(),
      pageNumber,
      type: 'pen',
      color: currentColor.value,
      opacity: 1,
      data: {
        strokes: [{ points: [...currentStroke], width: currentPenWidth.value }]
      },
      createdAt: new Date().toISOString()
    }

    pushUndoState()
    annotations.value.push(annotation)
    if (onSaveAnnotation) onSaveAnnotation(annotation)
    currentStroke = []
    return annotation
  }

  // ─── 荧光笔 ──────────────────────────────────────────────

  const onHighlighterPointerDown = (e: PointerEvent, pageNumber: number) => {
    isDrawing = true
    const ctx = drawingContexts.get(pageNumber)
    if (!ctx) return

    const pos = eventToNormalized(e, pageNumber)
    currentStroke = [pos]
    const cp = getCanvasPixelCoords(e, pageNumber)

    ctx.beginPath()
    ctx.moveTo(cp.x, cp.y)
    ctx.lineWidth = Math.max(currentPenWidth.value * 3, 12)
    ctx.strokeStyle = currentColor.value
    ctx.globalAlpha = 0.35
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }

  const onHighlighterPointerMove = (e: PointerEvent, pageNumber: number) => {
    if (!isDrawing) return
    const ctx = drawingContexts.get(pageNumber)
    if (!ctx) return

    const pos = eventToNormalized(e, pageNumber)
    currentStroke.push(pos)
    const cp = getCanvasPixelCoords(e, pageNumber)

    ctx.lineTo(cp.x, cp.y)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(cp.x, cp.y)
  }

  const onHighlighterPointerUp = (pageNumber: number) => {
    if (!isDrawing) return
    isDrawing = false
    const ctx = drawingContexts.get(pageNumber)

    if (ctx) {
      ctx.globalAlpha = 1.0
    }

    if (currentStroke.length < 2) {
      currentStroke = []
      return
    }

    const annotation: Annotation = {
      id: generateId(),
      pageNumber,
      type: 'highlighter',
      color: currentColor.value,
      opacity: 0.35,
      data: {
        strokes: [{ points: [...currentStroke], width: Math.max(currentPenWidth.value * 3, 12) }]
      },
      createdAt: new Date().toISOString()
    }

    pushUndoState()
    annotations.value.push(annotation)
    if (onSaveAnnotation) onSaveAnnotation(annotation)
    currentStroke = []
    return annotation
  }

  // ─── 形状 ─────────────────────────────────────────────────

  const onShapePointerDown = (e: PointerEvent, pageNumber: number) => {
    const ctx = drawingContexts.get(pageNumber)
    if (!ctx) return

    shapeStart = eventToNormalized(e, pageNumber)
    shapeSnapshot = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
  }

  const onShapePointerMove = (e: PointerEvent, pageNumber: number) => {
    if (!shapeStart || !shapeSnapshot) return
    const ctx = drawingContexts.get(pageNumber)
    if (!ctx) return

    ctx.putImageData(shapeSnapshot, 0, 0)

    const endPixel = getCanvasPixelCoords(e, pageNumber)
    const startPixel = normalizedToPixel(shapeStart.x, shapeStart.y, pageNumber)

    drawShapePreview(
      ctx,
      drawingTool.value as AnnotationType,
      startPixel,
      endPixel,
      currentColor.value,
      currentPenWidth.value
    )
  }

  const onShapePointerUp = (e: PointerEvent, pageNumber: number) => {
    if (!shapeStart) return

    const ctx = drawingContexts.get(pageNumber)
    if (ctx && shapeSnapshot) {
      ctx.putImageData(shapeSnapshot, 0, 0)
    }

    const endNorm = eventToNormalized(e, pageNumber)

    const annotation: Annotation = {
      id: generateId(),
      pageNumber,
      type: drawingTool.value as AnnotationType,
      color: currentColor.value,
      opacity: 1,
      data: {
        shape: {
          startX: shapeStart.x,
          startY: shapeStart.y,
          endX: endNorm.x,
          endY: endNorm.y,
          lineWidth: currentPenWidth.value
        }
      },
      createdAt: new Date().toISOString()
    }

    pushUndoState()
    annotations.value.push(annotation)
    renderAnnotation(annotation)
    if (onSaveAnnotation) onSaveAnnotation(annotation)

    shapeStart = null
    shapeSnapshot = null
    return annotation
  }

  // ─── 滑动擦除 + 框选擦除 ──────────────────────────────────
  let isErasing = false
  let eraserStartPos: { x: number; y: number } | null = null
  let lastEraserPos: { x: number; y: number } = { x: 0, y: 0 }

  const onEraserPointerDown = (e: PointerEvent, pageNumber: number) => {
    isErasing = true
    const pos = eventToNormalized(e, pageNumber)
    eraserStartPos = { x: pos.x, y: pos.y }
    lastEraserPos = { x: pos.x, y: pos.y }

    if (eraserMode.value === 'box') {
      // 框选模式：保存画布快照，稍后绘制选择框
      const ctx = drawingContexts.get(pageNumber)
      if (ctx) {
        eraserSnapshot = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
      }
    } else {
      // 滑动模式：立即擦除点击处的笔迹
      tryEraseAt(pos.x, pos.y, pageNumber)
    }
  }

  const onEraserPointerMove = (e: PointerEvent, pageNumber: number) => {
    if (!isErasing) return
    const pos = eventToNormalized(e, pageNumber)
    lastEraserPos = { x: pos.x, y: pos.y }

    if (eraserMode.value === 'box' && eraserSnapshot && eraserStartPos) {
      // 框选模式：绘制虚线选择框
      const ctx = drawingContexts.get(pageNumber)
      if (!ctx) return

      ctx.putImageData(eraserSnapshot, 0, 0)

      const sp = normalizedToPixel(eraserStartPos.x, eraserStartPos.y, pageNumber)
      const ep = normalizedToPixel(pos.x, pos.y, pageNumber)
      const x = Math.min(sp.x, ep.x)
      const y = Math.min(sp.y, ep.y)
      const w = Math.abs(ep.x - sp.x)
      const h = Math.abs(ep.y - sp.y)

      ctx.save()
      ctx.strokeStyle = '#2196f3'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.strokeRect(x, y, w, h)
      ctx.restore()
    } else if (eraserMode.value === 'slide') {
      // 滑动模式：移动经过的笔迹立即擦除
      tryEraseAt(pos.x, pos.y, pageNumber)
    }
  }

  const onEraserPointerUp = (pageNumber: number) => {
    if (!isErasing || !eraserStartPos) {
      isErasing = false
      return
    }
    isErasing = false

    const dx = Math.abs(lastEraserPos.x - eraserStartPos.x)
    const dy = Math.abs(lastEraserPos.y - eraserStartPos.y)

    if (eraserMode.value === 'box' && (dx > 0.03 || dy > 0.03)) {
      // 框选模式：查找矩形内的笔迹并删除
      const minX = Math.min(eraserStartPos.x, lastEraserPos.x)
      const maxX = Math.max(eraserStartPos.x, lastEraserPos.x)
      const minY = Math.min(eraserStartPos.y, lastEraserPos.y)
      const maxY = Math.max(eraserStartPos.y, lastEraserPos.y)

      // 恢复画布（去掉选择框）
      if (eraserSnapshot) {
        const ctx = drawingContexts.get(pageNumber)
        if (ctx) ctx.putImageData(eraserSnapshot, 0, 0)
      }

      const toRemove = annotations.value.filter(a =>
        a.pageNumber === pageNumber && isAnnotationInRect(a, minX, maxX, minY, maxY)
      )
      if (toRemove.length > 0) {
        pushUndoState()
        toRemove.forEach(a => {
          const idx = annotations.value.indexOf(a)
          if (idx !== -1) annotations.value.splice(idx, 1)
          if (onRemoveAnnotation) onRemoveAnnotation(a)
        })
        reRenderPageDrawings(pageNumber)
      }
    } else if (eraserMode.value === 'slide') {
      // 滑动模式：什么都不做（已在 down 中处理）
    }

    eraserStartPos = null
    eraserSnapshot = null
  }

  const tryEraseAt = (nx: number, ny: number, pageNumber: number) => {
    const hit = findAnnotationAtPoint(nx, ny, pageNumber)
    if (hit) {
      pushUndoState()
      const idx = annotations.value.indexOf(hit)
      if (idx !== -1) {
        annotations.value.splice(idx, 1)
        reRenderPageDrawings(pageNumber)
        if (onRemoveAnnotation) onRemoveAnnotation(hit)
      }
    }
  }

  const isAnnotationInRect = (ann: Annotation, minX: number, maxX: number, minY: number, maxY: number): boolean => {
    if (ann.type === 'pen' || ann.type === 'highlighter') {
      const strokes = (ann.data as PenAnnotationData).strokes
      return strokes.some(s => s.points.some(p =>
        p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY
      ))
    }
    if (['rectangle', 'ellipse', 'arrow', 'line', 'triangle', 'polygon'].includes(ann.type)) {
      const shape = (ann.data as ShapeAnnotationData).shape
      const sMinX = Math.min(shape.startX, shape.endX)
      const sMaxX = Math.max(shape.startX, shape.endX)
      const sMinY = Math.min(shape.startY, shape.endY)
      const sMaxY = Math.max(shape.startY, shape.endY)
      return !(sMaxX < minX || sMinX > maxX || sMaxY < minY || sMinY > maxY)
    }
    return false
  }

  // ─── 碰撞检测 ────────────────────────────────────────────

  const findAnnotationAtPoint = (nx: number, ny: number, pageNumber: number): Annotation | null => {
    const HIT_MARGIN = 0.01
    const pageAnnotations = annotations.value.filter((a) => a.pageNumber === pageNumber)

    for (const ann of pageAnnotations) {
      if (isPointInAnnotation(nx, ny, ann, HIT_MARGIN)) {
        return ann
      }
    }
    return null
  }

  const isPointInAnnotation = (
    nx: number,
    ny: number,
    ann: Annotation,
    margin: number
  ): boolean => {
    switch (ann.type) {
      case 'highlight':
      case 'underline':
      case 'squiggly':
        return false
      case 'highlighter':
      case 'pen': {
        const strokes = (ann.data as PenAnnotationData).strokes
        return strokes.some((s) =>
          s.points.some((p) => Math.abs(p.x - nx) < margin && Math.abs(p.y - ny) < margin)
        )
      }
      case 'rectangle':
      case 'ellipse':
      case 'arrow':
      case 'line':
      case 'triangle':
      case 'polygon': {
        const shape = (ann.data as ShapeAnnotationData).shape
        const minX = Math.min(shape.startX, shape.endX)
        const maxX = Math.max(shape.startX, shape.endX)
        const minY = Math.min(shape.startY, shape.endY)
        const maxY = Math.max(shape.startY, shape.endY)
        return (
          nx >= minX - margin && nx <= maxX + margin && ny >= minY - margin && ny <= maxY + margin
        )
      }
      default:
        return false
    }
  }

  // ─── 形状绘制 ─────────────────────────────────────────────

  const drawShapePreview = (
    ctx: CanvasRenderingContext2D,
    type: AnnotationType,
    start: { x: number; y: number },
    end: { x: number; y: number },
    color: string,
    lineWidth: number = 2
  ) => {
    ctx.strokeStyle = color
    ctx.lineWidth = lineWidth

    if (type === 'rectangle') {
      ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y)
    } else if (type === 'ellipse') {
      const cx = (start.x + end.x) / 2
      const cy = (start.y + end.y) / 2
      const rx = Math.abs(end.x - start.x) / 2
      const ry = Math.abs(end.y - start.y) / 2
      ctx.beginPath()
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
      ctx.stroke()
    } else if (type === 'arrow') {
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(end.x, end.y)
      ctx.stroke()
      drawArrowHead(ctx, start, end)
    } else if (type === 'line') {
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(end.x, end.y)
      ctx.stroke()
    } else if (type === 'triangle') {
      ctx.beginPath()
      const midX = (start.x + end.x) / 2
      ctx.moveTo(midX, start.y)
      ctx.lineTo(end.x, end.y)
      ctx.lineTo(start.x, end.y)
      ctx.closePath()
      ctx.stroke()
    } else if (type === 'polygon') {
      const cx = (start.x + end.x) / 2
      const cy = (start.y + end.y) / 2
      const rx = Math.abs(end.x - start.x) / 2
      const ry = Math.abs(end.y - start.y) / 2
      const sides = 5
      ctx.beginPath()
      for (let i = 0; i <= sides; i++) {
        const angle = (i * 2 * Math.PI) / sides - Math.PI / 2
        const px = cx + rx * Math.cos(angle)
        const py = cy + ry * Math.sin(angle)
        if (i === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.closePath()
      ctx.stroke()
    }
  }

  const drawArrowHead = (
    ctx: CanvasRenderingContext2D,
    from: { x: number; y: number },
    to: { x: number; y: number }
  ) => {
    const headLen = 12
    const angle = Math.atan2(to.y - from.y, to.x - from.x)
    ctx.beginPath()
    ctx.moveTo(to.x, to.y)
    ctx.lineTo(
      to.x - headLen * Math.cos(angle - Math.PI / 6),
      to.y - headLen * Math.sin(angle - Math.PI / 6)
    )
    ctx.moveTo(to.x, to.y)
    ctx.lineTo(
      to.x - headLen * Math.cos(angle + Math.PI / 6),
      to.y - headLen * Math.sin(angle + Math.PI / 6)
    )
    ctx.stroke()
  }

  // ─── 渲染 ─────────────────────────────────────────────────

  const renderAnnotation = (ann: Annotation) => {
    let ctx = drawingContexts.get(ann.pageNumber)
    if (!ctx) {
      ensureCanvas(ann.pageNumber)
      ctx = drawingContexts.get(ann.pageNumber)
      if (!ctx) return
    }

    switch (ann.type) {
      case 'pen':
        renderPenStroke(ctx, ann)
        break
      case 'highlighter':
        renderPenStroke(ctx, ann)
        break
      case 'rectangle':
      case 'ellipse':
      case 'arrow':
      case 'line':
      case 'triangle':
      case 'polygon':
        renderShape(ctx, ann)
        break
      default:
        break
    }
  }

  const renderPenStroke = (ctx: CanvasRenderingContext2D, ann: Annotation) => {
    const penData = ann.data as PenAnnotationData
    ctx.strokeStyle = ann.color
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    penData.strokes.forEach((stroke) => {
      if (stroke.points.length < 2) return

      ctx.beginPath()
      const first = normalizedToPixel(stroke.points[0].x, stroke.points[0].y, ann.pageNumber)
      ctx.moveTo(first.x, first.y)
      ctx.lineWidth = stroke.width * stroke.points[0].pressure

      for (let i = 1; i < stroke.points.length; i++) {
        const p = normalizedToPixel(stroke.points[i].x, stroke.points[i].y, ann.pageNumber)
        const prev = normalizedToPixel(
          stroke.points[i - 1].x,
          stroke.points[i - 1].y,
          ann.pageNumber
        )
        const midX = (prev.x + p.x) / 2
        const midY = (prev.y + p.y) / 2

        ctx.lineWidth = stroke.width * stroke.points[i].pressure
        ctx.quadraticCurveTo(prev.x, prev.y, midX, midY)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(midX, midY)
      }
    })
  }

  const renderShape = (ctx: CanvasRenderingContext2D, ann: Annotation) => {
    const shapeData = (ann.data as ShapeAnnotationData).shape
    const start = normalizedToPixel(shapeData.startX, shapeData.startY, ann.pageNumber)
    const end = normalizedToPixel(shapeData.endX, shapeData.endY, ann.pageNumber)
    ctx.strokeStyle = ann.color
    ctx.lineWidth = shapeData.lineWidth || 2
    drawShapePreview(ctx, ann.type, start, end, ann.color)
  }

  // ─── CRUD ─────────────────────────────────────────────────

  const removeAnnotation = (ann: Annotation) => {
    pushUndoState()
    const idx = annotations.value.findIndex((a) => a.id === ann.id)
    if (idx === -1) return

    annotations.value.splice(idx, 1)
    reRenderPageDrawings(ann.pageNumber)
    if (onRemoveAnnotation) onRemoveAnnotation(ann)
  }

  const clearAllAnnotations = () => {
    pushUndoState()
    annotations.value = []
    drawingCanvases.forEach((canvas, pageNumber) => {
      const ctx = drawingContexts.get(pageNumber)
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height)
    })
  }

  const reRenderAllDrawings = () => {
    drawingCanvases.forEach((canvas, pageNumber) => {
      updateCanvasSize(canvas, pageNumber)
      const ctx = drawingContexts.get(pageNumber)
      if (!ctx) return
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      annotations.value
        .filter((a) => a.pageNumber === pageNumber)
        .forEach((ann) => renderAnnotation(ann))
    })
  }

  const reRenderPageDrawings = (pageNumber: number) => {
    const ctx = drawingContexts.get(pageNumber)
    const canvas = drawingCanvases.get(pageNumber)
    if (!ctx || !canvas) return

    ctx.clearRect(0, 0, canvas.width, canvas.height)

    annotations.value
      .filter((a) => a.pageNumber === pageNumber)
      .forEach((ann) => renderAnnotation(ann))
  }

  const loadAnnotations = (data: Annotation[]) => {
    annotations.value = data
    data
      .filter(
        (a) =>
          a.type === 'pen' || a.type === 'highlighter' || a.type === 'rectangle' || a.type === 'ellipse' || a.type === 'arrow' || a.type === 'line' || a.type === 'triangle' || a.type === 'polygon'
      )
      .forEach((ann) => renderAnnotation(ann))
  }

  const setColor = (color: string) => {
    currentColor.value = color
  }

  const setPenWidth = (width: number) => {
    currentPenWidth.value = width
  }

  const setEraserMode = (mode: 'slide' | 'box') => {
    eraserMode.value = mode
  }

  return {
    annotations,
    currentColor,
    currentPenWidth,
    canUndo,
    canRedo,
    undo,
    redo,
    createDrawingCanvas,
    updateCanvasSize,
    ensureCanvas,
    setPointerEvents,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    renderAnnotation,
    removeAnnotation,
    clearAllAnnotations,
    reRenderAllDrawings,
    reRenderPageDrawings,
    loadAnnotations,
    setColor,
    setPenWidth,
    setEraserMode
  }
}
