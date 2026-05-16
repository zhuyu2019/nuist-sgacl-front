<template>
  <!--
    不可见组件：注册 Monaco Hover Provider，
    当光标位于 LaTeX 数学表达式内时，显示 KaTeX 渲染预览。
  -->
</template>

<script setup lang="ts">
import * as monaco from 'monaco-editor'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import { onMounted, onUnmounted } from 'vue'

const props = defineProps<{
  editor: monaco.editor.IStandaloneCodeEditor | null
}>()

interface MathExpression {
  expression: string
  displayMode: boolean
  startOffset: number
  endOffset: number
}

let hoverDisposable: monaco.IDisposable | null = null

/**
 * 在文档中查找包含光标位置的数学表达式。
 *
 * 搜索优先级：$$...$$ > \[...\] > $...$
 * 为避免在全文档范围内正则回溯，仅在光标周围 ±5000 字符的窗口内搜索。
 */
function findMathAtPosition(
  model: monaco.editor.ITextModel,
  position: monaco.IPosition
): MathExpression | null {
  const offset = model.getOffsetAt(position)
  const fullText = model.getValue()

  // 搜索窗口防止极端大文件卡顿
  const WINDOW = 5000
  const searchStart = Math.max(0, offset - WINDOW)
  const searchEnd = Math.min(fullText.length, offset + WINDOW)
  const searchText = fullText.slice(searchStart, searchEnd)

  const patterns: Array<{ regex: RegExp; displayMode: boolean }> = [
    // 显示数学 $$...$$
    { regex: /\$\$([\s\S]*?)\$\$/g, displayMode: true },
    // 显示数学 \[...\]
    { regex: /\\\[([\s\S]*?)\\\]/g, displayMode: true },
    // 行内数学 $...$（负向零宽断言排除 $$ 干扰）
    {
      regex: /(?<!\$)\$(?!\$)([\s\S]*?)(?<!\$)\$(?!\$)/g,
      displayMode: false
    }
  ]

  for (const { regex, displayMode } of patterns) {
    regex.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = regex.exec(searchText)) !== null) {
      const mathStart = searchStart + match.index
      const mathEnd = mathStart + match[0].length
      if (offset >= mathStart && offset < mathEnd) {
        return {
          expression: match[1],
          displayMode,
          startOffset: mathStart,
          endOffset: mathEnd
        }
      }
    }
  }

  return null
}

/**
 * 使用 KaTeX 渲染 LaTeX 表达式。
 * 渲染失败时降级显示纯文本（HTML 转义）。
 */
function tryRenderLatex(expression: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expression, {
      displayMode,
      throwOnError: false,
      output: 'html'
    })
  } catch {
    // 优雅降级：显示原始 LaTeX 文本
    const escaped = expression
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
    const errColor = 'var(--vscode-editorError-foreground,#e06c75)'
    return `<div class="katex-error" style="color:${errColor};padding:4px;">\`${escaped}\`</div>`
  }
}

onMounted(() => {
  // 注册 LaTeX 语言悬停预览提供者（不依赖具体编辑器实例）
  hoverDisposable = monaco.languages.registerHoverProvider('latex', {
    provideHover(model, position) {
      const mathInfo = findMathAtPosition(model, position)
      if (!mathInfo) return null

      const html = tryRenderLatex(mathInfo.expression, mathInfo.displayMode)

      // 计算数学表达式在文档中的范围，使悬停在表达式内持续显示
      const startPos = model.getPositionAt(mathInfo.startOffset)
      const endPos = model.getPositionAt(mathInfo.endOffset)

      return {
        contents: [
          {
            value: html,
            isTrusted: true,
            supportHtml: true
          }
        ],
        range: {
          startLineNumber: startPos.lineNumber,
          startColumn: startPos.column,
          endLineNumber: endPos.lineNumber,
          endColumn: endPos.column
        }
      }
    }
  })
})

onUnmounted(() => {
  hoverDisposable?.dispose()
  hoverDisposable = null
})
</script>
