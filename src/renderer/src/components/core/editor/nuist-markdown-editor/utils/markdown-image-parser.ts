export interface ParsedImageStyle {
  width?: number
  widthUnit?: 'px' | '%'
  align?: 'left' | 'center' | 'right'
  border?: boolean
}

export function parseImageStyle(style: string): ParsedImageStyle {
  const result: ParsedImageStyle = {}

  const widthMatch = style.match(/width:\s*(\d+)(px|%)/i)
  if (widthMatch) {
    result.width = parseInt(widthMatch[1])
    result.widthUnit = widthMatch[2] as 'px' | '%'
  }

  result.border = /border\s*:/.test(style)

  if (style.includes('margin: 0 auto') || style.includes('margin:0 auto')) {
    result.align = 'center'
  } else if (style.includes('margin-left: auto') || style.includes('margin-left:auto')) {
    result.align = 'right'
  } else {
    result.align = 'left'
  }

  return result
}

export function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function findRawText(content: string, url: string, alt: string): string {
  const mdPattern = new RegExp(`!\\[${escapeRegex(alt)}\\]\\(${escapeRegex(url)}\\)`)
  const mdMatch = content.match(mdPattern)
  if (mdMatch) return mdMatch[0]

  const htmlPattern = new RegExp(`<img[^>]+src=["']${escapeRegex(url)}["'][^>]*>`, 'i')
  const htmlMatch = content.match(htmlPattern)
  if (htmlMatch) return htmlMatch[0]

  return ''
}
