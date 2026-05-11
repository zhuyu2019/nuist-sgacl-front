export class CoordinateConverter {
  private pageWidths = new Map<number, number>()
  private pageHeights = new Map<number, number>()

  setPageDimensions(pageNumber: number, width: number, height: number): void {
    this.pageWidths.set(pageNumber, width)
    this.pageHeights.set(pageNumber, height)
  }

  pixelToNormalized(
    px: number,
    py: number,
    pageNumber: number,
    fallbackWidth: number,
    fallbackHeight: number
  ): { x: number; y: number } {
    const w = this.pageWidths.get(pageNumber) ?? fallbackWidth
    const h = this.pageHeights.get(pageNumber) ?? fallbackHeight
    return {
      x: w > 0 ? px / w : 0,
      y: h > 0 ? py / h : 0
    }
  }

  normalizedToPixel(
    nx: number,
    ny: number,
    pageNumber: number,
    fallbackWidth: number,
    fallbackHeight: number
  ): { x: number; y: number } {
    const w = this.pageWidths.get(pageNumber) ?? fallbackWidth
    const h = this.pageHeights.get(pageNumber) ?? fallbackHeight
    return {
      x: nx * w,
      y: ny * h
    }
  }

  clear(): void {
    this.pageWidths.clear()
    this.pageHeights.clear()
  }
}
