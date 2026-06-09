export type ImageWidthUnit = 'px' | '%'
export type ImageAlign = 'left' | 'center' | 'right'

export interface ImageRenderOptions {
  width?: number
  widthUnit?: ImageWidthUnit
  align?: ImageAlign
  border?: boolean
}

export const DEFAULT_DOCUMENT_PREVIEW_WIDTH = 920

export const getSafeDocumentPreviewWidth = (value?: number): number => {
  if (!value || !Number.isFinite(value) || value <= 0) return DEFAULT_DOCUMENT_PREVIEW_WIDTH
  return Math.round(value)
}

export const clampPreviewWidthPercent = (value: number): number => {
  return Math.max(0, Math.min(100, value))
}

export const getPreviewWidthPercent = (
  width: number | undefined,
  unit: ImageWidthUnit,
  documentWidth: number
): number | undefined => {
  if (!width) return undefined
  if (unit === '%') return clampPreviewWidthPercent(width)
  return clampPreviewWidthPercent((width / getSafeDocumentPreviewWidth(documentWidth)) * 100)
}

export const escapeMarkdownText = (value: string): string => {
  return value.replace(/\\/g, '\\\\').replace(/\]/g, '\\]')
}

export const escapeMarkdownUrl = (value: string): string => {
  return value.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, '%20')
}

export const escapeHtmlAttribute = (value: string): string => {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export const generateImageMarkdownOrHtml = (
  url: string,
  alt: string,
  options: ImageRenderOptions = {}
): string => {
  const width = options.width ? `${options.width}${options.widthUnit ?? 'px'}` : ''
  const align = options.align ?? 'left'
  const hasBorder = options.border ?? false

  if (!width && align === 'left' && !hasBorder) {
    return `![${escapeMarkdownText(alt)}](${escapeMarkdownUrl(url)})`
  }

  let style = ''
  if (width) {
    style += `width:${width};`
  }
  if (hasBorder) {
    style += 'outline:1px solid #e5e7eb;outline-offset:-1px;border-radius:8px;'
  }
  if (align === 'center') {
    style += 'display:block;margin:0 auto;'
  } else if (align === 'right') {
    style += 'display:block;margin-left:auto;'
  }

  return `<img src="${escapeHtmlAttribute(url)}" alt="${escapeHtmlAttribute(alt)}" style="${escapeHtmlAttribute(style)}">`
}
