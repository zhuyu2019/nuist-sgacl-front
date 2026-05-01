<template>
  <div class="api-key-page nuist-full-height">
    <ApiKeySearch v-model="searchForm" @search="handleSearch" @reset="resetSearchParams" />

    <ElCard class="nuist-table-card">
      <NuistTableHeader v-model:columns="columnChecks" :loading="loading" @refresh="refreshData">
        <template #left>
          <ElSpace wrap>
            <ElButton type="primary" v-ripple @click="showDialog('add')">新增 API Key</ElButton>
          </ElSpace>
        </template>
      </NuistTableHeader>

      <NuistTable
        :loading="loading"
        :data="data"
        :columns="columns"
        :pagination="pagination"
        @pagination:size-change="handleSizeChange"
        @pagination:current-change="handleCurrentChange"
      />

      <ApiKeyDialog
        v-model:visible="dialogVisible"
        :type="dialogType"
        :row-data="currentRow as ApiKeyItem"
        @success="handleSuccess"
      />
    </ElCard>
  </div>
</template>

<script setup lang="ts">
import { useTable } from '@/hooks/core/useTable'
import {
  fetchGetApiKeyList,
  fetchDeleteApiKey,
  fetchSetDefaultApiKey
} from '@/api/ai-chat'
import { ElTag, ElMessageBox, ElMessage } from 'element-plus'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import ApiKeySearch from './modules/api-key-search.vue'
import ApiKeyDialog from './modules/api-key-dialog.vue'
import { DialogType } from '@/types'
import type { VNode } from 'vue'

defineOptions({ name: 'AiApiKey' })

type ApiKeyItem = Api.AiManage.ApiKeyItem

const dialogType = ref<DialogType>('add')
const dialogVisible = ref(false)
const currentRow = ref<Partial<ApiKeyItem>>({})

const searchForm = ref<Api.AiManage.ApiKeySearchParams>({
  current: 1,
  size: 20,
  providerId: undefined,
  model: undefined,
  isDefault: undefined
})

const {
  columns,
  columnChecks,
  data,
  loading,
  pagination,
  getData,
  replaceSearchParams,
  resetSearchParams,
  handleSizeChange,
  handleCurrentChange,
  refreshData
} = useTable({
  core: {
    apiFn: fetchGetApiKeyList,
    apiParams: searchForm.value,
    columnsFactory: () => [
      { type: 'index', width: 60, label: '序号', align: 'center' },
      {
        prop: 'providerName',
        label: 'AI提供商',
        minWidth: 120,
        align: 'center'
      },
      {
        prop: 'model',
        label: '模型',
        minWidth: 140,
        align: 'center',
        formatter: (row: ApiKeyItem) => row.model || '-'
      },
      {
        prop: 'isDefault',
        label: '状态',
        width: 100,
        align: 'center',
        formatter: (row: ApiKeyItem) => {
          return row.isDefault === 1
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
          
          if (row.isDefault !== 1) {
            buttons.push(
              h(NuistButtonTable, {
                type: 'edit',
                title: '编辑',
                onClick: () => showDialog('edit', row)
              })
            )
            buttons.push(
              h(NuistButtonTable, {
                type: 'setDefault',
                title: '设为默认',
                onClick: () => handleSetDefault(row)
              })
            )
          }
          
          buttons.push(
            h(NuistButtonTable, {
              type: 'delete',
              onClick: () => handleDelete(row)
            })
          )
          
          return h('div', { class: 'flex justify-center gap-1' }, buttons)
        }
      }
    ]
  }
})

const handleSearch = (params: Api.AiManage.ApiKeySearchParams) => {
  replaceSearchParams(params)
  getData()
}

const showDialog = (type: DialogType, row?: ApiKeyItem) => {
  dialogType.value = type
  currentRow.value = row || {}
  dialogVisible.value = true
}

const handleSuccess = () => {
  dialogVisible.value = false
  currentRow.value = {}
  getData()
}

const handleDelete = async (row: ApiKeyItem) => {
  try {
    await ElMessageBox.confirm('确定删除该API Key吗？', '提示', { type: 'warning' })
    await fetchDeleteApiKey(row.id)
    ElMessage.success('删除成功')
    getData()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const handleSetDefault = async (row: ApiKeyItem) => {
  try {
    await fetchSetDefaultApiKey(row.id)
    ElMessage.success('已设为默认')
    getData()
  } catch (error) {
    console.error('设置默认失败:', error)
  }
}
</script>
