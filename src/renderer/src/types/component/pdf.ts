/**
 * PDF 阅读器组件类型定义模块
 *
 * 提供 nuist-pdf-viewer 组件的完整类型定义
 *
 * @module types/component/pdf
 */

/** PDF 阅读器 Props */
export interface PdfViewerProps {
  /** PDF 地址（URL / Base64 / ArrayBuffer） */
  src: string | ArrayBuffer
  /** 容器高度 */
  height?: string
  /** 初始页码 */
  initialPage?: number
  /** 初始缩放比例 */
  scale?: number
  /** 是否显示工具栏 */
  showToolbar?: boolean
  /** 是否显示缩略图侧边栏 */
  showThumbnail?: boolean
  /** 是否显示页码跳转 */
  showPageJump?: boolean
  /** 加载状态 */
  loading?: boolean
}

/** PDF 页面渲染信息 */
export interface PdfPageInfo {
  /** 页码 */
  pageNumber: number
  /** 页面宽度 */
  width: number
  /** 页面高度 */
  height: number
  /** 缩放后的宽度 */
  scaledWidth: number
  /** 缩放后的高度 */
  scaledHeight: number
}

/** PDF 文档信息 */
export interface PdfDocumentInfo {
  /** 总页数 */
  totalPages: number
  /** 标题 */
  title?: string
  /** 作者 */
  author?: string
}

/** 缩放模式 */
export type ZoomMode = 'auto' | 'page-width' | 'page-fit' | number

/** 工具栏事件 */
export interface ToolbarEvents {
  /** 页面变化 */
  (e: 'page-change', page: number): void
  /** 缩放变化 */
  (e: 'zoom-change', scale: number): void
  /** 下载 */
  (e: 'download'): void
  /** 打印 */
  (e: 'print'): void
}
