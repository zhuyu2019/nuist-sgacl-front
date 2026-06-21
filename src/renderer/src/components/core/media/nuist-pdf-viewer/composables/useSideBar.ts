import { ElMessage } from 'element-plus'
import { usePdfViewer } from './usePdfViewer'

export function useSideBar() {
  const {
    pdfDocument,
    totalPages,
    thumbnails,
    tableOfContents,
    clearThumbnails,
    clearTableOfContents,
    addThumbnail,
    addTableOfContents
  } = usePdfViewer()

  const showTableOfContents = ref(false)
  const showThumbnails = ref(false)

  const THUMBNAIL_SCALE = 0.4

  const renderThumbnails = async () => {
    if (!pdfDocument.value) return

    clearThumbnails()

    try {
      for (let pageNumber = 1; pageNumber <= totalPages.value; pageNumber++) {
        const page = await pdfDocument.value.getPage(pageNumber)
        const viewport = page.getViewport({ scale: THUMBNAIL_SCALE })

        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        if (!context) continue

        canvas.width = viewport.width
        canvas.height = viewport.height

        await page.render({
          canvas,
          canvasContext: context,
          viewport
        }).promise

        const dataUrl = canvas.toDataURL()
        addThumbnail(pageNumber, dataUrl)
      }
    } catch (error) {
      ElMessage.error('渲染缩略图失败')
    }
  }

  const renderTableOfContents = async () => {
    if (!pdfDocument.value) return

    try {
      const outline = await pdfDocument.value.getOutline()
      clearTableOfContents()

      if (!outline || outline.length === 0) {
        return
      }

      await processOutlineItems(outline)
    } catch (error) {
      ElMessage.error('提取目录失败')
    }
  }

  const processOutlineItems = async (items: any[], level: number = 1) => {
    for (const item of items) {
      let pageNumber: number | null = null
      let targetDest: any[] | null = null

      if (item.dest) {
        if (Array.isArray(item.dest)) {
          targetDest = item.dest
        } else if (typeof item.dest === 'string') {
          targetDest = await pdfDocument.value!.getDestination(item.dest)
        }
      } else if (item.action?.S === 'GoTo' && item.action?.D) {
        const actionDest = item.action.D
        if (Array.isArray(actionDest)) {
          targetDest = actionDest
        } else if (typeof actionDest === 'string') {
          targetDest = await pdfDocument.value!.getDestination(actionDest)
        }
      }

      if (targetDest && targetDest.length > 0) {
        try {
          const pageRef = targetDest[0]
          const pageIndex =
            typeof pageRef === 'number' ? pageRef : await pdfDocument.value!.getPageIndex(pageRef)

          const calculatedPage = pageIndex + 1

          if (calculatedPage >= 1 && calculatedPage <= totalPages.value) {
            pageNumber = calculatedPage
          }
        } catch (e) {}
      }

      addTableOfContents(pageNumber ?? 0, item.title || 'Untitled', level)

      if (item.items?.length > 0) {
        await processOutlineItems(item.items, level + 1)
      }
    }
  }

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type
  const toggleThumbnails = async () => {
    showThumbnails.value = !showThumbnails.value

    if (showThumbnails.value && thumbnails.value.length === 0 && pdfDocument.value) {
      await renderThumbnails()
    }
  }

  const toggleTableOfContents = async () => {
    showTableOfContents.value = !showTableOfContents.value

    if (showTableOfContents.value && tableOfContents.value.length === 0 && pdfDocument.value) {
      await renderTableOfContents()
    }
  }

  return {
    toggleThumbnails,
    toggleTableOfContents,
    showTableOfContents,
    showThumbnails
  }
}
