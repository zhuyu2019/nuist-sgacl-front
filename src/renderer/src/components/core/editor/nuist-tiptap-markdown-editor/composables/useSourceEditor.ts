import { ref, type Ref } from 'vue'
import type * as monaco from 'monaco-editor'

type MonacoModule = typeof import('monaco-editor')

let monacoInstance: MonacoModule | null = null
let monacoLoader: Promise<MonacoModule> | null = null

const loadMonaco = async (): Promise<MonacoModule> => {
  if (monacoInstance) return monacoInstance

  monacoLoader ??= (async () => {
    const workerModule = await import('monaco-editor/esm/vs/editor/editor.worker?worker')
    const EditorWorker = workerModule.default

    ;(self as typeof self & { MonacoEnvironment?: unknown }).MonacoEnvironment = {
      getWorker() {
        return new EditorWorker()
      }
    }

    const module = await import('monaco-editor')
    monacoInstance = module
    return module
  })()

  return monacoLoader
}

interface UseSourceEditorOptions {
  sourceDraft: Ref<string>
  editable: () => boolean
  sourceVisible: () => boolean
  onContentChange: () => void
  onFocus: () => void
  onBlur: () => void
  onScroll: (scrollTop: number) => void
  onSave: () => void
  onEditorChange?: (editor: monaco.editor.IStandaloneCodeEditor | null) => void
}

export function useSourceEditor(options: UseSourceEditorOptions) {
  const sourceEditorRef = ref<HTMLElement>()
  let sourceEditor: monaco.editor.IStandaloneCodeEditor | null = null
  let sourceModel: monaco.editor.ITextModel | null = null
  let suppressSourceChange = false
  let createRequestId = 0

  const syncEditorChange = (): void => {
    options.onEditorChange?.(sourceEditor)
  }

  const getSourceEditor = (): monaco.editor.IStandaloneCodeEditor | null => sourceEditor

  const setSourceEditorValue = (value: string): void => {
    if (!sourceEditor || sourceEditor.getValue() === value) return
    suppressSourceChange = true
    sourceEditor.setValue(value)
    suppressSourceChange = false
  }

  const createSourceEditor = async (): Promise<void> => {
    if (!sourceEditorRef.value || sourceEditor) return

    const requestId = ++createRequestId
    const targetEl = sourceEditorRef.value
    const monacoApi = await loadMonaco()

    if (!sourceEditorRef.value || sourceEditor || sourceEditorRef.value !== targetEl) return
    if (requestId !== createRequestId) return

    sourceModel = monacoApi.editor.createModel(options.sourceDraft.value, 'markdown')
    sourceEditor = monacoApi.editor.create(sourceEditorRef.value, {
      model: sourceModel,
      theme: document.documentElement.classList.contains('dark') ? 'vs-dark' : 'vs',
      readOnly: !options.editable(),
      minimap: { enabled: false },
      overviewRulerLanes: 0,
      overviewRulerBorder: false,
      hideCursorInOverviewRuler: true,
      wordWrap: 'on',
      wrappingIndent: 'same',
      lineNumbers: 'on',
      automaticLayout: false,
      tabSize: 2,
      insertSpaces: true,
      fontSize: 13,
      fontFamily: "'Cascadia Code', 'JetBrains Mono', Consolas, monospace",
      lineHeight: 22,
      scrollBeyondLastLine: false,
      renderLineHighlight: 'all',
      cursorBlinking: 'smooth',
      smoothScrolling: true,
      padding: { top: 16, bottom: 20 },
      folding: true,
      showFoldingControls: 'mouseover',
      bracketPairColorization: { enabled: true },
      guides: {
        indentation: true,
        bracketPairs: true
      },
      quickSuggestions: false,
      suggestOnTriggerCharacters: false,
      acceptSuggestionOnEnter: 'off',
      wordBasedSuggestions: 'off',
      contextmenu: true
    })
    syncEditorChange()

    sourceEditor.onDidChangeModelContent(() => {
      if (suppressSourceChange) return
      options.sourceDraft.value = sourceEditor?.getValue() ?? ''
      options.onContentChange()
    })

    sourceEditor.onDidFocusEditorText(options.onFocus)
    sourceEditor.onDidBlurEditorText(options.onBlur)
    sourceEditor.onDidScrollChange((event) => {
      options.onScroll(event.scrollTop)
    })

    sourceEditor.addCommand(monacoApi.KeyMod.CtrlCmd | monacoApi.KeyCode.KeyS, options.onSave)
  }

  const disposeSourceEditor = (): void => {
    createRequestId += 1
    sourceEditor?.dispose()
    sourceModel?.dispose()
    sourceEditor = null
    sourceModel = null
    syncEditorChange()
  }

  const handleSourcePanelReady = (el: HTMLElement | undefined): void => {
    if (!el) {
      disposeSourceEditor()
    }
    sourceEditorRef.value = el
    if (el && options.sourceVisible()) {
      void createSourceEditor()
    }
  }

  const updateSourceEditorReadonly = (editable: boolean): void => {
    sourceEditor?.updateOptions({ readOnly: !editable })
  }

  return {
    getSourceEditor,
    setSourceEditorValue,
    createSourceEditor,
    disposeSourceEditor,
    handleSourcePanelReady,
    updateSourceEditorReadonly
  }
}
