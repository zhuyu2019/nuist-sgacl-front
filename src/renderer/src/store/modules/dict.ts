import { defineStore } from 'pinia'
import { fetchGetDictDataByType } from '@/api/system-manage'

interface DictItem {
  dictLabel: string
  dictValue: string
  cssClass?: string
  listClass?: string
}

export const useDictStore = defineStore('dict', {
  state: () => ({
    dictMap: new Map<string, DictItem[]>()
  }),

  getters: {
    /**
     * 获取字典数据
     */
    getDict: (state) => {
      return (dictType: string): DictItem[] => {
        return state.dictMap.get(dictType) || []
      }
    },

    /**
     * 获取字典标签映射（用于显示转换）
     */
    getDictLabelMap: (state) => {
      return (dictType: string): Map<string, string> => {
        const items = state.dictMap.get(dictType) || []
        const map = new Map<string, string>()
        items.forEach((item) => {
          map.set(item.dictValue, item.dictLabel)
        })
        return map
      }
    }
  },

  actions: {
    /**
     * 加载字典数据（带缓存）
     */
    async loadDict(dictType: string): Promise<DictItem[]> {
      if (this.dictMap.has(dictType)) {
        return this.dictMap.get(dictType)!
      }
      try {
        const res = await fetchGetDictDataByType(dictType)
        const items = res || []
        this.dictMap.set(dictType, items)
        return items
      } catch (error) {
        console.error(`加载字典[${dictType}]失败:`, error)
        return []
      }
    },

    /**
     * 批量加载多个字典
     */
    async loadDicts(dictTypes: string[]): Promise<void> {
      const promises = dictTypes.map((type) => this.loadDict(type))
      await Promise.all(promises)
    },

    /**
     * 清除字典缓存
     */
    clearDict(dictType?: string) {
      if (dictType) {
        this.dictMap.delete(dictType)
      } else {
        this.dictMap.clear()
      }
    },

    /**
     * 刷新字典数据
     */
    async refreshDict(dictType: string): Promise<DictItem[]> {
      this.dictMap.delete(dictType)
      return this.loadDict(dictType)
    }
  }
})
