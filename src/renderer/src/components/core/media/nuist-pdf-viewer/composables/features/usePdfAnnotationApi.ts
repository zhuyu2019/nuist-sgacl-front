import { ref } from 'vue'
import request from '@/utils/http'
import type { Annotation, AnnotationType, AnnotationData } from '../../types'

export function usePdfAnnotationApi() {
  const annotations = ref<Annotation[]>([])
  const isLoading = ref(false)
  let paperId = ''

  const loadAnnotations = async (pId: string) => {
    paperId = pId
    isLoading.value = true
    try {
      const res = await request.get({
        url: `/api/paper/${pId}/annotations/list`
      })
      const list = (res as any)?.data ?? res
      if (Array.isArray(list)) {
        annotations.value = list.map(fromApiFormat)
      }
    } catch {
      const local = localStorage.getItem(`pdf-highlights-${pId}`)
      if (local) {
        try {
          annotations.value = migrateLocalStorageFormat(JSON.parse(local))
        } catch {
          // ignore
        }
      }
    } finally {
      isLoading.value = false
    }
  }

  const createAnnotation = async (data: {
    pageNumber: number
    type: AnnotationType
    color: string
    opacity: number
    data: AnnotationData
    text?: string
    noteContent?: string
  }) => {
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const annotation: Annotation = {
      ...data,
      id: tempId,
      createdAt: new Date().toISOString()
    }

    annotations.value.push(annotation)

    try {
      const res = await request.post({
        url: `/api/paper/${paperId}/annotations`,
        params: toApiFormat(annotation)
      })
      const created = fromApiFormat((res as any)?.data ?? res)
      const idx = annotations.value.findIndex((a) => a.id === tempId)
      if (idx !== -1) {
        annotations.value[idx] = created
      }
      return created
    } catch {
      return annotation
    }
  }

  const updateAnnotation = async (id: string, data: Partial<Annotation>) => {
    const idx = annotations.value.findIndex((a) => a.id === id)
    if (idx === -1) return

    const original = { ...annotations.value[idx] }
    Object.assign(annotations.value[idx], data)

    try {
      await request.put({
        url: `/api/paper/${paperId}/annotations/${id}`,
        params: toApiFormat(data)
      })
    } catch {
      annotations.value[idx] = original
    }
  }

  const removeAnnotation = async (id: string) => {
    const idx = annotations.value.findIndex((a) => a.id === id)
    if (idx === -1) return

    const removed = annotations.value.splice(idx, 1)[0]

    try {
      await request.del({
        url: `/api/paper/${paperId}/annotations/${id}`
      })
    } catch {
      annotations.value.splice(idx, 0, removed)
    }
  }

  let saveTimer: ReturnType<typeof setTimeout> | null = null
  const debouncedSave = (data: Parameters<typeof createAnnotation>[0], delay = 500) => {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      createAnnotation(data)
    }, delay)
  }

  const clearAnnotations = () => {
    annotations.value = []
    paperId = ''
  }

  return {
    annotations,
    isLoading,
    loadAnnotations,
    createAnnotation,
    updateAnnotation,
    removeAnnotation,
    debouncedSave,
    clearAnnotations
  }
}

function toApiFormat(annotation: Partial<Annotation>) {
  const params: Record<string, any> = {}
  if (annotation.pageNumber !== undefined) params.pageNumber = annotation.pageNumber
  if (annotation.type !== undefined) params.type = annotation.type
  if (annotation.color !== undefined) params.color = annotation.color
  if (annotation.opacity !== undefined) params.opacity = annotation.opacity
  if (annotation.data !== undefined) params.data = annotation.data
  if (annotation.text !== undefined) params.text = annotation.text
  if (annotation.noteContent !== undefined) params.noteContent = annotation.noteContent
  return params
}

function fromApiFormat(item: any): Annotation {
  return {
    id: String(item.id),
    pageNumber: item.pageNumber,
    type: item.type,
    color: item.color,
    opacity: item.opacity,
    data: item.data,
    text: item.text,
    noteContent: item.noteContent,
    createdAt: item.createTime || ''
  }
}

function migrateLocalStorageFormat(
  highlights: Array<{
    id: string
    pageNumber: number
    text: string
    color: string
    rects: Array<{ x: number; y: number; width: number; height: number }>
    createdAt: string
  }>
): Annotation[] {
  return highlights.map((h) => ({
    id: h.id,
    pageNumber: h.pageNumber,
    type: 'highlight' as AnnotationType,
    color: h.color,
    opacity: 0.4,
    data: { rects: h.rects },
    text: h.text,
    createdAt: h.createdAt
  }))
}
