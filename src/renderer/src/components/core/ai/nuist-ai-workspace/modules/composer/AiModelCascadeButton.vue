<template>
  <div class="ai-model-menu">
    <NuistActionButton
      class="ai-model-menu-trigger"
      icon="ri:equalizer-line"
      :text="triggerLabel"
      :bordered="true"
      :size="26"
      :icon-size="13"
      shape="rounded"
      :radius="8"
      @click="showMenu"
    />
    <Teleport to="body">
      <NuistMenuRight
        ref="menuRef"
        class="ai-model-menu-popup"
        :menu-items="menuItems"
        :menu-width="132"
        :submenu-width="188"
        :border-radius="10"
        :item-height="30"
        @select="handleMenuSelect"
      />
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import NuistActionButton from '@/components/core/widget/nuist-action-button/index.vue'
import NuistMenuRight, {
  type MenuItemType
} from '@/components/core/others/nuist-menu-right/index.vue'
import { buildModelOptionsForKey } from '../../composables/core/useApiKeys'
import type { ReasoningEffort } from '@/store/modules/aiSettings'

defineOptions({ name: 'AiModelCascadeButton' })

interface ReasoningOption {
  value: ReasoningEffort
  label: string
}

type ModelMenuItem = MenuItemType & {
  group?: 'key' | 'model' | 'reasoning'
  value?: string
}

const props = defineProps<{
  keys: Api.AiManage.ApiKeyItem[]
  selectedKeyId: string
  selectedModel: string
  reasoningOptions: ReasoningOption[]
  reasoningEffort: ReasoningEffort
}>()

const emit = defineEmits<{
  'select-key': [id: string]
  'select-model': [model: string]
  'select-reasoning': [level: ReasoningEffort]
}>()

const menuRef = ref<{ show: (event: MouseEvent) => void; hide: () => void } | null>(null)

const currentKey = computed(() => props.keys.find((key) => key.id === props.selectedKeyId))

const currentKeyLabel = computed(() => (currentKey.value ? keyLabel(currentKey.value) : '选择Key'))

const triggerLabel = computed(() => {
  const model = props.selectedModel || '选择模型'
  return `${currentKeyLabel.value} / ${model} / ${props.reasoningEffort}`
})

const menuItems = computed<ModelMenuItem[]>(() => {
  if (!props.keys.length) {
    return [{ key: 'key-empty', label: '暂无 Key', disabled: true, icon: 'ri:key-2-line' }]
  }
  return props.keys.map((key) => {
    const models = buildModelOptionsForKey(key)
    return {
      key: `key:${key.id}`,
      label: keyLabel(key),
      icon: key.id === props.selectedKeyId ? 'ri:check-line' : keyIcon(key),
      children: models.length
        ? models.map((model) => ({
            key: `model:${key.id}:${model.value}`,
            label: model.label,
            icon:
              key.id === props.selectedKeyId && model.value === props.selectedModel
                ? 'ri:check-line'
                : 'ri:cpu-line',
            children: props.reasoningOptions.map((item) => ({
              key: `reasoning:${key.id}:${model.value}:${item.value}`,
              group: 'reasoning',
              keyId: key.id,
              model: model.value,
              value: item.value,
              label: item.label,
              icon:
                key.id === props.selectedKeyId &&
                model.value === props.selectedModel &&
                item.value === props.reasoningEffort
                  ? 'ri:check-line'
                  : 'ri:sparkling-2-line'
            }))
          }))
        : [{ key: `model-empty:${key.id}`, label: '暂无模型', disabled: true }]
    }
  })
})

function showMenu(event: MouseEvent) {
  menuRef.value?.show(event)
}

function handleMenuSelect(item: ModelMenuItem) {
  if (!item.value || item.disabled || item.group !== 'reasoning') return
  if (item.keyId) emit('select-key', item.keyId)
  if (item.model) emit('select-model', item.model)
  emit('select-reasoning', item.value as ReasoningEffort)
}

function keyLabel(key: Api.AiManage.ApiKeyItem): string {
  return key.displayName || key.providerName || key.defaultModel || '未命名Key'
}

function keyIcon(key: Api.AiManage.ApiKeyItem): string {
  return key.providerName === 'OpenAI' ? 'ri:openai-line' : 'ri:key-2-line'
}
</script>

<style scoped lang="scss">
.ai-model-menu {
  display: inline-flex;
  align-items: center;
  height: 26px;
}

.ai-model-menu-trigger {
  color: var(--nuist-gray-500);

  :deep(.nuist-svg-icon) {
    color: var(--nuist-gray-500);
  }

  :deep(.btn-text) {
    max-width: min(260px, 32vw);
    overflow: hidden;
    color: var(--nuist-gray-500);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.ai-model-menu-popup {
  :deep(.menu-item),
  :deep(.menu-label),
  :deep(.menu-icon) {
    color: var(--nuist-gray-500);
  }

  :deep(.submenu-arrow) {
    color: var(--nuist-gray-400);
  }
}
</style>
