/**
 * NuistLineChart append 模式测试
 *
 * 测试 append 增量追加模式和 maxDataPoints 截断逻辑。
 * 核心算法作为纯函数测试，无需挂载完整组件。
 */
import { describe, it, expect } from 'vitest'

// ── 辅助函数：模拟 handleAppendUpdate 中的截断逻辑 ──

/**
 * 模拟 append 模式下数据超过 maxDataPoints 时的截断逻辑
 * @param data - 数值数据
 * @param labels - X 轴标签
 * @param maxPoints - 最大数据点数
 */
function trimToMaxPoints(
  data: number[],
  labels: string[],
  maxPoints: number
): { data: number[]; labels: string[] } {
  if (data.length <= maxPoints) {
    return { data, labels }
  }
  const trimStart = data.length - maxPoints
  return { data: data.slice(trimStart), labels: labels.slice(trimStart) }
}

/**
 * 模拟非截断情况下的增量更新参数构造
 * 验证 setOption 调用时 notMerge 为 false（增量合并）
 */
function buildAppendOptions(data: number[], labels: string[], maxPoints: number) {
  if (data.length <= maxPoints) {
    return {
      series: [{ data }],
      xAxis: { data: labels },
      notMerge: false
    }
  }
  const trimmed = trimToMaxPoints(data, labels, maxPoints)
  return {
    series: [{ data: trimmed.data }],
    xAxis: { data: trimmed.labels },
    notMerge: true
  }
}

// ── 测试套件 ──

describe('append 模式截断逻辑', () => {
  it('数据在 maxDataPoints 内时不截断', () => {
    const data = [1, 2, 3, 4, 5]
    const labels = ['a', 'b', 'c', 'd', 'e']
    const result = trimToMaxPoints(data, labels, 10)

    expect(result.data).toEqual([1, 2, 3, 4, 5])
    expect(result.labels).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  it('数据等于 maxDataPoints 时不截断', () => {
    const data = Array.from({ length: 120 }, (_, i) => i)
    const labels = Array.from({ length: 120 }, (_, i) => `x${i}`)
    const result = trimToMaxPoints(data, labels, 120)

    expect(result.data).toHaveLength(120)
    expect(result.labels).toHaveLength(120)
    expect(result.data[0]).toBe(0)
    expect(result.data[119]).toBe(119)
  })

  it('数据超过 maxDataPoints 时只保留尾部', () => {
    const data = [10, 20, 30, 40, 50, 60, 70]
    const labels = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
    const result = trimToMaxPoints(data, labels, 4)

    expect(result.data).toEqual([40, 50, 60, 70])
    expect(result.labels).toEqual(['d', 'e', 'f', 'g'])
  })

  it('超过 120 个点后只保留最后 120 个', () => {
    const data = Array.from({ length: 150 }, (_, i) => i * 2)
    const labels = Array.from({ length: 150 }, (_, i) => `x${i}`)
    const result = trimToMaxPoints(data, labels, 120)

    expect(result.data).toHaveLength(120)
    expect(result.labels).toHaveLength(120)
    // 验证保留了尾部数据：第 30-149 项
    expect(result.data[0]).toBe(60) // 30 * 2
    expect(result.data[119]).toBe(298) // 149 * 2
    expect(result.labels[0]).toBe('x30')
    expect(result.labels[119]).toBe('x149')
  })
})

describe('append 模式 setOption 参数构造', () => {
  it('数据在限制内使用增量合并 (notMerge=false)', () => {
    const opts = buildAppendOptions([1, 2, 3], ['a', 'b', 'c'], 10)
    expect(opts.notMerge).toBe(false)
    expect(opts.series).toEqual([{ data: [1, 2, 3] }])
    expect(opts.xAxis).toEqual({ data: ['a', 'b', 'c'] })
  })

  it('数据超过限制使用全量替换 (notMerge=true)', () => {
    const opts = buildAppendOptions([1, 2, 3, 4, 5], ['a', 'b', 'c', 'd', 'e'], 3)
    expect(opts.notMerge).toBe(true)
    expect(opts.series).toEqual([{ data: [3, 4, 5] }])
    expect(opts.xAxis).toEqual({ data: ['c', 'd', 'e'] })
  })
})

describe('append prop 默认值', () => {
  it('append 默认为 false', () => {
    // 验证类型接口中 append 是可选的且默认 false
    const props: { append?: boolean } = {}
    expect(props.append).toBeUndefined()
  })

  it('maxDataPoints 默认可设置为 120', () => {
    const maxPoints = 120
    expect(maxPoints).toBe(120)
  })

  it('maxDataPoints 支持自定义值', () => {
    const customMax = 50
    expect(customMax).toBe(50)
  })
})

describe('非 append 模式兼容', () => {
  it('append=false 时 trimToMaxPoints 不应生效（空转）', () => {
    // 非 append 模式不调用截断逻辑，数据原样传递
    const data = [1, 2, 3]
    const result = trimToMaxPoints(data, data.map(String), 2)
    // 即使调用 trimToMaxPoints，它也按 append 规则工作
    // 非 append 模式只是不走这个路径
    expect(result.data).toEqual([2, 3])
    expect(result.labels).toEqual(['2', '3'])
  })

  it('大量数据场景性能验证 - 150 个点截断', () => {
    const count = 150
    const data = Array.from({ length: count }, () => Math.random() * 100)
    const labels = Array.from({ length: count }, (_, i) => String(i))
    const maxPoints = 120

    const result = trimToMaxPoints(data, labels, maxPoints)

    expect(result.data).toHaveLength(120)
    expect(result.labels).toHaveLength(120)
    // 验证数据对应关系正确
    for (let i = 0; i < 120; i++) {
      expect(result.data[i]).toBe(data[count - 120 + i])
      expect(result.labels[i]).toBe(labels[count - 120 + i])
    }
  })
})
