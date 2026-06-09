<!-- 顶部栏 -->
<template>
  <div
    class="w-full bg-[var(--default-bg-color)]"
    :class="[
      tabStyle === 'tab-card' || tabStyle === 'tab-google' ? 'mb-5 max-sm:mb-3 !bg-box' : ''
    ]"
  >
    <div
      class="header-bar relative box-border flex-b h-15 leading-15 select-none"
      :class="[
        tabStyle === 'tab-card' || tabStyle === 'tab-google'
          ? 'border-b border-[var(--nuist-card-border)]'
          : ''
      ]"
    >
      <div class="flex-c flex-1 min-w-0 leading-15" style="display: flex">
        <!-- 系统信息  -->
        <div class="flex-c c-p" @click="toHome" v-if="isTopMenu">
          <NuistLogo class="pl-4.5" />
          <p v-if="width >= 1400" class="my-0 mx-2 ml-2 text-lg font-bold">
            {{ AppConfig.systemInfo.name }}
          </p>
        </div>

        <NuistLogo
          class="!hidden pl-3.5 overflow-hidden align-[-0.15em] fill-current"
          @click="toHome"
        />

        <!-- 菜单按钮 -->
        <NuistIconButton
          v-if="isLeftMenu && shouldShowMenuButton"
          icon="ri:menu-2-fill"
          class="ml-3 max-sm:ml-[7px]"
          @click="visibleMenu"
        />

        <!-- 刷新按钮 -->
        <NuistIconButton
          v-if="shouldShowRefreshButton"
          icon="ri:refresh-line"
          class="!ml-3 refresh-btn max-sm:!hidden"
          :style="{ marginLeft: !isLeftMenu ? '10px' : '0' }"
          @click="reload"
        />

        <!-- 快速入口 -->
        <NuistFastEnter v-if="shouldShowFastEnter && width >= headerBarFastEnterMinWidth">
          <NuistIconButton icon="ri:function-line" class="ml-3" />
        </NuistFastEnter>

        <!-- 面包屑 -->
        <NuistBreadcrumb
          v-if="(shouldShowBreadcrumb && isLeftMenu) || (shouldShowBreadcrumb && isDualMenu)"
        />

        <!-- 顶部菜单 -->
        <NuistHorizontalMenu v-if="isTopMenu" :list="menuList" />

        <!-- 混合菜单-顶部 -->
        <NuistMixedMenu v-if="isTopLeftMenu" :list="menuList" />
      </div>

      <div class="flex-c gap-2.5">
        <!-- 搜索 -->
        <div
          v-if="shouldShowGlobalSearch"
          class="flex-cb w-40 h-9 px-2.5 c-p border border-g-400 rounded-custom-sm max-md:!hidden"
          @click="openSearchDialog"
        >
          <div class="flex-c">
            <NuistSvgIcon icon="ri:search-line" class="text-sm text-g-500" />
            <span class="ml-1 text-xs font-normal text-g-500">{{ $t('topBar.search.title') }}</span>
          </div>
          <div class="flex-c h-5 px-1.5 text-g-500/80 border border-g-400 rounded">
            <NuistSvgIcon v-if="isWindows" icon="vaadin:ctrl-a" class="text-sm" />
            <NuistSvgIcon v-else icon="ri:command-fill" class="text-xs" />
            <span class="ml-0.5 text-xs">k</span>
          </div>
        </div>

        <!-- 国际化按钮 -->
        <ElDropdown
          @command="changeLanguage"
          popper-class="langDropDownStyle"
          v-if="shouldShowLanguage"
        >
          <NuistIconButton icon="ri:translate-2" class="language-btn text-[19px]" />
          <template #dropdown>
            <ElDropdownMenu>
              <div v-for="item in languageOptions" :key="item.value" class="lang-btn-item">
                <ElDropdownItem
                  :command="item.value"
                  :class="{ 'is-selected': locale === item.value }"
                >
                  <span class="menu-txt">{{ item.label }}</span>
                  <NuistSvgIcon icon="ri:check-fill" v-if="locale === item.value" />
                </ElDropdownItem>
              </div>
            </ElDropdownMenu>
          </template>
        </ElDropdown>

        <!-- 通知按钮 -->
        <NuistIconButton
          v-if="shouldShowNotification"
          icon="ri:notification-2-line"
          class="notice-button relative"
          @click="visibleNotice"
        >
          <div class="absolute top-2 right-2 size-1.5 !bg-danger rounded-full"></div>
        </NuistIconButton>

        <!-- 聊天按钮 -->
        <NuistIconButton
          v-if="shouldShowChat"
          icon="ri:message-3-line"
          class="chat-button relative"
          @click="openChat"
        >
          <div
            v-if="displayUnreadTotal"
            class="chat-unread-badge absolute"
          >
            {{ displayUnreadTotal }}
          </div>
          <div v-else class="breathing-dot absolute top-2 right-2 size-1.5 !bg-success rounded-full"></div>
        </NuistIconButton>

        <!-- AI助手按钮 -->
        <NuistIconButton icon="ri:robot-line" class="ai-button" @click="openAiAssistant" />

        <!-- 下载管理按钮 -->
        <NuistIconButton icon="ri:download-line" class="download-btn" @click="openDownloadWindow" />

        <!-- 设置按钮 -->
        <div v-if="shouldShowSettings">
          <ElPopover :visible="showSettingGuide" placement="bottom-start" :width="190" :offset="0">
            <template #reference>
              <div class="flex-cc">
                <NuistIconButton icon="ri:settings-line" class="setting-btn" @click="openSetting" />
              </div>
            </template>
            <template #default>
              <p>
                {{ $t('topBar.guide.title')
                }}<span :style="{ color: systemThemeColor }"> {{ $t('topBar.guide.theme') }} </span
                >、 <span :style="{ color: systemThemeColor }"> {{ $t('topBar.guide.menu') }} </span
                >{{ $t('topBar.guide.description') }}
              </p>
            </template>
          </ElPopover>
        </div>

        <!-- 主题切换按钮 -->
        <NuistIconButton
          v-if="shouldShowThemeToggle"
          @click="themeAnimation"
          :icon="isDark ? 'ri:sun-fill' : 'ri:moon-line'"
        />

        <!-- 用户头像、菜单 -->
        <NuistUserMenu />

        <!-- 分隔线 -->
        <div class="window-divider"></div>

        <!-- 窗口控制按钮 -->
        <NuistIconButton
          icon="ri-subtract-line"
          class="window-control-btn"
          @click="minimizeWindow"
        />
        <NuistIconButton
          :icon="isMaximized ? 'ri:fullscreen-exit-line' : 'ri:fullscreen-fill'"
          :class="[!isMaximized ? 'full-screen-btn' : 'exit-full-screen-btn', 'window-control-btn']"
          @click="maximizeWindow"
        />
        <NuistIconButton
          icon="ri-close-line"
          class="window-control-btn close-btn"
          @click="closeWindow"
        />
      </div>
    </div>

    <!-- 标签页 -->
    <NuistWorkTab />

    <!-- 通知 -->
    <NuistNotification v-model:value="showNotice" />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useWindowSize } from '@vueuse/core'
import { LanguageEnum, MenuTypeEnum } from '@/enums/appEnum'
import { useSettingStore } from '@/store/modules/setting'
import { useUserStore } from '@/store/modules/user'
import { useChatNotificationStore } from '@/store/modules/chatNotification'
import { useMenuStore } from '@/store/modules/menu'
import AppConfig from '@/config'
import { languageOptions } from '@/locales'
import { mittBus } from '@/utils/sys'
import { themeAnimation } from '@/utils/ui/animation'
import { useCommon } from '@/hooks/core/useCommon'
import { useHeaderBar } from '@/hooks/core/useHeaderBar'
import NuistUserMenu from './widget/NuistUserMenu.vue'

defineOptions({ name: 'NuistHeaderBar' })

// 检测操作系统类型
const isWindows = navigator.userAgent.includes('Windows')

const router = useRouter()
const { locale } = useI18n()
const { width } = useWindowSize()

const settingStore = useSettingStore()
const userStore = useUserStore()
const chatNotificationStore = useChatNotificationStore()
const menuStore = useMenuStore()

// 顶部栏功能配置
const {
  shouldShowMenuButton,
  shouldShowRefreshButton,
  shouldShowFastEnter,
  shouldShowBreadcrumb,
  shouldShowGlobalSearch,
  shouldShowNotification,
  shouldShowChat,
  shouldShowLanguage,
  shouldShowSettings,
  shouldShowThemeToggle,
  fastEnterMinWidth: headerBarFastEnterMinWidth
} = useHeaderBar()

const { menuOpen, systemThemeColor, showSettingGuide, menuType, isDark, tabStyle } =
  storeToRefs(settingStore)

const { language } = storeToRefs(userStore)
const { displayUnreadTotal } = storeToRefs(chatNotificationStore)
const { menuList } = storeToRefs(menuStore)

const showNotice = ref(false)

// 菜单类型判断
const isLeftMenu = computed(() => menuType.value === MenuTypeEnum.LEFT)
const isDualMenu = computed(() => menuType.value === MenuTypeEnum.DUAL_MENU)
const isTopMenu = computed(() => menuType.value === MenuTypeEnum.TOP)
const isTopLeftMenu = computed(() => menuType.value === MenuTypeEnum.TOP_LEFT)

onMounted(() => {
  initLanguage()
  chatNotificationStore.connect()
  document.addEventListener('click', bodyCloseNotice)
  document.addEventListener('keydown', handleKeydown)
})

onUnmounted(() => {
  document.removeEventListener('click', bodyCloseNotice)
  document.removeEventListener('keydown', handleKeydown)
})

watch(
  () => userStore.accessToken,
  (token) => {
    if (token) {
      chatNotificationStore.connect()
      return
    }
    chatNotificationStore.disconnect()
    chatNotificationStore.clearAllLocal()
  }
)

const handleKeydown = (e: KeyboardEvent) => {
  if (e.ctrlKey && e.shiftKey && (e.key === 'K' || e.key === 'k')) {
    e.preventDefault()
    openAiAssistant()
  }
}

/**
 * 切换菜单显示/隐藏状态
 */
const visibleMenu = (): void => {
  settingStore.setMenuOpen(!menuOpen.value)
}

const { homePath } = useCommon()
const { refresh } = useCommon()

/**
 * 跳转到首页
 */
const toHome = (): void => {
  router.push(homePath.value)
}

/**
 * 刷新页面
 * @param {number} time - 延迟时间，默认为0毫秒
 */
const reload = (time: number = 0): void => {
  setTimeout(() => {
    refresh()
  }, time)
}

/**
 * 初始化语言设置
 */
const initLanguage = (): void => {
  locale.value = language.value
}

/**
 * 切换系统语言
 * @param {LanguageEnum} lang - 目标语言类型
 */
const changeLanguage = (lang: LanguageEnum): void => {
  if (locale.value === lang) return
  locale.value = lang
  userStore.setLanguage(lang)
  reload(50)
}

/**
 * 打开下载管理窗口
 */
const openDownloadWindow = (): void => {
  window.api?.openDownloadWindow()
}

/**
 * 打开设置面板
 */
const openSetting = (): void => {
  mittBus.emit('openSetting')

  // 隐藏设置引导提示
  if (showSettingGuide.value) {
    settingStore.hideSettingGuide()
  }
}

/**
 * 打开全局搜索对话框
 */
const openSearchDialog = (): void => {
  mittBus.emit('openSearchDialog')
}

/**
 * 点击页面其他区域关闭通知面板
 * @param {Event} e - 点击事件对象
 */
const bodyCloseNotice = (e: any): void => {
  if (!showNotice.value) return

  const target = e.target as HTMLElement

  // 检查是否点击了通知按钮或通知面板内部
  const isNoticeButton = target.closest('.notice-button')
  const isNoticePanel = target.closest('.nuist-notification-panel')

  if (!isNoticeButton && !isNoticePanel) {
    showNotice.value = false
  }
}

/**
 * 切换通知面板显示状态
 */
const visibleNotice = (): void => {
  showNotice.value = !showNotice.value
}

/**
 * 打开聊天窗口
 */
const openChat = (): void => {
  if (chatNotificationStore.unreadTotal > 0) {
    chatNotificationStore.notifyOtherWindows({ type: 'reload' })
  }
  window.api?.openChat()
}

const openAiAssistant = (): void => {
  window.api?.openAiAssistant()
}

/**
 * 窗口控制
 */
const isMaximized = ref(false)

const minimizeWindow = (): void => {
  window.api?.minimizeWindow()
}

const maximizeWindow = (): void => {
  window.api?.maximizeWindow()
  isMaximized.value = !isMaximized.value
}

const closeWindow = (): void => {
  window.api?.closeWindow()
}
</script>

<style lang="scss" scoped>
.header-bar {
  -webkit-app-region: drag;
}
</style>

<style lang="scss">
.header-bar button,
.header-bar .c-p,
.header-bar .el-dropdown,
.header-bar .el-popover,
.header-bar .el-menu,
.header-bar input {
  -webkit-app-region: no-drag;
}
</style>

<style lang="scss" scoped>
/* Custom animations */
@keyframes rotate180 {
  0% {
    transform: rotate(0);
  }

  100% {
    transform: rotate(180deg);
  }
}

@keyframes shake {
  0% {
    transform: rotate(0);
  }

  25% {
    transform: rotate(-5deg);
  }

  50% {
    transform: rotate(5deg);
  }

  75% {
    transform: rotate(-5deg);
  }

  100% {
    transform: rotate(0);
  }
}

@keyframes expand {
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(1.1);
  }

  100% {
    transform: scale(1);
  }
}

@keyframes shrink {
  0% {
    transform: scale(1);
  }

  50% {
    transform: scale(0.9);
  }

  100% {
    transform: scale(1);
  }
}

@keyframes moveUp {
  0% {
    transform: translateY(0);
  }

  50% {
    transform: translateY(-3px);
  }

  100% {
    transform: translateY(0);
  }
}

@keyframes breathing {
  0% {
    opacity: 0.4;
    transform: scale(0.9);
  }

  50% {
    opacity: 1;
    transform: scale(1.1);
  }

  100% {
    opacity: 0.4;
    transform: scale(0.9);
  }
}

/* Hover animation classes */
.refresh-btn:hover :deep(.nuist-svg-icon) {
  animation: rotate180 0.5s;
}

.language-btn:hover :deep(.nuist-svg-icon) {
  animation: moveUp 0.4s;
}

.setting-btn:hover :deep(.nuist-svg-icon) {
  animation: rotate180 0.5s;
}

.full-screen-btn:hover :deep(.nuist-svg-icon) {
  animation: expand 0.6s forwards;
}

.exit-full-screen-btn:hover :deep(.nuist-svg-icon) {
  animation: shrink 0.6s forwards;
}

.notice-button:hover :deep(.nuist-svg-icon) {
  animation: shake 0.5s ease-in-out;
}

.chat-button:hover :deep(.nuist-svg-icon) {
  animation: shake 0.5s ease-in-out;
}

/* Breathing animation for chat dot */
.breathing-dot {
  animation: breathing 1.5s ease-in-out infinite;
}

.chat-unread-badge {
  top: 0;
  right: 0;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border: 1px solid var(--default-bg-color);
  border-radius: 999px;
  background: rgb(from var(--el-color-danger) r g b / 92%);
  color: #fff;
  font-size: 9px;
  font-weight: 600;
  line-height: 10px;
  text-align: center;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transform: translate(10%, -10%);
}

/* Window control buttons */
.window-divider {
  width: 1px;
  height: 20px;
  margin: 0 0 0 8px;
  background-color: var(--nuist-gray-300);
}

.window-control-btn {
  margin-left: 2px;
  border-radius: 4px;
  transition: all 0.2s ease;

  &:hover :deep(.nuist-svg-icon) {
    color: var(--el-color-primary);
  }
}

.close-btn {
  margin-right: 20px;

  &:hover {
    background-color: var(--el-color-danger);

    :deep(.nuist-svg-icon) {
      color: #fff;
    }
  }
}

/* iPad breakpoint adjustments */
@media screen and (width <= 768px) {
  .logo2 {
    display: block !important;
  }
}

@media screen and (width <= 640px) {
  .btn-box {
    width: 40px;
  }
}
</style>
