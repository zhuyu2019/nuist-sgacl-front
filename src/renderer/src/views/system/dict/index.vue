<!-- 字典管理页面 -->
<template>
  <div class="dict-page nuist-full-height">
    <!-- 查询区域 -->
    <DictSearch v-model="searchForm" @search="handleSearch" @reset="resetSearch" />

    <ElRow :gutter="12" class="flex-1 min-h-0 mt-3">
      <!-- 左侧：字典类型 -->
      <ElCol :span="10" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader
            :loading="typeLoading"
            layout="refresh,size,fullscreen,columns,settings"
            @refresh="loadDictTypes"
          >
            <template #left>
              <ElSpace wrap>
                <ElButton @click="showTypeDialog('add')" v-ripple>新增类型</ElButton>
              </ElSpace>
            </template>
          </NuistTableHeader>

          <NuistTable
            row-key="id"
            :loading="typeLoading"
            :columns="typeColumns"
            :data="typeList"
            :stripe="false"
            highlight-current-row
            @current-change="handleTypeSelect"
          />
        </ElCard>
      </ElCol>

      <!-- 右侧：字典数据 -->
      <ElCol :span="14" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader :loading="dataLoading" layout="refresh" @refresh="loadDictData">
            <template #left>
              <ElSpace wrap>
                <ElButton @click="showDataDialog('add')" :disabled="!currentTypeId" v-ripple
                  >新增数据</ElButton
                >
              </ElSpace>
            </template>
          </NuistTableHeader>

          <ElEmpty v-if="!currentTypeId" description="请先选择左侧字典类型" />
          <NuistTable
            v-else
            row-key="id"
            :loading="dataLoading"
            :columns="dataColumns"
            :data="dataList"
            :stripe="false"
          />
        </ElCard>
      </ElCol>
    </ElRow>

    <!-- 字典类型弹窗 -->
    <DictTypeDialog
      v-model="typeDialogVisible"
      :type="typeDialogType"
      :row-data="currentTypeRow"
      @success="handleTypeSuccess"
    />

    <!-- 字典数据弹窗 -->
    <DictDataDialog
      v-model="dataDialogVisible"
      :type="dataDialogType"
      :row-data="currentDataRow"
      :current-type-id="currentTypeId"
      @success="handleDataSuccess"
    />
  </div>
</template>

<script setup lang="ts">
import { useTableColumns } from '@/hooks/core/useTableColumns'
import DictSearch from './modules/dict-search.vue'
import DictTypeDialog from './modules/dict-type-dialog.vue'
import DictDataDialog from './modules/dict-data-dialog.vue'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import {
  fetchGetDictTypeList,
  fetchDeleteDictType,
  fetchGetDictDataList,
  fetchDeleteDictData
} from '@/api/system-manage'
import { ElTag, ElMessageBox, ElMessage } from 'element-plus'

defineOptions({ name: 'Dict' })

type DictTypeItem = Api.SystemManage.DictTypeListItem
type DictDataItem = Api.SystemManage.DictDataListItem

// 搜索
const searchForm = reactive<Api.SystemManage.DictTypeSearchParams>({
  current: 1,
  size: 10,
  dictName: undefined,
  dictType: undefined,
  status: undefined
})

// 字典类型
const typeLoading = ref(false)
const typeList = ref<DictTypeItem[]>([])
const currentTypeId = ref<string>('')
const currentTypeName = ref<string>('')

// 字典数据
const dataLoading = ref(false)
const dataList = ref<DictDataItem[]>([])

// 加载字典类型
const loadDictTypes = async () => {
  typeLoading.value = true
  try {
    const res = await fetchGetDictTypeList({ ...searchForm })
    typeList.value = res.records || []
  } catch (error) {
    console.error('获取字典类型失败:', error)
  } finally {
    typeLoading.value = false
  }
}

// 加载字典数据
const loadDictData = async () => {
  if (!currentTypeId.value) return
  dataLoading.value = true
  try {
    const res = await fetchGetDictDataList({
      current: 1,
      size: 100,
      dictTypeId: currentTypeId.value
    })
    dataList.value = res.records || []
  } catch (error) {
    console.error('获取字典数据失败:', error)
  } finally {
    dataLoading.value = false
  }
}

// 搜索和重置
const handleSearch = () => {
  loadDictTypes()
}

const resetSearch = () => {
  Object.assign(searchForm, {
    current: 1,
    size: 10,
    dictName: undefined,
    dictType: undefined,
    status: undefined
  })
  loadDictTypes()
}

// 选择字典类型
const handleTypeSelect = (row: DictTypeItem) => {
  if (row) {
    currentTypeId.value = row.id
    currentTypeName.value = row.dictName
    loadDictData()
  }
}

// 字典类型列
const { columns: typeColumns } = useTableColumns(() => [
  {
    prop: 'dictName',
    label: '字典名称',
    minWidth: 120,
    align: 'center'
  },
  {
    prop: 'dictType',
    label: '字典类型',
    minWidth: 120,
    align: 'center'
  },
  {
    prop: 'sortOrder',
    label: '排序',
    width: 70,
    align: 'center'
  },
  {
    prop: 'status',
    label: '状态',
    width: 80,
    align: 'center',
    formatter: (row: DictTypeItem) => {
      return h(ElTag, { type: row.status === 1 ? 'success' : 'danger' }, () =>
        row.status === 1 ? '启用' : '禁用'
      )
    }
  },
  {
    prop: 'operation',
    label: '操作',
    width: 120,
    align: 'center',
    fixed: 'right',
    formatter: (row: DictTypeItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => showTypeDialog('edit', row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => deleteType(row)
        })
      ])
    }
  }
])

// 字典数据列
const { columns: dataColumns } = useTableColumns(() => [
  {
    prop: 'dictLabel',
    label: '字典标签',
    minWidth: 120,
    align: 'center'
  },
  {
    prop: 'dictValue',
    label: '字典键值',
    minWidth: 100,
    align: 'center'
  },
  {
    prop: 'sortOrder',
    label: '排序',
    width: 70,
    align: 'center'
  },
  {
    prop: 'status',
    label: '状态',
    width: 80,
    align: 'center',
    formatter: (row: DictDataItem) => {
      return h(ElTag, { type: row.status === 1 ? 'success' : 'danger' }, () =>
        row.status === 1 ? '启用' : '禁用'
      )
    }
  },
  {
    prop: 'remark',
    label: '备注',
    minWidth: 150,
    align: 'center',
    formatter: (row: DictDataItem) => row.remark || '-'
  },
  {
    prop: 'operation',
    label: '操作',
    width: 120,
    align: 'center',
    fixed: 'right',
    formatter: (row: DictDataItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => showDataDialog('edit', row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => deleteData(row)
        })
      ])
    }
  }
])

onMounted(() => {
  loadDictTypes()
})

// ========== 字典类型弹窗 ==========
const typeDialogVisible = ref(false)
const typeDialogType = ref<'add' | 'edit'>('add')
const currentTypeRow = ref<DictTypeItem>()

const showTypeDialog = (type: 'add' | 'edit', row?: DictTypeItem) => {
  typeDialogType.value = type
  currentTypeRow.value = row
  typeDialogVisible.value = true
}

const handleTypeSuccess = () => {
  loadDictTypes()
}

const deleteType = async (row: DictTypeItem) => {
  try {
    await ElMessageBox.confirm(`确定删除字典类型 "${row.dictName}" 吗？`, '提示', {
      type: 'warning'
    })
    await fetchDeleteDictType(row.id)
    ElMessage.success('删除成功')
    if (currentTypeId.value === row.id) {
      currentTypeId.value = ''
      dataList.value = []
    }
    loadDictTypes()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

// ========== 字典数据弹窗 ==========
const dataDialogVisible = ref(false)
const dataDialogType = ref<'add' | 'edit'>('add')
const currentDataRow = ref<DictDataItem>()

const showDataDialog = (type: 'add' | 'edit', row?: DictDataItem) => {
  dataDialogType.value = type
  currentDataRow.value = row
  dataDialogVisible.value = true
}

const handleDataSuccess = () => {
  loadDictData()
}

const deleteData = async (row: DictDataItem) => {
  try {
    await ElMessageBox.confirm(`确定删除字典数据 "${row.dictLabel}" 吗？`, '提示', {
      type: 'warning'
    })
    await fetchDeleteDictData(row.id)
    ElMessage.success('删除成功')
    loadDictData()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}
</script>

<style scoped lang="scss">
.dict-page {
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
