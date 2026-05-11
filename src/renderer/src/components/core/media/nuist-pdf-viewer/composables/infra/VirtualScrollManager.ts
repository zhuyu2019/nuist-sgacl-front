export interface VirtualScrollConfig {
  bufferAbove: number
  bufferBelow: number
  maxRendered: number
  releaseDistance: number
}

export const DEFAULT_VIRTUAL_SCROLL_CONFIG: VirtualScrollConfig = {
  bufferAbove: 1,
  bufferBelow: 1,
  maxRendered: 5,
  releaseDistance: 3
}

export class VirtualScrollManager {
  private config: VirtualScrollConfig

  constructor(config?: Partial<VirtualScrollConfig>) {
    this.config = { ...DEFAULT_VIRTUAL_SCROLL_CONFIG, ...config }
  }

  getRenderRange(
    visibleStart: number,
    visibleEnd: number,
    totalPages: number
  ): { start: number; end: number } {
    const start = Math.max(1, visibleStart - this.config.bufferAbove)
    const end = Math.min(totalPages, visibleEnd + this.config.bufferBelow)
    return { start, end }
  }

  shouldRelease(pageNumber: number, renderStart: number, renderEnd: number): boolean {
    return (
      pageNumber < renderStart - this.config.releaseDistance ||
      pageNumber > renderEnd + this.config.releaseDistance
    )
  }

  shouldRender(
    pageNumber: number,
    renderStart: number,
    renderEnd: number,
    renderedPages: Set<number>
  ): boolean {
    return pageNumber >= renderStart && pageNumber <= renderEnd && !renderedPages.has(pageNumber)
  }

  isStale(
    pageNumber: number,
    renderStart: number,
    renderEnd: number,
    stalePages: Set<number>
  ): boolean {
    return pageNumber >= renderStart && pageNumber <= renderEnd && stalePages.has(pageNumber)
  }

  updateConfig(config: Partial<VirtualScrollConfig>): void {
    this.config = { ...this.config, ...config }
  }
}
