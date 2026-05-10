<template>
  <div class="page-content !border-0 !bg-transparent min-h-screen flex-cc">
    <div class="flex-cc max-md:!block max-md:text-center">
      <NuistThemeSvg :src="data.imgUrl" size="100%" class="!w-100" />
      <div class="ml-15 w-75 max-md:mx-auto max-md:mt-10 max-md:w-full max-md:text-center">
        <p class="text-xl leading-7 text-g-600 max-md:text-lg">{{ data.desc }}</p>
        <div class="mt-5 flex items-center gap-3 flex-wrap">
          <ElButton type="primary" size="large" @click="backHome" v-ripple>{{
            data.btnText
          }}</ElButton>
          <ElButton v-if="isServerError" size="large" @click="retry" v-ripple>重试</ElButton>
          <ElButton v-if="isNotFound" size="large" @click="goBack" v-ripple>返回上一页</ElButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useCommon } from '@/hooks/core/useCommon'
import { useUserStore } from '@/store/modules/user'
import { getRouteInitFailed } from '@/router/guards/beforeEach'

const router = useRouter()
const userStore = useUserStore()

interface ExceptionData {
  title: string
  desc: string
  btnText: string
  imgUrl: string
}

const props = withDefaults(
  defineProps<{
    data: ExceptionData
  }>(),
  {}
)

const { homePath } = useCommon()

const isServerError = computed(() => props.data.title === '500')
const isNotFound = computed(() => props.data.title === '404')

const backHome = () => {
  if (getRouteInitFailed()) {
    userStore.logOut()
    return
  }

  const targetHomePath = homePath.value || '/'

  if (!userStore.isLogin) {
    router.push({
      name: 'Login',
      query: { redirect: targetHomePath }
    })
    return
  }

  router.push(targetHomePath)
}

const retry = () => {
  window.location.reload()
}

const goBack = () => {
  if (window.history.length > 1) {
    router.back()
  } else {
    backHome()
  }
}
</script>
