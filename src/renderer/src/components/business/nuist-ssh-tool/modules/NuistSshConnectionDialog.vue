<template>
  <ElDialog
    v-model="dialogVisible"
    title="连接配置"
    width="780px"
    align-center
    :close-on-click-modal="false"
    class="ssh-connection-dialog"
    @opened="handleOpened"
  >
    <div class="dialog-body">
      <aside class="connection-list">
        <div class="list-header">
          <span>连接记录</span>
          <ElButton
            text
            size="small"
            :loading="connectionLoading"
            @click="emit('refresh-connections')"
          >
            刷新
          </ElButton>
        </div>

        <ElEmpty
          v-if="!connectionLoading && connections.length === 0"
          description="暂无连接记录"
          :image-size="56"
        />

        <ElScrollbar v-else class="connection-scroll">
          <div v-if="savedConnections.length > 0" class="connection-section">
            <div class="section-label">已保存</div>
            <button
              v-for="item in savedConnections"
              :key="item.id"
              type="button"
              class="connection-item"
              :class="{ active: selectedConnectionId === item.id }"
              @click="emit('select-connection', item)"
            >
              <span class="connection-item-top">
                <span class="connection-name">{{ item.name }}</span>
                <ElTag class="connection-tag" size="small" type="success" effect="plain">
                  已保存
                </ElTag>
              </span>
              <span class="connection-meta">
                <span>{{ item.username }}</span>
                <span class="meta-separator">@</span>
                <span class="connection-host">{{ item.host }}:{{ item.port }}</span>
              </span>
            </button>
          </div>

          <div v-if="historyConnections.length > 0" class="connection-section">
            <div class="section-label">历史</div>
            <button
              v-for="item in historyConnections"
              :key="item.id"
              type="button"
              class="connection-item"
              :class="{ active: selectedConnectionId === item.id }"
              @click="emit('select-connection', item)"
            >
              <span class="connection-item-top">
                <span class="connection-name">{{ item.name }}</span>
                <ElTag class="connection-tag" size="small" effect="plain">历史</ElTag>
              </span>
              <span class="connection-meta">
                <span>{{ item.username }}</span>
                <span class="meta-separator">@</span>
                <span class="connection-host">{{ item.host }}:{{ item.port }}</span>
              </span>
            </button>
          </div>
        </ElScrollbar>
      </aside>

      <ElForm
        ref="formRef"
        :model="form"
        label-position="right"
        label-width="76px"
        class="ssh-connection-form"
        @submit.prevent
      >
        <section class="form-section">
          <div class="form-section-title">
            <span>基础信息</span>
          </div>
          <div class="form-grid">
            <ElFormItem label="连接名称" class="span-2">
              <ElInput v-model="form.name" placeholder="例如：实验室服务器" :disabled="isConnected" />
            </ElFormItem>
            <ElFormItem label="主机地址">
              <ElInput v-model="form.host" placeholder="192.168.1.10" :disabled="isConnected" />
            </ElFormItem>
            <ElFormItem label="端口" class="narrow-form-item">
              <ElInputNumber
                v-model="form.port"
                :min="1"
                :max="65535"
                :controls="false"
                :disabled="isConnected"
              />
            </ElFormItem>
            <ElFormItem label="用户名">
              <ElInput v-model="form.username" placeholder="root" :disabled="isConnected" />
            </ElFormItem>
            <ElFormItem label="超时" class="narrow-form-item">
              <ElInputNumber
                v-model="form.timeout"
                :min="3"
                :max="120"
                :controls="false"
                :disabled="isConnected"
              />
            </ElFormItem>
          </div>
        </section>

        <section class="form-section auth-section">
          <div class="form-section-title">
            <span>认证信息</span>
          </div>
          <div class="auth-fields">
            <ElFormItem label="认证方式">
              <ElSegmented
                :model-value="authType"
                :options="authOptions"
                block
                :disabled="isConnected"
                @update:model-value="handleAuthTypeChange"
              />
            </ElFormItem>

            <ElFormItem v-if="authType === 'password'" label="密码" class="last-form-item">
              <ElInput
                v-model="form.password"
                type="password"
                show-password
                placeholder="输入 SSH 密码"
                :disabled="isConnected"
              />
            </ElFormItem>

            <template v-else>
              <ElFormItem label="私钥内容">
                <ElInput
                  v-model="form.privateKey"
                  type="textarea"
                  :rows="6"
                  resize="vertical"
                  placeholder="粘贴 SSH 私钥内容（以 -----BEGIN 开头）"
                  :disabled="isConnected"
                />
              </ElFormItem>

              <ElFormItem label="私钥口令" class="last-form-item">
                <ElInput
                  v-model="form.passphrase"
                  type="password"
                  show-password
                  placeholder="可选"
                  :disabled="isConnected"
                />
              </ElFormItem>
            </template>
          </div>
        </section>
      </ElForm>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <ElTag class="status-tag" :type="statusTagType" effect="plain">{{ statusText }}</ElTag>
        <div class="footer-actions">
          <ElButton
            :disabled="!selectedConnectionId || connectionLoading"
            @click="emit('delete-connection', selectedConnectionId)"
          >
            删除记录
          </ElButton>
          <ElButton
            :disabled="!selectedConnectionId || connectionLoading"
            @click="emit('save-connection', selectedConnectionId)"
          >
            保存记录
          </ElButton>
          <ElButton :disabled="isConnected || connecting || testing" @click="emit('reset')">
            重置
          </ElButton>
          <ElButton
            type="warning"
            :loading="testing"
            :disabled="isConnected || connecting"
            @click="emit('test')"
          >
            测试连接
          </ElButton>
          <ElButton
            v-if="!isConnected"
            type="primary"
            :loading="connecting"
            :disabled="testing"
            @click="emit('connect')"
          >
            立即连接
          </ElButton>
          <ElButton v-else type="danger" @click="emit('disconnect')">断开</ElButton>
        </div>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import type { FormInstance, TagProps } from 'element-plus'

defineOptions({ name: 'NuistSshConnectionDialog' })

interface SshForm {
  name: string
  host: string
  port: number
  username: string
  password: string
  privateKey: string
  passphrase: string
  timeout: number
}

interface SshConnectionRecord {
  id: string
  name: string
  host: string
  port: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
  timeout: number
  saved: boolean
  createdAt: string
  updatedAt: string
  lastConnectedAt?: string
}

type AuthType = 'password' | 'privateKey'
type SshStatus = 'idle' | 'connecting' | 'connected' | 'error' | 'closed'

interface Props {
  visible: boolean
  form: SshForm
  authType: AuthType
  isConnected: boolean
  connecting: boolean
  testing: boolean
  status: SshStatus
  statusText: string
  connections: SshConnectionRecord[]
  connectionLoading: boolean
  selectedConnectionId: string
}

const props = defineProps<Props>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
  'update:auth-type': [value: AuthType]
  reset: []
  test: []
  connect: []
  disconnect: []
  'refresh-connections': []
  'select-connection': [record: SshConnectionRecord]
  'save-connection': [id: string]
  'delete-connection': [id: string]
}>()

const formRef = ref<FormInstance>()

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const authOptions = [
  { label: '密码认证', value: 'password' },
  { label: '密钥认证', value: 'privateKey' }
]

const savedConnections = computed(() => props.connections.filter((item) => item.saved))
const historyConnections = computed(() => props.connections.filter((item) => !item.saved))

const statusTagType = computed<TagProps['type']>(() => {
  if (props.status === 'connected') return 'success'
  if (props.status === 'connecting') return 'warning'
  if (props.status === 'error') return 'danger'
  if (props.status === 'closed') return 'info'
  return 'info'
})

const handleAuthTypeChange = (value: string | number | boolean) => {
  emit('update:auth-type', value as AuthType)
}

const handleOpened = () => {
  emit('refresh-connections')
  nextTick(() => {
    formRef.value?.clearValidate()
  })
}
</script>

<style scoped lang="scss">
.ssh-connection-form {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;

  :deep(.el-input-number) {
    width: 100%;
  }

  :deep(.el-form-item) {
    margin-bottom: 0;
  }

  :deep(.el-form-item__label) {
    height: var(--el-component-custom-height) !important;
    padding: 0 10px 0 0;
    font-size: 12px;
    line-height: var(--el-component-custom-height) !important;
    color: var(--el-text-color-regular);
  }

  :deep(.el-form-item__content) {
    min-width: 0;
  }

  :deep(.el-input__wrapper),
  :deep(.el-textarea__inner) {
    background: var(--el-fill-color-lighter);
  }

  :deep(.el-segmented) {
    width: 196px;
  }
}

.dialog-body {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 18px;
  align-items: stretch;
}

.connection-list {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
}

.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  padding: 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.connection-scroll {
  flex: 1;
  min-height: 0;

  :deep(.el-scrollbar__wrap) {
    height: 100%;
  }
}

.connection-section {
  padding: 6px;
}

.section-label {
  padding: 4px 6px 5px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.connection-item {
  display: flex;
  flex-direction: column;
  width: 100%;
  gap: 3px;
  padding: 7px 8px;
  margin-bottom: 3px;
  text-align: left;
  cursor: pointer;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 6px;
  transition:
    background 0.15s,
    border-color 0.15s;

  &:hover {
    background: var(--el-bg-color);
    border-color: var(--el-border-color-lighter);
  }

  &.active {
    background: var(--el-color-primary-light-9);
    border-color: var(--el-color-primary-light-5);
  }
}

.connection-item-top {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 6px;
}

.connection-tag {
  flex-shrink: 0;

  :deep(.el-tag__content) {
    line-height: 1;
  }
}

.connection-name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.connection-meta {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 1px;
  overflow: hidden;
  font-size: 12px;
  line-height: 16px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.meta-separator {
  color: var(--el-text-color-placeholder);
}

.connection-host {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.form-section {
  padding: 14px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
}

.form-section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--el-text-color-primary);

  &::after {
    flex: 1;
    height: 1px;
    content: '';
    background: var(--el-border-color-lighter);
  }
}

.form-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 148px;
  gap: 12px 14px;
}

.span-2 {
  grid-column: 1 / -1;
}

.auth-section {
  padding-bottom: 18px;
}

.auth-fields {
  display: grid;
  gap: 16px;

  :deep(.el-segmented) {
    width: 210px;
  }
}

.narrow-form-item :deep(.el-form-item__label) {
  width: 50px !important;
}

.last-form-item {
  margin-bottom: 0;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.status-tag {
  flex-shrink: 0;
}

.footer-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
