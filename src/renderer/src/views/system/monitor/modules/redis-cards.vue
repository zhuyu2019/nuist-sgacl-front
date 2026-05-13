<template>
  <!-- Loading State: 6 skeleton cards in 3-column grid -->
  <div v-if="loading" class="grid grid-cols-3 gap-4">
    <ElSkeleton v-for="i in 6" :key="i" animated :rows="4" />
  </div>
  <div v-else-if="!redisData?.connected">
    <ElRow :gutter="12">
      <ElCol :span="24">
        <div class="nuist-card p-8">
          <div class="flex-cc flex-col py-8 text-g-400">
            <NuistSvgIcon icon="ri:database-off-line" class="text-4xl mb-3" />
            <span>Redis 服务离线</span>
          </div>
        </div>
      </ElCol>
    </ElRow>
  </div>
  <div v-else>
    <div class="nuist-card h-100 p-5 mb-5 max-sm:mb-4">
      <div class="nuist-card-header">
        <div class="title">
          <h4>Redis 详情</h4>
          <p>版本 {{ redisData.server_version || '-' }} · 运行 {{ redisData.uptime_days || 0 }} 天 · 总 {{ redisData.total_keys || 0 }} Key</p>
        </div>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
        <!-- 基础信息 -->
        <div>
          <div class="text-xs font-bold mb-2 text-g-700 uppercase tracking-wider">基础信息</div>
          <div class="space-y-1.5 text-sm">
            <div class="flex justify-between"><span class="text-g-500">版本</span><span>{{ redisData.server_version || '-' }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">运行时长</span><span>{{ redisData.uptime_days || 0 }} 天</span></div>
            <div class="flex justify-between"><span class="text-g-500">总 Key 数</span><span>{{ redisData.total_keys || 0 }}</span></div>
          </div>
        </div>
        <!-- 内存详情 -->
        <div>
          <div class="text-xs font-bold mb-2 text-g-700 uppercase tracking-wider">内存详情</div>
          <div class="space-y-1.5 text-sm">
            <div class="flex justify-between"><span class="text-g-500">已用内存</span><span>{{ redisData.memory?.used_memory || '-' }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">RSS</span><span>{{ redisData.memory?.used_memory_rss || '-' }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">峰值</span><span>{{ redisData.memory?.peak_memory || '-' }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">碎片率</span><span :class="fragRatioClass">{{ redisData.memory?.mem_fragmentation_ratio || '-' }}</span></div>
          </div>
        </div>
        <!-- 连接客户端 -->
        <div>
          <div class="text-xs font-bold mb-2 text-g-700 uppercase tracking-wider">连接客户端</div>
          <div class="space-y-1.5 text-sm">
            <div class="flex justify-between"><span class="text-g-500">活跃连接</span><span class="text-success">{{ redisData.clients?.connected_clients || 0 }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">阻塞连接</span><span :class="redisData.clients?.blocked_clients > 0 ? 'text-danger' : ''">{{ redisData.clients?.blocked_clients || 0 }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">最大连接</span><span>{{ redisData.clients?.maxclients || '-' }}</span></div>
          </div>
        </div>
        <!-- 键空间统计 -->
        <div>
          <div class="text-xs font-bold mb-2 text-g-700 uppercase tracking-wider">键空间统计</div>
          <div class="space-y-1.5 text-sm">
            <div v-for="ks in redisData.keyspace" :key="ks.db" class="flex justify-between">
              <span class="text-g-500">{{ ks.db }}</span>
              <span>{{ ks.keys }} keys / {{ ks.expires }} expired</span>
            </div>
            <div v-if="!redisData.keyspace?.length" class="text-g-400 text-center py-1">无数据</div>
          </div>
        </div>
        <!-- 持久化状态 -->
        <div>
          <div class="text-xs font-bold mb-2 text-g-700 uppercase tracking-wider">持久化状态</div>
          <div class="space-y-1.5 text-sm">
            <div class="flex justify-between"><span class="text-g-500">RDB 上次保存</span><span>{{ formatTimestamp(redisData.persistence?.rdb_last_save_time) }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">变更次数</span><span>{{ redisData.persistence?.rdb_changes_since_last || 0 }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">AOF</span><ElTag :type="redisData.persistence?.aof_enabled ? 'success' : 'info'" size="small">{{ redisData.persistence?.aof_enabled ? '已启用' : '未启用' }}</ElTag></div>
          </div>
        </div>
        <!-- 命令统计 -->
        <div>
          <div class="text-xs font-bold mb-2 text-g-700 uppercase tracking-wider">命令统计</div>
          <div class="space-y-1.5 text-sm">
            <div class="flex justify-between"><span class="text-g-500">总命令数</span><span>{{ formatNumber(redisData.stats?.total_commands_processed) }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">ops/sec</span><span>{{ redisData.stats?.ops_per_sec || 0 }}</span></div>
            <div class="flex justify-between"><span class="text-g-500">命中率</span><span :class="hitRateClass">{{ redisData.stats?.hit_rate != null ? redisData.stats.hit_rate.toFixed(1) : '-' }}%</span></div>
          </div>
        </div>
        <!-- 慢查询日志 -->
        <div>
          <div class="text-xs font-bold mb-2 text-g-700 uppercase tracking-wider">慢查询日志</div>
          <div v-if="redisData.slowlog?.length" class="text-xs space-y-1 max-h-24 overflow-y-auto">
            <div v-for="log in redisData.slowlog.slice(0, 5)" :key="log.id" class="flex justify-between py-1 border-b border-g-200 last:border-0">
              <span class="truncate max-w-[60%]">{{ log.command }}</span>
              <span class="text-warning">{{ (log.duration / 1000).toFixed(1) }}ms</span>
            </div>
          </div>
          <div v-else class="text-g-400 text-sm">无慢查询</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
defineOptions({ name: 'RedisCards' })

const props = withDefaults(defineProps<{
  redisData: any | null
  loading?: boolean
}>(), {
  redisData: null,
  loading: false
})

// 碎片率颜色
const fragRatioClass = computed(() => {
  if (!props.redisData?.memory?.mem_fragmentation_ratio) return ''
  const ratio = props.redisData.memory.mem_fragmentation_ratio
  if (ratio > 5) return 'text-danger font-medium'
  if (ratio > 2) return 'text-warning'
  return 'text-success'
})

// 命中率颜色
const hitRateClass = computed(() => {
  if (props.redisData?.stats?.hit_rate == null) return ''
  const rate = props.redisData.stats.hit_rate
  if (rate < 50) return 'text-danger font-medium'
  if (rate < 80) return 'text-warning'
  return 'text-success'
})

function formatTimestamp(ts: number) {
  if (!ts) return '-'
  return new Date(ts * 1000).toLocaleString()
}

function formatNumber(n: number) {
  if (n == null) return '0'
  return n.toLocaleString()
}
</script>
