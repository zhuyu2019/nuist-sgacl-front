import { computed } from 'vue'
import { useDictStore } from '@/store/modules/dict'

interface DictOption {
  label: string
  value: string | number
}

/**
 * 字典组合式函数
 * @param dictType 字典类型编码
 * @returns { dictList, dictOptions, getLabel, load }
 *
 * 使用示例:
 * const { dictOptions, getLabel, load } = useDict('sys_user_gender')
 * await load() // 在 onMounted 中加载
 *
 * <ElSelect>
 *   <ElOption v-for="item in dictOptions" :key="item.value" :label="item.label" :value="item.value" />
 * </ElSelect>
 */
export function useDict(dictType: string) {
  const dictStore = useDictStore()

  /**
   * 字典列表（原始格式）
   */
  const dictList = computed(() => {
    return dictStore.getDict(dictType)
  })

  /**
   * 字典选项（适配 ElOption 的格式）
   */
  const dictOptions = computed<DictOption[]>(() => {
    return dictList.value.map((item) => ({
      label: item.dictLabel,
      value: item.dictValue
    }))
  })

  /**
   * 加载字典数据
   */
  const load = async () => {
    return dictStore.loadDict(dictType)
  }

  /**
   * 根据 value 获取 label
   */
  const getLabel = (value: string | number): string => {
    const item = dictList.value.find((d) => String(d.dictValue) === String(value))
    return item?.dictLabel || String(value)
  }

  /**
   * 刷新字典数据
   */
  const refresh = async () => {
    return dictStore.refreshDict(dictType)
  }

  return {
    dictList,
    dictOptions,
    load,
    getLabel,
    refresh
  }
}

/**
 * 批量加载多个字典
 */
export function useDicts(dictTypes: string[]) {
  const dictStore = useDictStore()

  const loadAll = async () => {
    return dictStore.loadDicts(dictTypes)
  }

  const getDict = (dictType: string) => {
    return computed(() => dictStore.getDict(dictType))
  }

  const getOptions = (dictType: string) => {
    return computed(() => {
      return dictStore.getDict(dictType).map((item) => ({
        label: item.dictLabel,
        value: item.dictValue
      }))
    })
  }

  const getLabel = (dictType: string, value: string | number): string => {
    const items = dictStore.getDict(dictType)
    const item = items.find((d) => String(d.dictValue) === String(value))
    return item?.dictLabel || String(value)
  }

  return {
    loadAll,
    getDict,
    getOptions,
    getLabel
  }
}
