import { ref } from 'vue'
import request from '@/utils/http'
import type { Annotation } from '../../types'

export function usePdfAnnotationApi() {
  const annotations = ref<Annotation[]>([])
  const isLoading = ref(false)
  const isDirty = ref(false)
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
      isDirty.value = false
    }
  }

  const saveAll = async (sourceAnnotations?: Annotation[]) => {
    const toSave = sourceAnnotations ?? annotations.value
    if (!paperId || toSave.length === 0) return
    try {
      await request.put({
        url: `/api/paper/${paperId}/annotations/batch`,
        params: { annotations: toSave.map(toBatchFormat) }
      })
      isDirty.value = false
      // 同步回本地缓存（下次增量保存用）
      if (sourceAnnotations) {
        annotations.value = [...sourceAnnotations]
      }
    } catch {
      // 保存失败由全局 HTTP 错误处理提示
    }
  }

  const addAnnotation = (ann: Annotation) => {
    annotations.value.push(ann)
    isDirty.value = true
  }

  const removeAnnotation = (id: string) => {
    const idx = annotations.value.findIndex((a) => a.id === id)
    if (idx === -1) return
    annotations.value.splice(idx, 1)
    isDirty.value = true
  }

  const updateAnnotation = (id: string, data: Partial<Annotation>) => {
    const idx = annotations.value.findIndex((a) => a.id === id)
    if (idx === -1) return
    Object.assign(annotations.value[idx], data)
    isDirty.value = true
  }

  const clearAnnotations = () => {
    annotations.value = []
    paperId = ''
    isDirty.value = false
  }

  return {
    annotations,
    isLoading,
    isDirty,
    loadAnnotations,
    saveAll,
    addAnnotation,
    removeAnnotation,
    updateAnnotation,
    clearAnnotations
  }
}

function toBatchFormat(ann: Annotation) {
  return {
    pageNumber: ann.pageNumber,
    type: ann.type,
    color: ann.color,
    opacity: ann.opacity,
    data: ann.data,
    text: ann.text,
    note: ann.noteContent
  }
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
    type: 'highlight' as const,
    color: h.color,
    opacity: 0.4,
    data: { rects: h.rects },
    text: h.text,
    createdAt: h.createdAt
  }))
}
