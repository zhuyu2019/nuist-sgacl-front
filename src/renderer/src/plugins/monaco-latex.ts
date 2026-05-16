/**
 * Monaco LaTeX 语言支持
 *
 * 使用 Monarch 词法分析器为 LaTeX 提供语法高亮和自动补全。
 * 支持命令、注释、数学模式、环境配对和括号匹配。
 *
 * @module plugins/monaco-latex
 */

import * as monaco from 'monaco-editor'
import type { languages } from 'monaco-editor'

// ── LaTeX 环境列表 ──

export const LATEX_ENVIRONMENTS = [
  'document',
  'abstract',
  'theorem',
  'proof',
  'lemma',
  'definition',
  'proposition',
  'corollary',
  'example',
  'remark',
  'note',
  'algorithm',
  'figure',
  'figure*',
  'table',
  'table*',
  'equation',
  'equation*',
  'align',
  'align*',
  'gather',
  'gather*',
  'split',
  'cases',
  'multline',
  'multline*',
  'itemize',
  'enumerate',
  'description',
  'quote',
  'quotation',
  'verse',
  'center',
  'flushleft',
  'flushright',
  'minipage',
  'tabular',
  'tabular*',
  'array',
  'tikzpicture',
  'lstlisting',
  'verbatim',
  'verbatim*',
  'comment',
  'titlepage',
  'frame',
  'columns',
  'column',
  'block',
  'alertblock',
  'exampleblock'
]

// ── LaTeX 命令关键词分类 ──

/** 文档结构命令 */
const SECTIONING_COMMANDS = [
  'part',
  'chapter',
  'section',
  'subsection',
  'subsubsection',
  'paragraph',
  'subparagraph',
  'tableofcontents',
  'listoffigures',
  'listoftables',
  'appendix',
  'frontmatter',
  'mainmatter',
  'backmatter',
  'author',
  'title',
  'date',
  'thanks',
  'maketitle',
  'caption'
]

/** 环境控制命令 */
const BEGIN_END_COMMANDS = ['begin', 'end']

/** 定义/声明命令 */
const DECLARATION_COMMANDS = [
  'documentclass',
  'usepackage',
  'documentstyle',
  'RequirePackage',
  'NeedsTeXFormat',
  'newcommand',
  'renewcommand',
  'providecommand',
  'newenvironment',
  'renewenvironment',
  'newtheorem',
  'newfont',
  'newlength',
  'newcounter',
  'newsavebox',
  'newcolumntype',
  'setlength',
  'addtolength',
  'setcounter',
  'addtocounter',
  'stepcounter',
  'value',
  'def',
  'edef',
  'gdef',
  'xdef',
  'let',
  'futurelet',
  'global',
  'long',
  'outer'
]

/** 条件命令 */
const CONDITIONAL_COMMANDS = [
  'if',
  'ifx',
  'ifnum',
  'ifdim',
  'ifodd',
  'ifcase',
  'ifcat',
  'ifmmode',
  'ifhmode',
  'ifvmode',
  'iftrue',
  'iffalse',
  'ifdefined',
  'ifcsname',
  'ifvoid',
  'ifhbox',
  'ifvbox',
  'fi',
  'else',
  'or',
  'repeat',
  'begingroup',
  'endgroup'
]

/** 引用/标签命令 */
const REFERENCE_COMMANDS = [
  'label',
  'ref',
  'pageref',
  'cite',
  'bibitem',
  'nocite',
  'bibliography',
  'bibliographystyle',
  'include',
  'includeonly',
  'input'
]

// ── Monarch 语言定义 ──

export const latexLanguage = {
  defaultToken: '',
  tokenizer: {
    root: [
      // 注释：% 到行末
      [/%.*$/, 'comment'],

      // 数学模式显示块 $$...$$
      [
        /\$\$/,
        { token: 'string.math', next: '@mathdisplay', bracket: '@open' }
      ],

      // 数学模式行内 $...$
      [/\$/, { token: 'string.math', next: '@math', bracket: '@open' }],

      // 显示数学 \[...\]
      [
        /\\\[/,
        { token: 'string.math', next: '@mathdisplaybracket', bracket: '@open' }
      ],

      // LaTeX 命令 \command
      [/\\[a-zA-Z@]+/, { cases: { '@sectioning': 'entity.name.section', '@beginEnd': 'keyword.control', '@declarations': 'keyword', '@conditionals': 'keyword', '@references': 'entity.name.reference', '@default': 'tag' } }],

      // 特殊字符：\\ (反斜杠字面量), \{, \}, \$, \% 等
      [/\\[^a-zA-Z@]/, 'tag'],

      // 花括号
      [/[\{]/, { token: 'delimiter.curly', bracket: '@open' }],
      [/[\}]/, { token: 'delimiter.curly', bracket: '@close' }],

      // 方括号和圆括号
      [/[\[\(]/, { token: 'delimiter.bracket', bracket: '@open' }],
      [/[\]\)]/, { token: 'delimiter.bracket', bracket: '@close' }]
    ],

    // 行内数学模式 $...$
    math: [
      [/\$/, { token: 'string.math', next: '@pop', bracket: '@close' }],
      [/\\[a-zA-Z@]+/, 'tag'],
      [/\\[^a-zA-Z@]/, 'tag'],
      [/./, 'string.math']
    ],

    // 显示数学模式 $$...$$
    mathdisplay: [
      [/\$\$/, { token: 'string.math', next: '@pop', bracket: '@close' }],
      [/\\[a-zA-Z@]+/, 'tag'],
      [/\\[^a-zA-Z@]/, 'tag'],
      [/./, 'string.math']
    ],

    // 显示数学模式 \[...\]
    mathdisplaybracket: [
      [/\\\]/, { token: 'string.math', next: '@pop', bracket: '@close' }],
      [/\\[a-zA-Z@]+/, 'tag'],
      [/\\[^a-zA-Z@]/, 'tag'],
      [/./, 'string.math']
    ]
  },

  // keyword 分类引用（供 @cases 使用）
  sectioning: SECTIONING_COMMANDS,
  beginEnd: BEGIN_END_COMMANDS,
  declarations: DECLARATION_COMMANDS,
  conditionals: CONDITIONAL_COMMANDS,
  references: REFERENCE_COMMANDS
}

// ── 自动补全提供者 ──

/**
 * 注册 LaTeX 环境补全
 * 当输入 \begin{ 时触发环境建议
 */
let completionDisposable: monaco.IDisposable | null = null

function createCompletionProvider(): languages.CompletionItemProvider {
  return {
    triggerCharacters: ['{'],
    provideCompletionItems(model, position) {
      const textUntilPosition = model.getValueInRange({
        startLineNumber: position.lineNumber,
        startColumn: Math.max(1, position.column - 20),
        endLineNumber: position.lineNumber,
        endColumn: position.column
      })

      // 仅在 \begin{ 之后触发
      if (textUntilPosition.match(/\\begin\{$/)) {
        const suggestions = LATEX_ENVIRONMENTS.map((env) => ({
          label: env,
          kind: monaco.languages.CompletionItemKind.Module,
          detail: `\\begin{${env}}`,
          insertText: env + '}\n\t\n\\end{' + env,
          insertTextRules:
            monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          range: {
            startLineNumber: position.lineNumber,
            startColumn: position.column,
            endLineNumber: position.lineNumber,
            endColumn: position.column
          }
        }))
        return { suggestions }
      }

      return { suggestions: [] }
    }
  }
}

// ── 注册 ──

let registered = false

/**
 * 注册 LaTeX 语言到 Monaco Editor
 *
 * 安全调用（幂等），可多次调用，仅首次生效。
 */
export function registerLatexLanguage(): void {
  if (registered) return
  registered = true

  // 1. 注册语言
  monaco.languages.register({
    id: 'latex',
    extensions: ['.tex', '.sty', '.cls', '.bib', '.bst'],
    aliases: ['LaTeX', 'TeX', 'latex', 'tex', 'BibTeX', 'bibtex']
  })

  // 2. 设置 Monarch 词法分析器
  monaco.languages.setMonarchTokensProvider(
    'latex',
    latexLanguage as monaco.languages.IMonarchLanguage
  )

  // 3. 注册自动补全
  completionDisposable = monaco.languages.registerCompletionItemProvider(
    'latex',
    createCompletionProvider()
  )
}

/**
 * 注销 LaTeX 语言支持
 */
export function unregisterLatexLanguage(): void {
  completionDisposable?.dispose()
  completionDisposable = null
  registered = false
}

export default registerLatexLanguage
