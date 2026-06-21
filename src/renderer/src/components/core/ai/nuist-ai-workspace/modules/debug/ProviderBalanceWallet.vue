<template>
  <div class="provider-balance-wallet">
    <div class="wallet-main">
      <NuistSvgIcon icon="ri:wallet-3-line" :size="14" />
      <div class="wallet-content">
        <div class="wallet-title">
          <span>{{ title }}</span>
          <ElTag
            v-if="balance?.isAvailable !== undefined"
            class="wallet-status-tag"
            size="small"
            effect="light"
            :type="statusType"
          >
            {{ balance.isAvailable ? '可用' : '不可用' }}
          </ElTag>
        </div>
        <div class="wallet-meta">{{ metaText }}</div>
      </div>
    </div>
    <ElButton
      class="wallet-refresh"
      size="small"
      text
      :loading="loading"
      :disabled="loading"
      @click="loadBalance"
    >
      刷新
    </ElButton>
  </div>

  <div v-if="primaryBalance" class="wallet-balance-grid">
    <div>
      <span>总余额</span>
      <strong>{{ formatAmount(primaryBalance.totalBalance) }}</strong>
      <small>{{ primaryBalance.currency || '-' }}</small>
    </div>
    <div>
      <span>赠金</span>
      <strong>{{ formatAmount(primaryBalance.grantedBalance) }}</strong>
      <small>{{ primaryBalance.currency || '-' }}</small>
    </div>
    <div>
      <span>充值</span>
      <strong>{{ formatAmount(primaryBalance.toppedUpBalance) }}</strong>
      <small>{{ primaryBalance.currency || '-' }}</small>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAiSettingsStore } from '@/store/modules/aiSettings'

type ProviderBalanceItem = {
  currency: string
  totalBalance: string
  grantedBalance: string
  toppedUpBalance: string
}

type ProviderBalanceInfo = {
  providerName: string
  configured: boolean
  supported: boolean
  isAvailable?: boolean
  balances: ProviderBalanceItem[]
  checkedAt?: string
  error?: string
}

defineOptions({ name: 'ProviderBalanceWallet' })

const aiSettings = useAiSettingsStore()
const loading = ref(false)
const balance = ref<ProviderBalanceInfo | null>(null)
const activeApiKeyId = computed(() => aiSettings.activeApiKeyId)
let balanceRequestSeq = 0

const primaryBalance = computed(() => balance.value?.balances?.[0] || null)
const statusType = computed<'success' | 'danger'>(() => (balance.value?.isAvailable ? 'success' : 'danger'))
const title = computed(() => {
  const providerName = balance.value?.providerName || '模型供应商'
  if (!balance.value?.configured) return '余额查询'
  return `${providerName} 余额`
})
const metaText = computed(() => {
  if (loading.value) return '正在查询余额...'
  if (!balance.value) return '点击刷新查询余额'
  if (!balance.value.configured) return balance.value.error || '未配置默认 API Key'
  if (!balance.value.supported) return balance.value.error || '当前供应商未提供余额接口'
  if (balance.value.error) return balance.value.error
  if (!primaryBalance.value) return '暂无余额数据'
  return balance.value.checkedAt ? `更新于 ${formatTime(balance.value.checkedAt)}` : '余额已更新'
})

const loadBalance = async () => {
  if (!window.api?.agentProviderBalance) return
  const seq = ++balanceRequestSeq
  loading.value = true
  try {
    const result = await window.api.agentProviderBalance(activeApiKeyId.value || undefined)
    if (seq === balanceRequestSeq) balance.value = result
  } catch (error) {
    if (seq === balanceRequestSeq) {
      balance.value = {
        providerName: '',
        configured: false,
        supported: false,
        balances: [],
        error: error instanceof Error ? error.message : String(error)
      }
    }
  } finally {
    if (seq === balanceRequestSeq) loading.value = false
  }
}

const formatAmount = (amount: string) => {
  const num = Number(amount)
  return Number.isFinite(num) ? num.toFixed(2) : amount || '0.00'
}

const formatTime = (value: string) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  })
}

watch(activeApiKeyId, () => {
  void loadBalance()
})

onMounted(() => {
  void loadBalance()
})
</script>

<style scoped lang="scss">
.provider-balance-wallet {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}

.wallet-main {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;

  svg {
    flex: 0 0 auto;
    margin-top: 1px;
    color: color-mix(in srgb, var(--el-color-success) 72%, var(--el-text-color-secondary));
  }
}

.wallet-content {
  min-width: 0;
}

.wallet-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;

  span {
    overflow: hidden;
    color: var(--el-text-color-primary);
    font-size: 10.5px;
    font-weight: 720;
    letter-spacing: 0.01em;
    line-height: 15px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .wallet-status-tag {
    height: 20px;
    padding: 0 7px;
    border-radius: 4px;
    font-size: 10px;
    font-weight: 500;
    line-height: 18px;
  }
}

.wallet-meta {
  overflow: hidden;
  max-width: 174px;
  margin-top: 3px;
  color: var(--el-text-color-placeholder);
  font-size: 10px;
  font-weight: 500;
  line-height: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wallet-refresh {
  flex: 0 0 auto;
  min-height: 18px;
  padding: 0 2px;
  color: color-mix(in srgb, var(--el-color-primary) 72%, var(--el-text-color-secondary));
  font-size: 10px;
  font-weight: 560;
}

.wallet-balance-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  margin-top: 10px;

  div {
    min-width: 0;
    padding: 7px 5px 6px;
    border: 1px solid color-mix(in srgb, var(--el-color-success-light-7) 58%, transparent);
    border-radius: 7px;
    background:
      linear-gradient(
        180deg,
        color-mix(in srgb, var(--el-color-success-light-9) 86%, var(--el-bg-color)),
        color-mix(in srgb, var(--el-color-success-light-9) 58%, var(--el-bg-color))
      );
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
    text-align: center;
  }

  span,
  strong,
  small {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    color: color-mix(in srgb, var(--el-color-success) 58%, var(--el-text-color-secondary));
    font-size: 10px;
    font-weight: 560;
    line-height: 14px;
  }

  strong {
    margin-top: 2px;
    color: color-mix(in srgb, var(--el-color-success) 74%, var(--el-text-color-primary));
    font-size: 12px;
    font-weight: 780;
    font-variant-numeric: tabular-nums;
    line-height: 15px;
  }

  small {
    margin-top: 1px;
    color: color-mix(in srgb, var(--el-color-success) 50%, var(--el-text-color-placeholder));
    font-size: 9px;
    font-weight: 650;
    line-height: 11px;
  }
}
</style>
