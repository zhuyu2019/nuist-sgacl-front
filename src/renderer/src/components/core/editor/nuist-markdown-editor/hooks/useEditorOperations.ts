import * as monaco from 'monaco-editor'

export function useEditorOperations(editorInstance: {
  value: monaco.editor.IStandaloneCodeEditor | null
}) {
  const insertText = (text: string) => {
    if (!editorInstance.value) return

    const position = editorInstance.value.getPosition()
    if (position) {
      editorInstance.value.executeEdits('insert-text', [
        {
          range: new monaco.Range(
            position.lineNumber,
            position.column,
            position.lineNumber,
            position.column
          ),
          text
        }
      ])
      editorInstance.value.focus()
    }
  }

  const insertImage = (url: string, alt: string = '') => {
    insertText(`![${alt}](${url})`)
  }

  const wrapText = (before: string, after: string) => {
    if (!editorInstance.value) return

    const selection = editorInstance.value.getSelection()
    const model = editorInstance.value.getModel()
    if (!model || !selection) return

    if (selection.isEmpty()) {
      const pos = selection.getStartPosition()
      editorInstance.value.executeEdits('wrap-text', [
        {
          range: new monaco.Range(pos.lineNumber, pos.column, pos.lineNumber, pos.column),
          text: before + after
        }
      ])
      editorInstance.value.setPosition(
        new monaco.Position(pos.lineNumber, pos.column + before.length)
      )
    } else {
      const selectedText = model.getValueInRange(selection)
      editorInstance.value.executeEdits('wrap-text', [
        {
          range: selection,
          text: before + selectedText + after
        }
      ])
      const endCol = selection.startColumn + (before + selectedText + after).length
      editorInstance.value.setPosition(new monaco.Position(selection.endLineNumber, endCol))
    }
    editorInstance.value.focus()
  }

  const insertLinePrefix = (prefix: string) => {
    if (!editorInstance.value) return

    const position = editorInstance.value.getPosition()
    const model = editorInstance.value.getModel()
    if (!model || !position) return

    const lineNumber = position.lineNumber
    const lineContent = model.getLineContent(lineNumber)

    const headingMatch = lineContent.match(/^(#{1,6})\s/)
    if (headingMatch) {
      const oldPrefix = headingMatch[1] + ' '
      editorInstance.value.executeEdits('insert-line-prefix', [
        {
          range: new monaco.Range(lineNumber, 1, lineNumber, oldPrefix.length + 1),
          text: prefix
        }
      ])
    } else {
      editorInstance.value.executeEdits('insert-line-prefix', [
        {
          range: new monaco.Range(lineNumber, 1, lineNumber, 1),
          text: prefix
        }
      ])
    }
    editorInstance.value.focus()
  }

  return { insertText, insertImage, wrapText, insertLinePrefix }
}
