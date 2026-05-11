export class RenderQueue {
  private queue: Array<() => Promise<void>> = []
  private running = 0
  private maxConcurrency: number

  constructor(maxConcurrency = 2) {
    this.maxConcurrency = maxConcurrency
  }

  add(task: () => Promise<void>): Promise<void> {
    return new Promise((resolve, reject) => {
      this.queue.push(async () => {
        try {
          await task()
          resolve()
        } catch (e) {
          reject(e)
        }
      })
      this.process()
    })
  }

  private process(): void {
    while (this.running < this.maxConcurrency && this.queue.length > 0) {
      const task = this.queue.shift()!
      this.running++
      task().finally(() => {
        this.running--
        this.process()
      })
    }
  }

  clear(): void {
    this.queue.length = 0
  }

  get pending(): number {
    return this.queue.length
  }

  get active(): number {
    return this.running
  }
}
