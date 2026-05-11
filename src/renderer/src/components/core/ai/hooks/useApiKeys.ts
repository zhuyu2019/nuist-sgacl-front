import { ref, onMounted } from 'vue'
import { fetchGetApiKeyList } from '@/api/ai-chat'

export function useApiKeys() {
  const keys = ref<Api.AiManage.ApiKeyItem[]>([])
  const selectedKeyId = ref('')

  const loadKeys = async () => {
    try {
      const res = await fetchGetApiKeyList()
      keys.value = res.records || []
      if (!selectedKeyId.value) {
        const def = keys.value.find((k) => k.isDefault === 1)
        if (def) {
          selectedKeyId.value = def.id
        } else if (keys.value.length > 0) {
          selectedKeyId.value = keys.value[0].id
        }
      }
    } catch (error) {
      console.error('获取API Key列表失败:', error)
    }
  }

  onMounted(() => {
    loadKeys()
  })

  return { keys, selectedKeyId, loadKeys }
}
