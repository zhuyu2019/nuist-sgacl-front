declare global {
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

// PDF.js 5.x 会调用较新的 Map/WeakMap upsert 提案方法，旧版 Electron 运行时需要补齐。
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

export {}
