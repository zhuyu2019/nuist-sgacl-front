import * as monaco from 'monaco-editor'
import editorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'

self.MonacoEnvironment = {
  getWorker() {
    return new editorWorker()
  }
}

export function useMonacoEditor(
  editorRef: { value: monaco.editor.IStandaloneCodeEditor | null },
  editorContainer: import('vue').Ref<HTMLElement | undefined>,
  content: string,
  emit: (event: string, ...args: any[]) => void
) {
  let pasteHandler: ((e: ClipboardEvent) => Promise<void>) | null = null
  let insertTextFn: ((text: string) => void) | null = null
  let insertImageFn: ((url: string, alt?: string) => void) | null = null
  let wrapTextFn: ((before: string, after: string) => void) | null = null
  let insertLinePrefixFn: ((prefix: string) => void) | null = null

  const createEditor = (
    theme: string,
    operations: {
      handlePaste?: (e: ClipboardEvent) => Promise<void>
      insertText?: (text: string) => void
      insertImage?: (url: string, alt?: string) => void
      wrapText?: (before: string, after: string) => void
      insertLinePrefix?: (prefix: string) => void
    } = {}
  ) => {
    if (!editorContainer.value || editorRef.value) return

    if (operations.handlePaste) pasteHandler = operations.handlePaste
    if (operations.insertText) insertTextFn = operations.insertText
    if (operations.insertImage) insertImageFn = operations.insertImage
    if (operations.wrapText) wrapTextFn = operations.wrapText
    if (operations.insertLinePrefix) insertLinePrefixFn = operations.insertLinePrefix

    editorRef.value = monaco.editor.create(editorContainer.value, {
      value: content,
      language: 'markdown',
      theme,
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Consolas', monospace",
      lineNumbers: 'on',
      minimap: { enabled: false },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      overviewRulerBorder: false,
      wordWrap: 'on',
      scrollBeyondLastLine: false,
      automaticLayout: true,
      tabSize: 4,
      insertSpaces: true,
      renderLineHighlight: 'all',
      cursorBlinking: 'smooth',
      smoothScrolling: true,
      padding: { top: 16, bottom: 16 },
      lineHeight: 24,
      folding: true,
      foldingHighlight: true,
      showFoldingControls: 'mouseover',
      matchBrackets: 'always',
      bracketPairColorization: { enabled: true },
      guides: {
        indentation: true,
        bracketPairs: true
      },
      quickSuggestions: false,
      suggestOnTriggerCharacters: false,
      acceptSuggestionOnEnter: 'off',
      wordBasedSuggestions: 'off'
    })

    editorRef.value.onDidChangeModelContent(() => {
      const value = editorRef.value?.getValue() || ''
      emit('update:content', value)
    })

    editorRef.value.onDidScrollChange(() => {
      if (!editorRef.value) return
      const scrollTop = editorRef.value.getScrollTop()
      const scrollHeight =
        editorRef.value.getScrollHeight() - editorRef.value.getLayoutInfo().height
      const visibleRanges = editorRef.value.getVisibleRanges()
      const firstVisibleLine =
        visibleRanges.length > 0 ? visibleRanges[0].startLineNumber - 1 : undefined
      emit('scroll', scrollTop, scrollHeight, firstVisibleLine)
    })

    editorRef.value.onKeyDown((e) => {
      if (!editorRef.value) return

      const isMod = e.ctrlKey || e.metaKey

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.KeyB) {
        e.preventDefault()
        e.stopPropagation()
        wrapTextFn?.('**', '**')
        return
      }

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.KeyI) {
        e.preventDefault()
        e.stopPropagation()
        wrapTextFn?.('*', '*')
        return
      }

      if (isMod && e.keyCode === monaco.KeyCode.KeyK) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('[](url)')
        return
      }

      if (isMod && e.shiftKey && e.keyCode === monaco.KeyCode.KeyI) {
        e.preventDefault()
        e.stopPropagation()
        emit('shortcut', 'image')
        return
      }

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.Digit1) {
        e.preventDefault()
        e.stopPropagation()
        insertLinePrefixFn?.('# ')
        return
      }

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.Digit2) {
        e.preventDefault()
        e.stopPropagation()
        insertLinePrefixFn?.('## ')
        return
      }

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.Digit3) {
        e.preventDefault()
        e.stopPropagation()
        insertLinePrefixFn?.('### ')
        return
      }

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.KeyQ) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('> ')
        return
      }

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.KeyU) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('- ')
        return
      }

      if (isMod && e.shiftKey && e.keyCode === monaco.KeyCode.KeyU) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('1. ')
        return
      }

      if (isMod && !e.shiftKey && e.keyCode === monaco.KeyCode.Backquote) {
        e.preventDefault()
        e.stopPropagation()
        wrapTextFn?.('`', '`')
        return
      }

      if (isMod && e.shiftKey && e.keyCode === monaco.KeyCode.Backquote) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('```\n\n```')
        return
      }

      if (isMod && e.shiftKey && e.keyCode === monaco.KeyCode.KeyT) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('| 列1 | 列2 | 列3 |\n| --- | --- | --- |\n| 内容 | 内容 | 内容 |')
        return
      }

      if (isMod && e.altKey && e.keyCode === monaco.KeyCode.KeyU) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('- [ ] ')
        return
      }

      if (isMod && e.shiftKey && e.keyCode === monaco.KeyCode.Minus) {
        e.preventDefault()
        e.stopPropagation()
        insertTextFn?.('---\n')
        return
      }

      if (e.keyCode === monaco.KeyCode.Tab) {
        const selection = editorRef.value.getSelection()
        if (!selection) return

        const model = editorRef.value.getModel()
        if (!model) return

        const lineNumber = selection.startLineNumber
        const lineContent = model.getLineContent(lineNumber)
        const listMatch = lineContent.match(/^(\s*)([-*+]|\d+\.)\s/)

        if (listMatch) {
          e.preventDefault()
          e.stopPropagation()

          const indent = listMatch[1]
          const marker = listMatch[2]
          const isOrdered = /^\d+\.$/.test(marker)

          editorRef.value.executeEdits('tab-indent', [
            {
              range: new monaco.Range(lineNumber, 1, lineNumber, listMatch[0].length),
              text: indent + '    ' + (isOrdered ? '1.' : marker) + ' '
            }
          ])
        }
      }

      if (e.keyCode === monaco.KeyCode.Tab && e.shiftKey) {
        const selection = editorRef.value.getSelection()
        if (!selection) return

        const model = editorRef.value.getModel()
        if (!model) return

        const lineNumber = selection.startLineNumber
        const lineContent = model.getLineContent(lineNumber)
        const listMatch = lineContent.match(/^(\s+)([-*+]|\d+\.)\s/)

        if (listMatch) {
          e.preventDefault()
          e.stopPropagation()

          const indent = listMatch[1]
          const marker = listMatch[2]
          const newIndent = indent.length >= 4 ? indent.slice(4) : ''

          editorRef.value.executeEdits('shift-tab-outdent', [
            {
              range: new monaco.Range(lineNumber, 1, lineNumber, listMatch[0].length),
              text: newIndent + marker + ' '
            }
          ])
        }
      }

      if (e.keyCode === monaco.KeyCode.Enter) {
        const selection = editorRef.value.getSelection()
        if (!selection) return

        const model = editorRef.value.getModel()
        if (!model) return

        const lineNumber = selection.startLineNumber
        const lineContent = model.getLineContent(lineNumber)
        const listMatch = lineContent.match(/^(\s*)([-*+]|\d+\.)\s(.*)$/)

        if (listMatch) {
          e.preventDefault()
          e.stopPropagation()

          const indent = listMatch[1]
          const marker = listMatch[2]
          const content = listMatch[3].trim()

          if (content === '') {
            const newIndent = indent.length >= 4 ? indent.slice(4) : ''
            editorRef.value.executeEdits('enter-exit-list', [
              {
                range: new monaco.Range(lineNumber, 1, lineNumber, lineContent.length + 1),
                text: newIndent
              }
            ])
            return
          }

          let newMarker = marker
          const isOrdered = /^\d+\.$/.test(marker)
          if (isOrdered) {
            const num = parseInt(marker, 10)
            newMarker = String(num + 1) + '.'
          }

          const position = selection.getStartPosition()
          editorRef.value.executeEdits('enter-new-list-item', [
            {
              range: new monaco.Range(
                position.lineNumber,
                position.column,
                position.lineNumber,
                position.column
              ),
              text: '\n' + indent + newMarker + ' '
            }
          ])
        }
      }
    })

    if (pasteHandler) {
      editorContainer.value.addEventListener('paste', pasteHandler)
    }
  }

  const destroyEditor = () => {
    if (editorContainer.value && pasteHandler) {
      editorContainer.value.removeEventListener('paste', pasteHandler)
    }
    if (editorRef.value) {
      editorRef.value.dispose()
      editorRef.value = null
    }
  }

  const setContent = (newContent: string) => {
    if (!editorRef.value) return
    const currentValue = editorRef.value.getValue()
    if (currentValue !== newContent) {
      editorRef.value.setValue(newContent)
    }
  }

  const setScrollRatio = (ratio: number) => {
    if (!editorRef.value) return
    const scrollHeight = editorRef.value.getScrollHeight() - editorRef.value.getLayoutInfo().height
    editorRef.value.setScrollTop(ratio * scrollHeight)
  }

  const scrollToLine = (lineNumber: number) => {
    if (!editorRef.value) return
    editorRef.value.revealLineNearTop(lineNumber + 1)
    editorRef.value.setPosition({ lineNumber: lineNumber + 1, column: 1 })
    editorRef.value.focus()
  }

  const focus = () => {
    editorRef.value?.focus()
  }

  const undo = () => {
    editorRef.value?.trigger('keyboard', 'undo', null)
  }

  const redo = () => {
    editorRef.value?.trigger('keyboard', 'redo', null)
  }

  return {
    createEditor,
    destroyEditor,
    setContent,
    setScrollRatio,
    scrollToLine,
    focus,
    undo,
    redo
  }
}
