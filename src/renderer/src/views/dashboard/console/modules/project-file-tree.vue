<template>
  <NuistFileTree
    :root-path="directoryPath"
    :show-header="false"
  />
</template>

<script setup lang="ts">
interface Props {
  directoryPath?: string
}

defineProps<Props>()
</script>
