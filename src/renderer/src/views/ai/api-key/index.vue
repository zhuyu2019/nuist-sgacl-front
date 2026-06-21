<template>
  <div class="api-key-page nuist-full-height">
    <ElRow :gutter="12" class="flex-1 min-h-0">
      <ElCol :span="8" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader
            :loading="providerLoading"
            v-model:columns="providerColumnChecks"
            layout="refresh,size,columns,settings"
            @refresh="loadProviders"
          >
            <template #left>
              <ElButton @click="showProviderDialog('add')" v-ripple>新增供应商</ElButton>
            </template>
          </NuistTableHeader>

          <NuistTable
            row-key="id"
            :loading="providerLoading"
            :columns="providerColumns"
            :data="providerList"
            :stripe="false"
            highlight-current-row
            @current-change="handleProviderSelect"
          />
        </ElCard>
      </ElCol>

      <ElCol :span="16" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader
            v-model:columns="keyColumnChecks"
            :loading="keyLoading"
            layout="refresh,size,columns"
            @refresh="loadApiKeys"
          >
            <template #left>
              <ElButton
                type="primary"
                :disabled="!currentProviderId"
                v-ripple
                @click="showKeyDialog('add')"
              >
                新增 API Key
              </ElButton>
            </template>
          </NuistTableHeader>

          <ElEmpty v-if="!currentProviderId" description="请先选择左侧 AI 供应商" />
          <NuistTable
            v-else
            row-key="id"
            :loading="keyLoading"
            :columns="keyColumns"
            :data="keyList"
            :stripe="false"
          />
        </ElCard>
      </ElCol>
    </ElRow>

    <ProviderDialog
      v-model:visible="providerDialogVisible"
      :type="providerDialogType"
      :row-data="currentProviderRow"
      @success="handleProviderSuccess"
    />

    <ApiKeyDialog
      v-model:visible="keyDialogVisible"
      :type="keyDialogType"
      :row-data="currentKeyRow as ApiKeyItem"
      :provider-id="currentProviderId"
      @success="handleKeySuccess"
    />
  </div>
</template>

<script setup lang="ts">
import { useTableColumns } from '@/hooks/core/useTableColumns'
import {
  fetchGetProviderList,
  fetchDeleteProvider,
  fetchGetApiKeyList,
  fetchDeleteApiKey,
  fetchSetDefaultApiKey
} from '@/api/ai-chat'
import { ElTag, ElMessageBox, ElMessage } from 'element-plus'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import ProviderDialog from './modules/provider-dialog.vue'
import ApiKeyDialog from './modules/api-key-dialog.vue'
import type { VNode } from 'vue'

defineOptions({ name: 'AiApiKey' })

type ProviderItem = Api.AiManage.ProviderItem
type ApiKeyItem = Api.AiManage.ApiKeyItem

const providerLoading = ref(false)
const providerList = ref<ProviderItem[]>([])
const currentProviderId = ref<string>('')
const currentProviderName = ref<string>('')

const keyLoading = ref(false)
const keyList = ref<ApiKeyItem[]>([])

const loadProviders = async () => {
  providerLoading.value = true
  try {
    const res = await fetchGetProviderList()
    providerList.value = res.records || []
  } catch (error) {
    console.error('获取供应商列表失败:', error)
  } finally {
    providerLoading.value = false
  }
}

const loadApiKeys = async () => {
  if (!currentProviderId.value) return
  keyLoading.value = true
  try {
    const res = await fetchGetApiKeyList({
      current: 1,
      size: 100,
      providerId: currentProviderId.value
    })
    keyList.value = res.records || []
  } catch (error) {
    console.error('获取API Key列表失败:', error)
  } finally {
    keyLoading.value = false
  }
}

const handleProviderSelect = (row: ProviderItem) => {
  if (row) {
    currentProviderId.value = row.id
    currentProviderName.value = row.displayName || row.name
    loadApiKeys()
  }
}

const { columns: providerColumns, columnChecks: providerColumnChecks } = useTableColumns(() => [
  {
    prop: 'displayName',
    label: '供应商名称',
    minWidth: 120,
    align: 'center',
    formatter: (row: ProviderItem) => row.displayName || row.name
  },
  {
    prop: 'isActive',
    label: '状态',
    width: 80,
    align: 'center',
    formatter: (row: ProviderItem) => {
      return row.isActive === 1
        ? h(ElTag, { type: 'success' }, () => '启用')
        : h(ElTag, { type: 'info' }, () => '禁用')
    }
  },
  {
    prop: 'operation',
    label: '操作',
    width: 100,
    align: 'center',
    fixed: 'right',
    formatter: (row: ProviderItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => showProviderDialog('edit', row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteProvider(row)
        })
      ])
    }
  }
])

const { columns: keyColumns, columnChecks: keyColumnChecks } = useTableColumns(() => [
  {
    prop: 'displayName',
    label: '显示名称',
    minWidth: 140,
    align: 'center',
    formatter: (row: ApiKeyItem) => row.displayName || row.defaultModel || '-'
  },
  {
    prop: 'maskedApiKey',
    label: 'Key',
    minWidth: 140,
    align: 'center',
    formatter: (row: ApiKeyItem) => row.maskedApiKey || '-'
  },
  {
    prop: 'defaultModel',
    label: '默认模型',
    minWidth: 160,
    align: 'center',
    formatter: (row: ApiKeyItem) => row.defaultModel || '-'
  },
  {
    prop: 'isDefaultKey',
    label: '默认状态',
    width: 110,
    align: 'center',
    formatter: (row: ApiKeyItem) => {
      return row.isDefaultKey === 1
        ? h(ElTag, { type: 'success' }, () => '默认')
        : h(ElTag, { type: 'info' }, () => '备用')
    }
  },
  {
    prop: 'createdAt',
    label: '创建时间',
    minWidth: 160,
    align: 'center',
    formatter: (row: ApiKeyItem) => row.createdAt || '-'
  },
  {
    prop: 'operation',
    label: '操作',
    width: 180,
    align: 'center',
    fixed: 'right',
    formatter: (row: ApiKeyItem) => {
      const buttons: VNode[] = []

      buttons.push(
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => showKeyDialog('edit', row)
        })
      )

      if (row.isDefaultKey !== 1) {
        buttons.push(
          h(NuistButtonTable, {
            type: 'setDefault',
            onClick: () => handleSetDefault(row)
          })
        )
      }

      buttons.push(
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteKey(row)
        })
      )

      return h('div', { class: 'flex justify-center gap-1' }, buttons)
    }
  }
])

const providerDialogVisible = ref(false)
const providerDialogType = ref<'add' | 'edit'>('add')
const currentProviderRow = ref<ProviderItem>()

const showProviderDialog = (type: 'add' | 'edit', row?: ProviderItem) => {
  providerDialogType.value = type
  currentProviderRow.value = row
  providerDialogVisible.value = true
}

const handleProviderSuccess = () => {
  loadProviders()
}

const handleDeleteProvider = async (row: ProviderItem) => {
  try {
    await ElMessageBox.confirm(`确定删除供应商 "${row.displayName || row.name}" 吗？`, '提示', {
      type: 'warning'
    })
    await fetchDeleteProvider(row.id)
    ElMessage.success('删除成功')
    if (currentProviderId.value === row.id) {
      currentProviderId.value = ''
      keyList.value = []
    }
    loadProviders()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const keyDialogVisible = ref(false)
const keyDialogType = ref<'add' | 'edit'>('add')
const currentKeyRow = ref<Partial<ApiKeyItem>>({})

const showKeyDialog = (type: 'add' | 'edit', row?: ApiKeyItem) => {
  keyDialogType.value = type
  currentKeyRow.value = row || {}
  keyDialogVisible.value = true
}

const handleKeySuccess = () => {
  loadApiKeys()
}

const handleDeleteKey = async (row: ApiKeyItem) => {
  try {
    await ElMessageBox.confirm('确定删除该 API Key 吗？', '提示', { type: 'warning' })
    await fetchDeleteApiKey(row.id)
    ElMessage.success('删除成功')
    loadApiKeys()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const handleSetDefault = async (row: ApiKeyItem) => {
  try {
    await fetchSetDefaultApiKey(row.id)
    ElMessage.success('已设为默认')
    loadApiKeys()
  } catch (error) {
    console.error('设置默认失败:', error)
  }
}

onMounted(() => {
  loadProviders()
})
</script>

<style scoped lang="scss">
.api-key-page {
  display: flex;
  flex-direction: column;

  :deep(.el-row) {
    flex: 1;
    min-height: 0;
  }

  :deep(.el-card__body) {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
}
</style>
