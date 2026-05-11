<!-- 登录页面 -->
<template>
  <div class="login-container flex w-full h-screen">
    <!-- 顶部拖动区域 -->
    <div class="drag-region"></div>

    <NuistLoginLeftView />

    <div class="relative flex-1">
      <NuistAuthTopBar show-window-controls />

      <div class="auth-right-wrap">
        <div class="form">
          <h3 class="title">{{ $t('login.title') }}</h3>
          <p class="sub-title">{{ $t('login.subTitle') }}</p>
          <ElForm
            ref="formRef"
            :model="formData"
            :rules="rules"
            :key="formKey"
            @keyup.enter="handleSubmit"
            style="margin-top: 25px"
          >
            <ElFormItem prop="account">
              <ElSelect v-model="formData.account" @change="setupAccount">
                <ElOption
                  v-for="account in accounts"
                  :key="account.key"
                  :label="account.label"
                  :value="account.key"
                >
                  <span>{{ account.label }}</span>
                </ElOption>
              </ElSelect>
            </ElFormItem>
            <ElFormItem prop="username">
              <ElInput
                class="custom-height"
                :placeholder="$t('login.placeholder.username')"
                v-model.trim="formData.username"
              />
            </ElFormItem>
            <ElFormItem prop="password">
              <ElInput
                class="custom-height"
                :placeholder="$t('login.placeholder.password')"
                v-model.trim="formData.password"
                type="password"
                autocomplete="off"
                show-password
              />
            </ElFormItem>

            <!-- 推拽验证 -->
            <div class="relative pb-5 mt-6">
              <div
                class="relative z-[2] overflow-hidden select-none rounded-lg border border-transparent tad-300"
                :class="{ '!border-[#FF4E4F]': !isPassing && isClickPass }"
              >
                <NuistDragVerify
                  ref="dragVerify"
                  v-model:value="isPassing"
                  :text="$t('login.sliderText')"
                  textColor="var(--nuist-gray-700)"
                  :successText="$t('login.sliderSuccessText')"
                  progressBarBg="var(--main-color)"
                  :background="isDark ? '#26272F' : '#F1F1F4'"
                  handlerBg="var(--default-box-color)"
                />
              </div>
              <p
                class="absolute top-0 z-[1] px-px mt-2 text-xs text-[#f56c6c] tad-300"
                :class="{ 'translate-y-10': !isPassing && isClickPass }"
              >
                {{ $t('login.placeholder.slider') }}
              </p>
            </div>

            <div class="flex-cb mt-2 text-sm">
              <ElCheckbox v-model="formData.rememberPassword">{{
                $t('login.rememberPwd')
              }}</ElCheckbox>
              <RouterLink class="text-theme" :to="{ name: 'ForgetPassword' }">{{
                $t('login.forgetPwd')
              }}</RouterLink>
            </div>

            <div style="margin-top: 30px">
              <ElButton
                class="w-full custom-height"
                type="primary"
                @click="handleSubmit"
                :loading="loading"
                v-ripple
              >
                {{ $t('login.btnText') }}
              </ElButton>
            </div>

            <div class="mt-5 text-sm text-gray-600">
              <span>{{ $t('login.noAccount') }}</span>
              <RouterLink class="text-theme" :to="{ name: 'Register' }">{{
                $t('login.register')
              }}</RouterLink>
            </div>
          </ElForm>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useUserStore } from '@/store/modules/user'
import { useI18n } from 'vue-i18n'
import { HttpError } from '@/utils/http/error'
import { fetchLogin, fetchGetUserInfo, fetchRefreshToken } from '@/api/auth'
import { type FormInstance, type FormRules } from 'element-plus'
import { useSettingStore } from '@/store/modules/setting'
import NuistLoginLeftView from '@/components/core/views/login/NuistLoginLeftView.vue'
import NuistAuthTopBar from '@/components/core/views/login/NuistAuthTopBar.vue'

defineOptions({ name: 'Login' })

const settingStore = useSettingStore()
const { isDark } = storeToRefs(settingStore)
const { t, locale } = useI18n()
const formKey = ref(0)

// 监听语言切换，重置表单
watch(locale, () => {
  formKey.value++
})

type AccountKey = 'super' | 'admin' | 'user'

export interface Account {
  key: AccountKey
  label: string
  userName: string
  password: string
  roles: string[]
}

const accounts = computed<Account[]>(() => [
  {
    key: 'super',
    label: t('login.roles.super'),
    userName: 'Super',
    password: '123456',
    roles: ['R_SUPER']
  },
  {
    key: 'admin',
    label: t('login.roles.admin'),
    userName: 'admin',
    password: '123456',
    roles: ['R_ADMIN']
  },
  {
    key: 'user',
    label: t('login.roles.user'),
    userName: 'User',
    password: '123456',
    roles: ['R_USER']
  }
])

const dragVerify = ref()

const userStore = useUserStore()
const isPassing = ref(false)
const isClickPass = ref(false)
const formRef = ref<FormInstance>()

const formData = reactive({
  account: '',
  username: '',
  password: '',
  rememberPassword: true
})

const rules = computed<FormRules>(() => ({
  username: [{ required: true, message: t('login.placeholder.username'), trigger: 'blur' }],
  password: [{ required: true, message: t('login.placeholder.password'), trigger: 'blur' }]
}))

const loading = ref(false)
const silentLoginAttempted = ref(false)

onMounted(async () => {
  await loadRememberedCredentials()
  if (userStore.isLogin && userStore.accessToken) {
    trySilentLogin()
  } else {
    window.api?.closeSplash()
    checkSystemError()
  }
})

const loadRememberedCredentials = async () => {
  try {
    const credentials = await window.api?.loadCredentials()
    if (credentials) {
      formData.username = credentials.username
      formData.password = credentials.password
      formData.rememberPassword = true
    }
  } catch {}
}

const trySilentLogin = async () => {
  silentLoginAttempted.value = true
  try {
    const info = await fetchGetUserInfo()
    userStore.setUserInfo(info)
    window.api?.silentLoginSuccess()
    return
  } catch {}

  if (userStore.refreshToken) {
    try {
      const { token, refreshToken } = await fetchRefreshToken(userStore.refreshToken)
      userStore.setToken(token, refreshToken)
      const info = await fetchGetUserInfo()
      userStore.setUserInfo(info)
      window.api?.silentLoginSuccess()
      return
    } catch {}
  }

  userStore.accessToken = ''
  userStore.refreshToken = ''
  userStore.isLogin = false
  window.api?.closeSplash()
  checkSystemError()
}

const checkSystemError = () => {
  const error = localStorage.getItem('SYSTEM_ERROR')
  if (error) {
    localStorage.removeItem('SYSTEM_ERROR')
    ElMessage.error(error)
  }
}

// 设置账号
const setupAccount = (key: AccountKey) => {
  const selectedAccount = accounts.value.find((account: Account) => account.key === key)
  formData.account = key
  formData.username = selectedAccount?.userName ?? ''
  formData.password = selectedAccount?.password ?? ''
}

// 登录
const handleSubmit = async () => {
  if (!formRef.value) return

  try {
    // 表单验证
    const valid = await formRef.value.validate()
    if (!valid) return

    // 拖拽验证
    if (!isPassing.value) {
      isClickPass.value = true
      return
    }

    loading.value = true

    // 登录请求
    const { username, password } = formData

    const { token, refreshToken } = await fetchLogin({
      userName: username,
      password
    })

    // 验证token
    if (!token) {
      throw new Error('Login failed - no token received')
    }

    // 存储 token 和登录状态
    userStore.setToken(token, refreshToken)
    userStore.setLoginStatus(true)

    // 保存/清除凭据
    if (formData.rememberPassword) {
      window.api?.saveCredentials(username, password).catch(() => {})
    } else {
      window.api?.clearCredentials().catch(() => {})
    }

    // 获取用户信息以构建欢迎消息
    const userInfo = await fetchGetUserInfo()
    userStore.setUserInfo(userInfo)
    userStore.checkAndClearWorktabs()
    const displayName = userInfo.realName
      ? `${userInfo.userName} · ${userInfo.realName}`
      : userInfo.userName

    // 登录成功处理：存储欢迎信息到 localStorage，在主窗口显示
    const welcomeTitle = t('login.success.title')
    const welcomeMessage = `${t('login.success.message')}, ${displayName}!`
    localStorage.setItem(
      'loginWelcome',
      JSON.stringify({
        title: welcomeTitle,
        message: welcomeMessage
      })
    )

    // 通知主进程切换到主窗口
    window.api?.loginSuccess()
  } catch (error) {
    // 处理 HttpError
    if (error instanceof HttpError) {
      // console.log(error.code)
    } else {
      // 处理非 HttpError
      // ElMessage.error('登录失败，请稍后重试')
      console.error('[Login] Unexpected error:', error)
    }
  } finally {
    loading.value = false
    resetDragVerify()
  }
}

// 重置拖拽验证
const resetDragVerify = () => {
  dragVerify.value.reset()
}
</script>

<style scoped>
@import './style.css';
</style>

<style lang="scss" scoped>
.login-container {
  position: relative;
}

.drag-region {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 10%;
  min-height: 64px;
  max-height: 100px;
  z-index: 1;
  -webkit-app-region: drag;
  pointer-events: none;
}

:deep(.el-select__wrapper) {
  height: 40px !important;
}
</style>
