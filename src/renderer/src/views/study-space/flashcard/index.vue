<template>
  <div class="flashcard-page nuist-full-height">
    <ElRow :gutter="12" class="flex-1 min-h-0">
      <!-- 左侧：牌组列表 -->
      <ElCol :span="7" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader
            :loading="deckLoading"
            layout="refresh,size"
            @refresh="loadDecks"
          >
            <template #left>
              <ElButton v-ripple @click="showDeckDialog('add')">新增牌组</ElButton>
            </template>
          </NuistTableHeader>

          <NuistTable
            row-key="id"
            :loading="deckLoading"
            :columns="deckColumns"
            :data="deckList"
            :stripe="false"
            highlight-current-row
            @current-change="handleDeckSelect"
          >
            <template #empty>
              <ElEmpty description="暂无牌组，新增一个开始复习吧" />
            </template>
          </NuistTable>
        </ElCard>
      </ElCol>

      <!-- 右侧：卡片管理 -->
      <ElCol :span="17" class="h-full">
        <ElCard class="nuist-table-card h-full flex flex-col !mt-0">
          <NuistTableHeader
            v-model:columns="cardColumnChecks"
            :loading="cardLoading"
            layout="refresh,size,columns"
            @refresh="loadCards"
          >
            <template #left>
              <ElSpace>
                <ElButton
                  type="primary"
                  :disabled="!currentDeckId"
                  v-ripple
                  @click="showCardDialog('add')"
                >新增卡片</ElButton>
                <ElButton
                  :disabled="!currentDeckId || deckDueCount === 0"
                  v-ripple
                  @click="startReview"
                >开始复习</ElButton>
                <ElButton
                  :disabled="!currentDeckId"
                  v-ripple
                  @click="startFullReview"
                >全量复习</ElButton>
                <ElButton
                  :disabled="!currentDeckId"
                  v-ripple
                  @click="startRecite"
                >背诵模式</ElButton>
                <ElButton
                  :disabled="!currentDeckId"
                  v-ripple
                  @click="startFavoriteReview"
                >收藏复习</ElButton>
                <ElButton
                  :disabled="!currentDeckId"
                  v-ripple
                  @click="handleDeckAction('reset')"
                >重置进度</ElButton>
              </ElSpace>
              <span v-if="currentDeckName" class="deck-title">
                {{ currentDeckName }}
                <span class="deck-subtitle">(待复习 {{ deckDueCount }} 张)</span>
              </span>
            </template>
          </NuistTableHeader>

          <ElEmpty v-if="!currentDeckId" description="请先选择左侧牌组" />
          <NuistTable
            v-else
            row-key="id"
            :loading="cardLoading"
            :columns="cardColumns"
            :data="cardList"
            :stripe="false"
            :pagination="cardPagination"
            @pagination:size-change="handleCardSizeChange"
            @pagination:current-change="handleCardCurrentChange"
          >
            <template #empty>
              <ElEmpty description="暂无卡片" />
            </template>
          </NuistTable>
        </ElCard>
      </ElCol>
    </ElRow>

    <DeckDialog
      v-model:visible="deckDialogVisible"
      :type="deckDialogType"
      :row-data="currentDeckRow"
      @success="handleDeckSuccess"
    />

    <CardDialog
      v-model:visible="cardDialogVisible"
      :type="cardDialogType"
      :deck-id="currentDeckId"
      :row-data="currentCardRow"
      @success="handleCardSuccess"
    />

    <ReviewDialog
      v-model:visible="reviewDialogVisible"
      :deck-id="currentDeckId"
      :mode="reviewMode"
      :preview-card="previewCard"
      @success="handleReviewSuccess"
    />
  </div>
</template>

<script setup lang="ts">
import { useTableColumns } from '@/hooks/core/useTableColumns'
import {
  fetchDeckList,
  fetchDeleteDeck,
  fetchCardList,
  fetchDeleteCard,
  fetchResetReview
} from '@/api/flashcard'
import { ElMessageBox, ElMessage } from 'element-plus'
import NuistButtonTable from '@/components/core/forms/nuist-button-table/index.vue'
import DeckDialog from './modules/deck-dialog.vue'
import CardDialog from './modules/card-dialog.vue'
import ReviewDialog from './modules/review-dialog.vue'

defineOptions({ name: 'StudySpaceFlashcard' })

type DeckItem = Api.Flashcard.DeckItem
type CardItem = Api.Flashcard.CardItem

// ===== 牌组 =====
const deckLoading = ref(false)
const deckList = ref<DeckItem[]>([])
const currentDeckId = ref('')
const currentDeckName = ref('')
const deckDueCount = ref(0)

const loadDecks = async () => {
  deckLoading.value = true
  try {
    const res = await fetchDeckList({ page: 1, size: 100 })
    deckList.value = res.records || []
  } catch (error) {
    console.error('获取牌组列表失败:', error)
  } finally {
    deckLoading.value = false
  }
}

const handleDeckSelect = (row: DeckItem) => {
  if (row) {
    currentDeckId.value = row.id
    currentDeckName.value = row.name
    deckDueCount.value = row.dueCount
    loadCards()
  }
}

const { columns: deckColumns } = useTableColumns(() => [
  {
    prop: 'name',
    label: '牌组名称',
    minWidth: 120,
    align: 'center'
  },
  {
    prop: 'cardCount',
    label: '卡片数',
    width: 80,
    align: 'center'
  },
  {
    prop: 'dueCount',
    label: '待复习',
    width: 80,
    align: 'center',
    formatter: (row: DeckItem) => {
      if (row.dueCount > 0) {
        return h(ElTag, { type: 'danger', size: 'small' }, () => row.dueCount)
      }
      return h('span', { class: 'text-gray-400' }, '0')
    }
  },
  {
    prop: 'operation',
    label: '操作',
    width: 100,
    align: 'center',
    fixed: 'right',
    formatter: (row: DeckItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => showDeckDialog('edit', row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteDeck(row)
        })
      ])
    }
  }
])

// ===== 卡片 =====
const cardLoading = ref(false)
const cardList = ref<CardItem[]>([])

const cardPagination = reactive({ current: 1, size: 10, total: 0 })

const loadCards = async () => {
  if (!currentDeckId.value) return
  cardLoading.value = true
  try {
    const res = await fetchCardList(currentDeckId.value, {
      page: cardPagination.current,
      size: cardPagination.size
    })
    cardList.value = res.records || []
    cardPagination.total = res.total || 0
  } catch (error) {
    console.error('获取卡片列表失败:', error)
  } finally {
    cardLoading.value = false
  }
}

const handleCardSizeChange = (size: number) => {
  cardPagination.size = size
  cardPagination.current = 1
  loadCards()
}

const handleCardCurrentChange = (cur: number) => {
  cardPagination.current = cur
  loadCards()
}

const { columns: cardColumns, columnChecks: cardColumnChecks } = useTableColumns(() => [
  {
    prop: 'front',
    label: '正面',
    minWidth: 160,
    align: 'center',
    formatter: (row: CardItem) => h('div', { class: 'truncate-text' }, row.front)
  },
  {
    prop: 'totalReviews',
    label: '学习',
    width: 90,
    align: 'center',
    formatter: (row: CardItem) => {
      if (row.totalReviews === 0) return '-'
      const rate = row.correctCount && row.totalReviews ? Math.round(row.correctCount / row.totalReviews * 100) : 0
      return h('span', {}, `${row.totalReviews}次 ${rate}%`)
    }
  },
  {
    prop: 'isFavorite',
    label: '收藏',
    width: 80,
    align: 'center',
    formatter: (row: CardItem) => {
      if (row.isFavorite) {
        return h('span', { class: 'text-red-500 text-lg' }, '\u2605')
      }
      return h('span', { class: 'text-gray-300 text-lg' }, '\u2606')
    }
  },
  {
    prop: 'nextReviewAt',
    label: '下次复习',
    width: 140,
    align: 'center',
    formatter: (row: CardItem) => {
      if (!row.nextReviewAt) return '-'
      const now = Date.now()
      const next = new Date(row.nextReviewAt).getTime()
      if (next <= now) {
        return h(ElTag, { type: 'danger', size: 'small' }, () => '待复习')
      }
      return row.nextReviewAt
    }
  },
  {
    prop: 'source',
    label: '来源',
    width: 80,
    align: 'center',
    formatter: (row: CardItem) => {
      if (row.source === 'ai') {
        return h(ElTag, { type: 'warning', size: 'small' }, () => 'AI')
      }
      return null
    }
  },
  {
    prop: 'operation',
    label: '操作',
    width: 150,
    align: 'center',
    fixed: 'right',
    formatter: (row: CardItem) => {
      return h('div', { class: 'flex justify-center gap-1' }, [
        h(NuistButtonTable, {
          type: 'edit',
          onClick: () => showCardDialog('edit', row)
        }),
        h(NuistButtonTable, {
          icon: 'ri:refresh-line',
          iconClass: 'bg-warning/12 text-warning',
          onClick: () => handleResetCard(row)
        }),
        h(NuistButtonTable, {
          type: 'delete',
          onClick: () => handleDeleteCard(row)
        })
      ])
    }
  }
])

// ===== 弹窗 =====
const deckDialogVisible = ref(false)
const deckDialogType = ref<'add' | 'edit'>('add')
const currentDeckRow = ref<DeckItem>()

const showDeckDialog = (type: 'add' | 'edit', row?: DeckItem) => {
  deckDialogType.value = type
  currentDeckRow.value = row
  deckDialogVisible.value = true
}

const handleDeckSuccess = () => {
  loadDecks()
}

const handleDeleteDeck = async (row: DeckItem) => {
  try {
    await ElMessageBox.confirm(`确定删除牌组 "${row.name}" 吗？牌组内的卡片也会被删除。`, '提示', { type: 'warning' })
    await fetchDeleteDeck(row.id)
    ElMessage.success('删除成功')
    if (currentDeckId.value === row.id) {
      currentDeckId.value = ''
      currentDeckName.value = ''
      deckDueCount.value = 0
      cardList.value = []
    }
    loadDecks()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const cardDialogVisible = ref(false)
const cardDialogType = ref<'add' | 'edit'>('add')
const currentCardRow = ref<CardItem>()

const showCardDialog = (type: 'add' | 'edit', row?: CardItem) => {
  cardDialogType.value = type
  currentCardRow.value = row
  cardDialogVisible.value = true
}

const handleCardSuccess = () => {
  loadCards()
  loadDecks()
}

const handleDeleteCard = async (row: CardItem) => {
  try {
    await ElMessageBox.confirm('确定删除该卡片吗？', '提示', { type: 'warning' })
    await fetchDeleteCard(row.id)
    ElMessage.success('删除成功')
    loadCards()
    loadDecks()
  } catch (error: any) {
    if (error !== 'cancel') console.error('删除失败:', error)
  }
}

const handleResetCard = async (row: CardItem) => {
  try {
    await ElMessageBox.confirm(`确定重置卡片 "${row.front}" 的复习时间吗？重置后立即进入待复习队列。`, '提示', { type: 'warning' })
    await fetchResetReview({ cardId: row.id })
    ElMessage.success('学习进度已重置')
    loadCards()
    loadDecks()
  } catch (error: any) {
    if (error !== 'cancel') console.error('重置失败:', error)
  }
}

// ===== 复习 =====
const reviewDialogVisible = ref(false)
const reviewMode = ref<'batch' | 'full' | 'favorites' | 'recite' | 'direct'>('batch')
const previewCard = ref<Api.Flashcard.CardItem | null>(null)

const startReview = () => {
  if (!currentDeckId.value) return
  reviewMode.value = 'batch'
  previewCard.value = null
  reviewDialogVisible.value = true
}

const startFullReview = () => {
  if (!currentDeckId.value) return
  reviewMode.value = 'full'
  previewCard.value = null
  reviewDialogVisible.value = true
}

const startRecite = () => {
  if (!currentDeckId.value) return
  reviewMode.value = 'recite'
  previewCard.value = null
  reviewDialogVisible.value = true
}

const startFavoriteReview = () => {
  if (!currentDeckId.value) return
  reviewMode.value = 'favorites'
  reviewDialogVisible.value = true
}

const handleReviewSuccess = () => {
  loadDecks()
  loadCards()
}

const handleDeckAction = async (command: string) => {
  if (command === 'reset') {
    try {
      await ElMessageBox.confirm('确定重置整个牌组所有卡片的复习时间吗？重置后卡片会立即进入待复习队列。', '提示', { type: 'warning' })
      await fetchResetReview({ deckId: currentDeckId.value })
      ElMessage.success('牌组学习进度已重置')
      await loadDecks()
      await loadCards()
      const found = deckList.value.find(d => d.id === currentDeckId.value)
      if (found) deckDueCount.value = found.dueCount
    } catch (error: any) {
      if (error !== 'cancel') console.error('重置失败:', error)
    }
  }
}

const route = useRoute()

const checkFlashcardPreview = () => {
  const stored = localStorage.getItem('_openFlashcardReview')
  if (stored) {
    try {
      const data = JSON.parse(stored)
      previewCard.value = data as Api.Flashcard.CardItem
      reviewMode.value = 'direct'
      reviewDialogVisible.value = true
    } catch {}
    localStorage.removeItem('_openFlashcardReview')
  }
}

onMounted(() => {
  loadDecks()
  checkFlashcardPreview()
})

onActivated(() => {
  checkFlashcardPreview()
})

watch(() => route.query.t, () => {
  checkFlashcardPreview()
})
</script>

<style scoped lang="scss">
.flashcard-page {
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

.deck-title {
  font-size: 14px;
  font-weight: 500;
  display: inline-block;
  vertical-align: bottom;
  line-height: 1;
  margin-left: 10px;
  margin-bottom: 3px;

  .deck-subtitle {
    font-weight: 400;
    color: var(--el-text-color-secondary);
    font-size: 13px;
  }
}
</style>

<style>
.truncate-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}
</style>
