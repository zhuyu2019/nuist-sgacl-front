import { computed, ref, watch } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { ElMessage } from 'element-plus'
import katex from 'katex'

interface UseMathEditingOptions {
  getEditor: () => Editor | null
  getRichSelectionText: () => string
  getSourceSelectionText: () => string
  shouldUseSourceEditor: () => boolean
  focusSourceEditor: () => void
  insertSourceText: (value: string) => void
  insertSourceBlockMarkdown: (value: string) => void
  setActiveEditorPane: (pane: 'rich' | 'source') => void
}

const getFormulaContent = (value: string, inline = false): string => {
  const content = value.trim()
  if (!content) return 'x'
  return inline ? content.replace(/\s+/g, ' ') : content
}

export function useMathEditing(options: UseMathEditingOptions) {
  const mathDialogVisible = ref(false)
  const editingMathPos = ref<number | null>(null)
  const editingMathContent = ref('')
  const editingMathDisplayMode = ref(false)
  const mathDialogMode = ref<'insert' | 'edit'>('edit')
  const mathInsertTarget = ref<'rich' | 'source'>('rich')

  const mathDialogTitle = computed(() => {
    const action = mathDialogMode.value === 'insert' ? '插入' : '编辑'
    return `${action}${editingMathDisplayMode.value ? '块级公式' : '行内公式'}`
  })

  const mathPreviewHtml = computed(() => {
    const content = editingMathContent.value.trim()
    if (!content) return ''

    try {
      return katex.renderToString(content, {
        displayMode: editingMathDisplayMode.value,
        throwOnError: false,
        strict: false,
        trust: false
      })
    } catch {
      return ''
    }
  })

  const findMathNodePos = (mathEl: HTMLElement): number | null => {
    const instance = options.getEditor()
    if (!instance) return null

    const docSize = instance.state.doc.content.size
    const domPos = instance.view.posAtDOM(mathEl, 0)
    let matchedPos: number | null = null

    instance.state.doc.nodesBetween(
      Math.max(0, domPos - 2),
      Math.min(docSize, domPos + 2),
      (node, pos) => {
        if (node.type.name === 'mathInline' || node.type.name === 'mathBlock') {
          matchedPos = pos
          return false
        }
        return true
      }
    )

    if (matchedPos !== null) return matchedPos

    const latex = mathEl.dataset.latex ?? ''
    const isBlock = mathEl.classList.contains('nuist-math-block')
    instance.state.doc.descendants((node, pos) => {
      if (
        matchedPos === null &&
        node.type.name === (isBlock ? 'mathBlock' : 'mathInline') &&
        node.attrs.content === latex
      ) {
        matchedPos = pos
        return false
      }
      return true
    })

    return matchedPos
  }

  const openMathEditor = (mathEl: HTMLElement): void => {
    const instance = options.getEditor()
    if (!instance) return

    const pos = findMathNodePos(mathEl)
    if (typeof pos !== 'number') return

    const node = instance.state.doc.nodeAt(pos)
    if (!node || (node.type.name !== 'mathInline' && node.type.name !== 'mathBlock')) return

    options.setActiveEditorPane('rich')
    editingMathPos.value = pos
    editingMathContent.value = node.attrs.content ?? mathEl.dataset.latex ?? ''
    editingMathDisplayMode.value = node.type.name === 'mathBlock'
    mathDialogMode.value = 'edit'
    mathInsertTarget.value = 'rich'
    mathDialogVisible.value = true
    instance.chain().focus().setNodeSelection(pos).run()
  }

  const openMathInsertDialog = (displayMode: boolean): void => {
    const useSource = options.shouldUseSourceEditor()
    const selectedContent = useSource
      ? options.getSourceSelectionText()
      : options.getRichSelectionText()

    editingMathPos.value = null
    editingMathContent.value = getFormulaContent(selectedContent, !displayMode)
    editingMathDisplayMode.value = displayMode
    mathDialogMode.value = 'insert'
    mathInsertTarget.value = useSource ? 'source' : 'rich'
    mathDialogVisible.value = true

    if (useSource) {
      options.focusSourceEditor()
    } else {
      options.getEditor()?.chain().focus().run()
    }
  }

  const confirmMathEdit = (): boolean => {
    const content = editingMathContent.value.trim()

    if (!content) {
      ElMessage.warning('公式内容不能为空')
      return false
    }

    if (mathDialogMode.value === 'insert') {
      if (mathInsertTarget.value === 'source') {
        if (editingMathDisplayMode.value) {
          options.insertSourceBlockMarkdown(`$$\n${content}\n$$`)
        } else {
          options.insertSourceText(`$${getFormulaContent(content, true)}$`)
        }
        mathDialogVisible.value = false
        return true
      }

      const nodeType = editingMathDisplayMode.value ? 'mathBlock' : 'mathInline'
      options.getEditor()?.chain().focus().insertContent({ type: nodeType, attrs: { content } }).run()
      mathDialogVisible.value = false
      return true
    }

    const instance = options.getEditor()
    const pos = editingMathPos.value
    if (!instance || typeof pos !== 'number') return false

    const node = instance.state.doc.nodeAt(pos)
    if (!node || (node.type.name !== 'mathInline' && node.type.name !== 'mathBlock')) {
      ElMessage.warning('未找到原公式节点')
      mathDialogVisible.value = false
      return false
    }

    instance.chain().focus().setNodeSelection(pos).updateAttributes(node.type.name, { content }).run()
    mathDialogVisible.value = false
    return true
  }

  watch(mathDialogVisible, (value) => {
    if (value) return
    editingMathPos.value = null
    editingMathContent.value = ''
    editingMathDisplayMode.value = false
    mathDialogMode.value = 'edit'
    mathInsertTarget.value = 'rich'
  })

  return {
    mathDialogVisible,
    editingMathContent,
    editingMathDisplayMode,
    mathDialogTitle,
    mathPreviewHtml,
    getFormulaContent,
    openMathEditor,
    openMathInsertDialog,
    confirmMathEdit
  }
}
