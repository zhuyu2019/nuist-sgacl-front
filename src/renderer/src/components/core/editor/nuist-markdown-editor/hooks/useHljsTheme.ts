import { watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useSettingStore } from '@/store/modules/setting'

export function useHljsTheme() {
  const settingStore = useSettingStore()
  const { isDark } = storeToRefs(settingStore)

  const loadHljsTheme = async (dark: boolean) => {
    const existing = document.getElementById('nuist-hljs-theme')
    if (existing) existing.remove()

    const css = dark
      ? (await import('highlight.js/styles/github-dark.min.css?inline')).default
      : (await import('highlight.js/styles/github.min.css?inline')).default

    const style = document.createElement('style')
    style.id = 'nuist-hljs-theme'
    style.textContent = css
    document.head.appendChild(style)
  }

  watch(isDark, (val) => {
    loadHljsTheme(val)
  })

  return { loadHljsTheme, isDark }
}
