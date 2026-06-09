<template>
  <section class="settings-section">
    <div class="section-title-row">
      <div>
        <h3>生成参数</h3>
        <p>保留常用参数，深度思考在本地版本中默认开启。</p>
      </div>
    </div>

    <div class="setting-row">
      <div class="setting-label">
        <span>深度思考</span>
        <small>固定开启</small>
      </div>
      <ElTag type="primary" effect="light">开启</ElTag>
    </div>

    <div class="setting-row">
      <div class="setting-label">
        <span>温度</span>
        <small>{{ temperature.toFixed(1) }}</small>
      </div>
      <ElSlider
        :model-value="temperature"
        :min="0"
        :max="2"
        :step="0.1"
        @update:model-value="emitTemperature"
      />
    </div>

    <div class="setting-row">
      <div class="setting-label">
        <span>历史轮数</span>
        <small>0 表示全部</small>
      </div>
      <ElInputNumber
        :model-value="maxHistoryRounds"
        :min="0"
        :max="50"
        :step="1"
        placeholder="0"
        @update:model-value="emitMaxHistoryRounds"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
defineOptions({ name: 'GenerationSettingsSection' })

defineProps<{
  temperature: number
  maxHistoryRounds: number
}>()

const emit = defineEmits<{
  'update:temperature': [value: number]
  'update:maxHistoryRounds': [value: number]
}>()

function emitTemperature(value: number | number[]) {
  emit('update:temperature', Array.isArray(value) ? value[0] : value)
}

function emitMaxHistoryRounds(value: number | undefined) {
  emit('update:maxHistoryRounds', value ?? 0)
}
</script>

<style scoped lang="scss">
.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.section-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}

.setting-row {
  display: grid;
  grid-template-columns: 128px 1fr;
  gap: 14px;
  align-items: center;
  padding: 11px 0;
  border-bottom: 1px solid var(--el-border-color-lighter);

  &:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
}

.setting-label {
  span,
  small {
    display: block;
  }

  span {
    font-size: 13px;
    font-weight: 600;
    color: var(--el-text-color-primary);
  }

  small {
    margin-top: 3px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}
</style>
