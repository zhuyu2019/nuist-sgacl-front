declare global {
  interface Math {
    sumPrecise?: (values: Iterable<number>) => number
  }

  interface Map<K, V> {
    getOrInsert?: (key: K, value: V) => V
    getOrInsertComputed?: (key: K, callback: (key: K) => V) => V
  }

  interface WeakMap<K extends WeakKey, V> {
    getOrInsert?: (key: K, value: V) => V
    getOrInsertComputed?: (key: K, callback: (key: K) => V) => V
  }
}

const defineCollectionMethod = <T extends object>(
  target: T,
  name: string,
  value: PropertyDescriptor['value']
) => {
  if (name in target) return
  Object.defineProperty(target, name, {
    configurable: true,
    writable: true,
    value
  })
}

// 新版 PDF.js 会调用较新的 JS 提案方法，旧版 Electron 运行时需要补齐。
defineCollectionMethod(Map.prototype, 'getOrInsert', function <K, V>(
  this: Map<K, V>,
  key: K,
  value: V
) {
  if (this.has(key)) return this.get(key) as V
  this.set(key, value)
  return value
})

defineCollectionMethod(Map.prototype, 'getOrInsertComputed', function <K, V>(
  this: Map<K, V>,
  key: K,
  callback: (key: K) => V
) {
  if (this.has(key)) return this.get(key) as V
  const value = callback(key)
  this.set(key, value)
  return value
})

defineCollectionMethod(WeakMap.prototype, 'getOrInsert', function <K extends WeakKey, V>(
  this: WeakMap<K, V>,
  key: K,
  value: V
) {
  if (this.has(key)) return this.get(key) as V
  this.set(key, value)
  return value
})

defineCollectionMethod(WeakMap.prototype, 'getOrInsertComputed', function <K extends WeakKey, V>(
  this: WeakMap<K, V>,
  key: K,
  callback: (key: K) => V
) {
  if (this.has(key)) return this.get(key) as V
  const value = callback(key)
  this.set(key, value)
  return value
})

defineCollectionMethod(Math, 'sumPrecise', function (values: Iterable<number>) {
  let sum = 0
  let correction = 0

  for (const value of values) {
    const next = value - correction
    const updated = sum + next
    correction = updated - sum - next
    sum = updated
  }

  return sum
})

export {}
