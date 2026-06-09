import { describe, expect, it } from 'vitest'
import {
  generateImageMarkdownOrHtml,
  getPreviewWidthPercent,
  getSafeDocumentPreviewWidth
} from './image-render'

describe('图片插入与预览工具', () => {
  it('按真实正文宽度换算 px 预览比例', () => {
    expect(getPreviewWidthPercent(360, 'px', 720)).toBe(50)
    expect(getPreviewWidthPercent(1200, 'px', 600)).toBe(100)
  })

  it('百分比宽度直接用于文档宽度预览并限制范围', () => {
    expect(getPreviewWidthPercent(65, '%', 720)).toBe(65)
    expect(getPreviewWidthPercent(130, '%', 720)).toBe(100)
  })

  it('正文宽度异常时回退到默认宽度', () => {
    expect(getSafeDocumentPreviewWidth(0)).toBe(920)
    expect(getSafeDocumentPreviewWidth(undefined)).toBe(920)
  })

  it('无额外样式时生成标准 Markdown 图片', () => {
    expect(generateImageMarkdownOrHtml('https://example.com/a b(1).png', '图]片')).toBe(
      '![图\\]片](https://example.com/a%20b%281%29.png)'
    )
  })

  it('带宽度和对齐时生成安全的 HTML 图片标签', () => {
    const html = generateImageMarkdownOrHtml('https://example.com/a.png?x=1&y="2"', 'a"<b>', {
      width: 50,
      widthUnit: '%',
      align: 'center',
      border: true
    })

    expect(html).toContain('src="https://example.com/a.png?x=1&amp;y=&quot;2&quot;"')
    expect(html).toContain('alt="a&quot;&lt;b&gt;"')
    expect(html).toContain('width:50%;')
    expect(html).toContain('display:block;margin:0 auto;')
  })
})
