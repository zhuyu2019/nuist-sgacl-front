import { computed, ref, onMounted, watch } from 'vue'
import { fetchGetApiKeyList } from '@/api/ai-chat'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import {
  AGENT_PROVIDER_PROFILES,
  resolveAgentProviderProfile,
  type AgentProviderProfile
} from '@shared/agent-provider-profiles'

export interface ApiModelOption {
  value: string
  label: string
  description?: string
  contextLength?: number
}

const PROFILE_MODEL_OPTIONS: Record<string, ApiModelOption[]> = {
  deepseek: [
    { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro', description: 'DeepSeek 默认长上下文模型' },
    { value: 'deepseek-v4-flash', label: 'deepseek-v4-flash', description: 'DeepSeek V4 Flash 模型' }
  ],
  mimo: [
    { value: 'mimo-v2.5-pro', label: 'mimo-v2.5-pro', description: 'MiMo 默认长上下文模型' },
    { value: 'mimo-v2.5', label: 'mimo-v2.5', description: 'MiMo v2.5 通用模型' }
  ],
  'opencode-go': [
    { value: 'deepseek-v4-pro', label: 'deepseek-v4-pro', description: 'OpenCode Go DeepSeek V4 Pro 模型' },
    { value: 'deepseek-v4-flash', label: 'deepseek-v4-flash', description: 'OpenCode Go DeepSeek V4 Flash 模型' },
    { value: 'mimo-v2.5-pro', label: 'mimo-v2.5-pro', description: 'OpenCode Go MiMo V2.5 Pro 模型' },
    { value: 'mimo-v2.5', label: 'mimo-v2.5', description: 'OpenCode Go MiMo V2.5 模型' }
  ],
  'generic-openai-compatible': [
    { value: 'gpt-4o-mini', label: 'gpt-4o-mini', description: 'OpenAI Compatible 默认模型' }
  ]
}

export function useApiKeys() {
  const aiSettings = useAiSettingsStore()
  const keys = ref<Api.AiManage.ApiKeyItem[]>([])
  const selectedKeyId = computed({
    get: () => aiSettings.activeApiKeyId,
    set: (value: string) => aiSettings.setActiveApiKeyId(value)
  })

  const currentKey = computed(() => keys.value.find((key) => key.id === selectedKeyId.value))

  const currentProfile = computed(() => resolveProfileForKey(currentKey.value))

  const modelOptions = computed(() => buildModelOptions(currentKey.value, currentProfile.value))

  const selectedModel = computed({
    get: () => {
      const keyId = selectedKeyId.value
      const key = currentKey.value
      const fallback = resolveDefaultModel(key, currentProfile.value)
      if (!keyId) return fallback
      const remembered = aiSettings.activeModelByKey[keyId]
      const current = normalizeModel(remembered)
      if (current && modelOptions.value.some((item) => item.value === current)) return current
      return fallback
    },
    set: (value: string) => {
      if (!selectedKeyId.value) return
      aiSettings.setActiveModelForKey(selectedKeyId.value, value)
    }
  })

  const loadKeys = async () => {
    try {
      const res = await fetchGetApiKeyList()
      keys.value = res.records || []
      aiSettings.pruneActiveModels(keys.value.map((key) => key.id))
      if (selectedKeyId.value && !keys.value.some((key) => key.id === selectedKeyId.value)) {
        selectedKeyId.value = ''
      }
      if (!selectedKeyId.value) {
        const def = keys.value.find((k) => k.isDefaultKey === 1)
        if (def) {
          selectedKeyId.value = def.id
        } else if (keys.value.length > 0) {
          selectedKeyId.value = keys.value[0].id
        }
      }
      ensureSelectedModel()
    } catch (error) {
      console.error('获取API Key列表失败:', error)
    }
  }

  const ensureSelectedModel = () => {
    const key = currentKey.value
    const keyId = selectedKeyId.value
    if (!key || !keyId) return
    const options = modelOptions.value
    const current = normalizeModel(aiSettings.activeModelByKey[keyId])
    if (current && options.some((item) => item.value === current)) return
    aiSettings.setActiveModelForKey(keyId, resolveDefaultModel(key, currentProfile.value))
  }

  onMounted(() => {
    loadKeys()
  })

  watch(
    () => [selectedKeyId.value, keys.value.length],
    () => ensureSelectedModel(),
    { immediate: false }
  )

  return {
    keys,
    selectedKeyId,
    selectedModel,
    currentKey,
    currentProfile,
    modelOptions,
    loadKeys,
    ensureSelectedModel
  }
}

export function resolveProfileForKey(key?: Api.AiManage.ApiKeyItem): AgentProviderProfile {
  return resolveAgentProviderProfile({
    profileId: key?.providerProfileId,
    name: key?.providerName,
    model: key?.defaultModel
  })
}

export function buildModelOptionsForKey(key?: Api.AiManage.ApiKeyItem): ApiModelOption[] {
  return buildModelOptions(key, resolveProfileForKey(key))
}

function buildModelOptions(
  key: Api.AiManage.ApiKeyItem | undefined,
  profile: AgentProviderProfile
): ApiModelOption[] {
  const seen = new Set<string>()
  const options: ApiModelOption[] = []
  const push = (value: string | undefined, description?: string) => {
    const model = normalizeModel(value)
    if (!model || seen.has(model)) return
    seen.add(model)
    options.push({
      value: model,
      label: model,
      description,
      contextLength: inferContextLength(profile, model)
    })
  }

  push(key?.defaultModel, '该 Key 的默认模型')
  for (const item of PROFILE_MODEL_OPTIONS[profile.id] || []) {
    push(item.value, item.description)
  }
  push(profile.defaultModel, 'Provider Profile 默认模型')
  if (!options.length) push(AGENT_PROVIDER_PROFILES['generic-openai-compatible'].defaultModel)
  return options
}

function resolveDefaultModel(
  key: Api.AiManage.ApiKeyItem | undefined,
  profile: AgentProviderProfile
): string {
  return normalizeModel(key?.defaultModel) || profile.defaultModel
}

function normalizeModel(value: string | undefined): string {
  return String(value || '').trim()
}

function inferContextLength(profile: AgentProviderProfile, model: string): number {
  return (
    profile.contextLengthByModel.find((item) => item.pattern.test(model))?.tokens ||
    profile.defaultContextLength
  )
}
