<script setup lang="ts">
import { provide, ref, watch } from 'vue'

interface CitationInfo {
  index: number
  title: string
  doc_id: string
  chunk_index: number
  kb_id: number
}

const props = defineProps<{
  citations: CitationInfo[]
}>()

const citationMap = ref(new Map<number, CitationInfo>())

watch(
  () => props.citations,
  (citations) => {
    const map = new Map<number, CitationInfo>()
    for (const c of citations || []) {
      map.set(c.index, c)
    }
    citationMap.value = map
  },
  { immediate: true }
)

provide('citationMap', citationMap)
</script>

<template>
  <slot />
</template>
