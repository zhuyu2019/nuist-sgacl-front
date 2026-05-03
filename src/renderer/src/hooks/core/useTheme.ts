/**
 * useTheme - 系统主题管理
 *
 * 提供完整的主题切换和管理功能，支持亮色、暗色和自动模式。
 * 自动处理主题切换时的过渡效果，确保切换流畅无闪烁。
 *
 * ## 主要功能
 *
 * 1. 主题切换 - 支持亮色、暗色、自动三种主题模式
 * 2. 自动模式 - 根据系统偏好自动切换主题
 * 3. 颜色适配 - 自动调整主题色的明暗变体（9 个层级）
 * 4. 过渡优化 - 切换时临时禁用过渡效果，避免闪烁
 * 5. 状态持久化 - 主题设置自动保存到 store
 *
 * ## 使用示例
 *
 * ```typescript
 * const { switchThemeStyles } = useTheme()
 *
 * // 切换到暗色主题
 * switchThemeStyles(SystemThemeEnum.DARK)
 *
 * // 切换到亮色主题
 * switchThemeStyles(SystemThemeEnum.LIGHT)
 *
 * // 切换到自动模式（跟随系统）
 * switchThemeStyles(SystemThemeEnum.AUTO)
 * ```
 *
 * @module useTheme
 * @author Art Design Pro Team
 */

import { useSettingStore } from '@/store/modules/setting'
import { SystemThemeEnum } from '@/enums/appEnum'
import AppConfig from '@/config'
import { SystemThemeTypes } from '@/types/store'
import { getDarkColor, getLightColor, setElementThemeColor } from '@/utils/ui'
import { usePreferredDark } from '@vueuse/core'
import { watch } from 'vue'

function syncThemeToMain(themeMode: SystemThemeEnum): void {
  if (window.api?.setTheme) {
    window.api.setTheme(themeMode)
  }
}

export function useTheme() {
  const settingStore = useSettingStore()

  const disableTransitions = () => {
    const style = document.createElement('style')
    style.setAttribute('id', 'disable-transitions')
    style.textContent = '* { transition: none !important; }'
    document.head.appendChild(style)
  }

  const enableTransitions = () => {
    const style = document.getElementById('disable-transitions')
    if (style) {
      style.remove()
    }
  }

  const setSystemTheme = (theme: SystemThemeEnum, themeMode?: SystemThemeEnum) => {
    disableTransitions()

    const el = document.getElementsByTagName('html')[0]
    const isDark = theme === SystemThemeEnum.DARK

    if (!themeMode) {
      themeMode = theme
    }

    const currentTheme = AppConfig.systemThemeStyles[theme as keyof SystemThemeTypes]

    if (currentTheme) {
      el.setAttribute('class', currentTheme.className)
    }

    const primary = settingStore.systemThemeColor

    for (let i = 1; i <= 9; i++) {
      document.documentElement.style.setProperty(
        `--el-color-primary-light-${i}`,
        isDark ? `${getDarkColor(primary, i / 10)}` : `${getLightColor(primary, i / 10)}`
      )
    }

    settingStore.setGlopTheme(theme, themeMode)

    syncThemeToMain(themeMode)

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        enableTransitions()
      })
    })
  }

  const prefersDark = usePreferredDark()

  const setSystemAutoTheme = () => {
    const theme = prefersDark.value ? SystemThemeEnum.DARK : SystemThemeEnum.LIGHT
    setSystemTheme(theme, SystemThemeEnum.AUTO)
  }

  const switchThemeStyles = (theme: SystemThemeEnum) => {
    if (theme === SystemThemeEnum.AUTO) {
      setSystemAutoTheme()
    } else {
      setSystemTheme(theme)
    }
  }

  return {
    setSystemTheme,
    setSystemAutoTheme,
    switchThemeStyles,
    prefersDark
  }
}

export function syncThemeFromStorage() {
  const el = document.documentElement
  const settingKey = Object.keys(localStorage).find((k) => /^sys-v.+-setting$/.test(k))
  if (!settingKey) return

  try {
    const stored = JSON.parse(localStorage.getItem(settingKey) || '{}')
    const {
      systemThemeMode,
      systemThemeType,
      systemThemeColor,
      customRadius,
      boxBorderMode,
      colorWeak
    } = stored

    let actualTheme = systemThemeType || 'light'
    if (systemThemeMode === 'auto') {
      actualTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }

    el.setAttribute('class', actualTheme === 'dark' ? 'dark' : '')
    el.style.setProperty('--custom-radius', `${customRadius || '0.75'}rem`)

    const boxMode = boxBorderMode ? 'border-mode' : 'shadow-mode'
    el.setAttribute('data-box-mode', boxMode)

    if (colorWeak) {
      el.classList.add('color-weak')
    } else {
      el.classList.remove('color-weak')
    }

    const primary = systemThemeColor || '#1677ff'

    const settingStore = useSettingStore()
    settingStore.systemThemeType = actualTheme
    settingStore.systemThemeMode = systemThemeMode || actualTheme

    setElementThemeColor(primary)

    if (systemThemeMode) {
      syncThemeToMain(systemThemeMode as SystemThemeEnum)
    }
  } catch {
    // 静默失败
  }
}

export function initializeTheme() {
  const settingStore = useSettingStore()
  const prefersDark = usePreferredDark()

  const applyThemeByMode = () => {
    const el = document.getElementsByTagName('html')[0]
    let actualTheme = settingStore.systemThemeType

    if (settingStore.systemThemeMode === SystemThemeEnum.AUTO) {
      actualTheme = prefersDark.value ? SystemThemeEnum.DARK : SystemThemeEnum.LIGHT
      settingStore.systemThemeType = actualTheme
    }

    const currentTheme = AppConfig.systemThemeStyles[actualTheme as keyof SystemThemeTypes]
    if (currentTheme) {
      el.setAttribute('class', currentTheme.className)
    }

    setElementThemeColor(settingStore.systemThemeColor)

    document.documentElement.style.setProperty('--custom-radius', `${settingStore.customRadius}rem`)

    const boxMode = settingStore.boxBorderMode ? 'border-mode' : 'shadow-mode'
    el.setAttribute('data-box-mode', boxMode)

    if (settingStore.colorWeak) {
      el.classList.add('color-weak')
    } else {
      el.classList.remove('color-weak')
    }
  }

  applyThemeByMode()

  syncThemeToMain(settingStore.systemThemeMode)

  if (settingStore.systemThemeMode === SystemThemeEnum.AUTO) {
    watch(
      prefersDark,
      () => {
        if (settingStore.systemThemeMode === SystemThemeEnum.AUTO) {
          applyThemeByMode()
        }
      },
      { immediate: false }
    )
  }
}
