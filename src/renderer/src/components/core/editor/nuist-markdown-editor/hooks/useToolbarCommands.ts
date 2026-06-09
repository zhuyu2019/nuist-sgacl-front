export function useToolbarCommands(
  editorRef: import('vue').Ref<any>,
  imageDialogVisible: import('vue').Ref<boolean>,
  tableDialogVisible: import('vue').Ref<boolean>
) {
  const handleToolbarCommand = (command: string) => {
    if (command === 'image') {
      imageDialogVisible.value = true
      return
    }

    if (command === 'table') {
      tableDialogVisible.value = true
      return
    }

    if (!editorRef.value) return

    if (typeof editorRef.value.runCommand === 'function') {
      editorRef.value.runCommand(command)
      return
    }

    switch (command) {
      case 'undo':
        editorRef.value.undo()
        break
      case 'redo':
        editorRef.value.redo()
        break
      case 'bold':
        editorRef.value.wrapText('**', '**')
        break
      case 'italic':
        editorRef.value.wrapText('*', '*')
        break
      case 'strikethrough':
        editorRef.value.wrapText('~~', '~~')
        break
      case 'heading1':
      case 'heading2':
      case 'heading3':
      case 'heading4':
      case 'heading5':
      case 'heading6':
        const level = command.replace('heading', '')
        editorRef.value.insertLinePrefix('#'.repeat(Number(level)) + ' ')
        break
      case 'ul':
        editorRef.value.insertText('- ')
        break
      case 'ol':
        editorRef.value.insertText('1. ')
        break
      case 'tasklist':
        editorRef.value.insertText('- [ ] ')
        break
      case 'quote':
        editorRef.value.insertText('> ')
        break
      case 'hr':
        editorRef.value.insertText('---\n')
        break
      case 'code':
        editorRef.value.insertText('```\n\n```')
        break
      case 'code-plain':
        editorRef.value.insertText('```\n\n```')
        break
      case 'math-inline':
        editorRef.value.insertText('$x$')
        break
      case 'math-block':
        editorRef.value.insertText('\n$$\nx\n$$\n')
        break
      default:
        if (command.startsWith('code-')) {
          const lang = command.replace('code-', '')
          editorRef.value.insertText('```' + lang + '\n\n```')
        }
        break
      case 'link':
        editorRef.value.insertText('[](url)')
        break
    }
  }

  return { handleToolbarCommand }
}
