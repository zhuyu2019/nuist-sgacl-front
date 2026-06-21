import { defineStore } from 'pinia'
import { ref } from 'vue'

export type PdfCursorMode = 'select' | 'pan'

export const useWindowSettingsStore = defineStore(
  'windowSettings',
  () => {
    const pdfReaderMaxInstances = ref(0)
    const noteEditorMaxInstances = ref(0)
    const pdfDefaultCursorMode = ref<PdfCursorMode>('select')
    const pdfDefaultScale = ref(1)
    const pdfEyeCareMode = ref(false)
    const editorSyncScroll = ref(true)
    const noteSidebarCollapseAlwaysVisible = ref(false)

    function setPdfReaderMaxInstances(val: number) {
      pdfReaderMaxInstances.value = val
    }

    function setNoteEditorMaxInstances(val: number) {
      noteEditorMaxInstances.value = val
    }

    function setPdfDefaultCursorMode(val: PdfCursorMode) {
      pdfDefaultCursorMode.value = val
    }

    function setPdfDefaultScale(val: number) {
      pdfDefaultScale.value = val
    }

    function setPdfEyeCareMode(val: boolean) {
      pdfEyeCareMode.value = val
    }

    function setEditorSyncScroll(val: boolean) {
      editorSyncScroll.value = val
    }

    function setNoteSidebarCollapseAlwaysVisible(val: boolean) {
      noteSidebarCollapseAlwaysVisible.value = val
    }

    return {
      pdfReaderMaxInstances,
      noteEditorMaxInstances,
      pdfDefaultCursorMode,
      pdfDefaultScale,
      pdfEyeCareMode,
      editorSyncScroll,
      noteSidebarCollapseAlwaysVisible,
      setPdfReaderMaxInstances,
      setNoteEditorMaxInstances,
      setPdfDefaultCursorMode,
      setPdfDefaultScale,
      setPdfEyeCareMode,
      setEditorSyncScroll,
      setNoteSidebarCollapseAlwaysVisible
    }
  },
  {
    persist: {
      key: 'windowSettings',
      storage: localStorage
    }
  }
)
