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

    return {
      pdfReaderMaxInstances,
      noteEditorMaxInstances,
      pdfDefaultCursorMode,
      pdfDefaultScale,
      setPdfReaderMaxInstances,
      setNoteEditorMaxInstances,
      setPdfDefaultCursorMode,
      setPdfDefaultScale
    }
  },
  {
    persist: {
      key: 'windowSettings',
      storage: localStorage
    }
  }
)
