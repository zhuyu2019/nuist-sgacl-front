import { describe, expect, it } from 'vitest'
import { isMarkdownTable, normalizeBlockMarkdown } from '../utils/source-markdown'

describe('Markdown 源码命令工具', () => {
  it('识别标准 Markdown 表格', () => {
    expect(isMarkdownTable('| A | B |\n| --- | --- |\n| 1 | 2 |')).toBe(true)
    expect(isMarkdownTable('普通段落')).toBe(false)
  })

  it('表格块插入时自动补足前后空行', () => {
    const table = '| A | B |\n| --- | --- |\n| 1 | 2 |'

    expect(normalizeBlockMarkdown(table)).toBe(`\n\n${table}\n\n`)
  })

  it('非表格内容保持原样', () => {
    expect(normalizeBlockMarkdown('**加粗**')).toBe('**加粗**')
  })
})
