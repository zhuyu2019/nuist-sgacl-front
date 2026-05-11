<template>
  <ElDialog
    v-model="dialogVisible"
    :title="dialogTitle"
    :close-on-click-modal="false"
    width="960px"
    top="5vh"
    @close="handleClose"
  >
    <div class="review-container" v-loading="loading">
      <div class="review-progress" v-if="cards.length > 0 && mode !== 'direct'">
        <ElProgress :percentage="progressPercent" :stroke-width="6" :show-text="false" />
        <span class="progress-text"
          >{{ Math.min(currentIndex + 1, cards.length) }} / {{ cards.length }}</span
        >
      </div>

      <template v-if="cards.length > 0 && !isFinished">
        <div class="card-face" @click="!isFlipped && flipCard()">
          <div class="face-label">问题</div>
          <ElScrollbar class="face-scrollbar">
            <MarkdownRender :content="currentCard.front" />
          </ElScrollbar>
          <div v-if="!isFlipped" class="flip-hint">点击翻转查看答案</div>
        </div>

        <Transition name="fade">
          <div v-if="isFlipped" class="card-back">
            <div class="face-label">答案</div>
            <ElScrollbar class="back-scrollbar">
              <MarkdownRender :content="currentCard.back" />
            </ElScrollbar>
          </div>
        </Transition>

        <div class="review-actions" v-if="isFlipped && mode !== 'direct'">
          <template v-if="mode === 'recite'">
            <div class="recite-nav">
              <button
                class="inline-flex items-center justify-center min-w-20 h-10 px-3 rounded-md text-sm border-none cursor-pointer bg-blue-50 text-blue-600 hover:bg-blue-100 active:bg-blue-200 dark:bg-blue-900/20 dark:text-blue-400 dark:hover:bg-blue-900/30 disabled:opacity-40 disabled:cursor-not-allowed"
                @click="prevCard"
                :disabled="currentIndex <= 0"
                v-ripple
              >
                上一条
              </button>
              <button
                class="inline-flex items-center justify-center gap-1 min-w-24 h-10 px-4 rounded-md text-sm border-none cursor-pointer select-none transition-all duration-150"
                :class="
                  currentCard.isFavorite
                    ? 'bg-yellow-50 text-yellow-500 hover:bg-yellow-100 dark:bg-yellow-900/20'
                    : 'bg-gray-200 text-gray-500 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-400 dark:hover:bg-gray-600'
                "
                :disabled="favLoading"
                @click="handleToggleFavorite"
                v-ripple
              >
                {{ currentCard.isFavorite ? '\u2605' : '\u2606' }} 收藏
              </button>
              <button
                class="inline-flex items-center justify-center min-w-20 h-10 px-3 rounded-md text-sm border-none cursor-pointer bg-teal-50 text-teal-600 hover:bg-teal-100 active:bg-teal-200 dark:bg-teal-900/20 dark:text-teal-400 dark:hover:bg-teal-900/30 disabled:opacity-40 disabled:cursor-not-allowed"
                @click="nextCard"
                :disabled="currentIndex >= cards.length - 1"
                v-ripple
              >
                下一条
              </button>
            </div>
          </template>
          <template v-else>
            <div class="rating-buttons">
              <NuistRateButton color="danger" label="不认识" title="完全不记得" @click="rate(0)" />
              <NuistRateButton
                color="warning"
                label="困难"
                title="有点困难但想起来了"
                @click="rate(2)"
              />
              <NuistRateButton color="primary" label="普通" title="正常回忆" @click="rate(3)" />
              <NuistRateButton color="success" label="简单" title="非常轻松" @click="rate(5)" />
            </div>
            <button
              class="favorite-btn inline-flex items-center justify-center gap-1 min-w-24 h-10 px-4 rounded-md text-sm border-none cursor-pointer select-none transition-all duration-150"
              :class="
                currentCard.isFavorite
                  ? 'bg-yellow-50 text-yellow-500 hover:bg-yellow-100 dark:bg-yellow-900/20'
                  : 'bg-gray-200 text-gray-500 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-400 dark:hover:bg-gray-600'
              "
              :disabled="favLoading"
              @click="handleToggleFavorite"
              v-ripple
            >
              {{ currentCard.isFavorite ? '\u2605' : '\u2606' }} 收藏
            </button>
          </template>
        </div>
      </template>

      <ElEmpty v-else-if="!loading" description="没有待复习的卡片" />

      <div v-if="isFinished" class="review-result">
        <ElResult icon="success" title="复习完成!">
          <template #sub-title>
            <div class="result-stats">
              <div class="stat-item">
                <span class="stat-value">{{ cards.length }}</span>
                <span class="stat-label">复习张数</span>
              </div>
              <div class="stat-item">
                <span class="stat-value">{{ goodCount }}</span>
                <span class="stat-label">良好(G/E)</span>
              </div>
              <div class="stat-item">
                <span class="stat-value">{{ retention }}%</span>
                <span class="stat-label">正确率</span>
              </div>
            </div>
          </template>
        </ElResult>
        <div class="result-actions">
          <ElButton
            v-if="mode !== 'full' && mode !== 'favorites' && mode !== 'recite'"
            @click="restart"
            >重置复习时间再来一轮</ElButton
          >
          <ElButton type="primary" @click="dialogVisible = false">完成</ElButton>
        </div>
      </div>
    </div>
  </ElDialog>
</template>

<script setup lang="ts">
import {
  fetchSubmitReview,
  fetchResetReview,
  fetchReviewBatch,
  fetchFullReview,
  fetchFavoriteCards,
  fetchToggleFavorite
} from '@/api/flashcard'
import { ElMessage } from 'element-plus'
import MarkdownRender from 'markstream-vue'
import 'markstream-vue/index.css'
import 'katex/dist/katex.min.css'
import NuistRateButton from '@/components/core/forms/nuist-rate-button/index.vue'

defineOptions({ name: 'ReviewDialog' })

const props = defineProps<{
  visible: boolean
  deckId: string
  mode: 'batch' | 'full' | 'favorites' | 'recite' | 'direct'
  previewCard?: Api.Flashcard.CardItem | null
}>()

const emit = defineEmits<{
  'update:visible': [val: boolean]
  success: []
}>()

const dialogTitle = computed(() => {
  if (props.mode === 'full') return '全量复习'
  if (props.mode === 'favorites') return '收藏复习'
  if (props.mode === 'direct') return '闪卡预览'
  if (props.mode === 'recite') return '背诵模式'
  return '复习'
})

const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const loading = ref(false)
const cards = ref<Api.Flashcard.CardItem[]>([])
const currentIndex = ref(0)
const isFlipped = ref(false)
const isFinished = ref(false)
const goodCount = ref(0)
const reviewing = ref(false)
const favLoading = ref(false)

const currentCard = computed(
  () => cards.value[currentIndex.value] || ({} as Api.Flashcard.CardItem)
)
const progressPercent = computed(() => {
  const total = cards.value.length
  if (total === 0) return 0
  const done = currentIndex.value + (isFinished.value ? total : 0)
  return Math.min(100, Math.round((done / total) * 100))
})
const retention = computed(() => {
  if (cards.value.length === 0) return 0
  return Math.round((goodCount.value / cards.value.length) * 100)
})

const loadCards = async () => {
  loading.value = true
  try {
    if (props.mode === 'direct' && props.previewCard) {
      cards.value = [props.previewCard]
      isFlipped.value = true
    } else if (props.mode === 'recite') {
      const all = await fetchFullReview(props.deckId)
      cards.value = all.slice(0, 10)
      isFlipped.value = true
    } else if (props.mode === 'full') {
      cards.value = await fetchFullReview(props.deckId)
    } else if (props.mode === 'favorites') {
      cards.value = await fetchFavoriteCards(props.deckId)
    } else {
      cards.value = await fetchReviewBatch(props.deckId)
    }
  } catch (error) {
    console.error('获取复习卡片失败:', error)
    ElMessage.error('获取复习卡片失败')
  } finally {
    loading.value = false
  }
}

const flipCard = () => {
  isFlipped.value = true
}

const handleToggleFavorite = async () => {
  favLoading.value = true
  try {
    const res = await fetchToggleFavorite(cards.value[currentIndex.value].id)
    cards.value[currentIndex.value].isFavorite = res.isFavorite
  } catch {
    ElMessage.error('操作失败')
  } finally {
    favLoading.value = false
  }
}

const rate = async (quality: number) => {
  if (reviewing.value) return
  reviewing.value = true
  try {
    await fetchSubmitReview(cards.value[currentIndex.value].id, quality)
    if (quality >= 3) {
      goodCount.value++
    }
    currentIndex.value++
    isFlipped.value = false
    if (currentIndex.value >= cards.value.length) {
      isFinished.value = true
    }
  } catch (error) {
    console.error('提交评分失败:', error)
    ElMessage.error('提交评分失败')
  } finally {
    reviewing.value = false
  }
}

const restart = async () => {
  await fetchResetReview({ deckId: props.deckId })
  isFinished.value = false
  currentIndex.value = 0
  goodCount.value = 0
  isFlipped.value = false
  loadCards()
}

const prevCard = () => {
  if (currentIndex.value > 0) {
    currentIndex.value--
    isFlipped.value = true
  }
}

const nextCard = () => {
  if (currentIndex.value < cards.value.length - 1) {
    currentIndex.value++
    isFlipped.value = true
  } else if (props.mode === 'recite') {
    isFinished.value = true
  }
}

const handleClose = () => {
  emit('success')
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      isFinished.value = false
      currentIndex.value = 0
      goodCount.value = 0
      isFlipped.value = false
      loadCards()
    }
  }
)
</script>

<style scoped lang="scss">
.review-container {
  min-height: 300px;
}

.review-progress {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 20px;

  .progress-text {
    flex-shrink: 0;
    font-size: 13px;
    color: var(--el-text-color-secondary);
  }
}

.card-face {
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color);
  border-radius: 12px;
  padding: 16px 20px;
  cursor: pointer;
  height: 200px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: all 0.2s;

  &:hover {
    border-color: var(--el-color-primary);
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  }

  .face-label {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-bottom: 8px;
    flex-shrink: 0;
  }

  .face-scrollbar {
    flex: 1;

    :deep(.markstream-vue) {
      font-size: 18px;
      line-height: 1.8;
    }
  }

  .flip-hint {
    margin-top: 12px;
    font-size: 13px;
    color: var(--el-color-primary);
    opacity: 0.7;
    flex-shrink: 0;
    text-align: center;
  }
}

.card-back {
  background: var(--el-fill-color-light);
  border: 1px solid var(--el-border-color);
  border-radius: 12px;
  padding: 16px 20px;
  margin-top: 12px;
  height: 320px;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  .face-label {
    font-size: 12px;
    color: var(--el-text-color-secondary);
    margin-bottom: 8px;
    flex-shrink: 0;
  }

  .back-scrollbar {
    flex: 1;
    height: 0;

    :deep(.markstream-vue) {
      font-size: 16px;
      line-height: 1.8;
    }
  }
}

.review-actions {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  margin-top: 20px;

  .favorite-btn {
    flex-shrink: 0;
  }
}

.rating-buttons {
  display: flex;
  justify-content: center;
  gap: 12px;
}

.recite-nav {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 16px;
}

.review-result {
  .result-stats {
    display: flex;
    justify-content: center;
    gap: 32px;
    margin-top: 16px;

    .stat-item {
      text-align: center;

      .stat-value {
        display: block;
        font-size: 28px;
        font-weight: 600;
        color: var(--el-color-primary);
      }

      .stat-label {
        display: block;
        font-size: 13px;
        color: var(--el-text-color-secondary);
        margin-top: 4px;
      }
    }
  }

  .result-actions {
    display: flex;
    justify-content: center;
    gap: 12px;
    margin-top: 20px;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
