import * as monaco from 'monaco-editor'
import { watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useSettingStore } from '@/store/modules/setting'

export function useMonacoTheme(
  editorInstance: { value: monaco.editor.IStandaloneCodeEditor | null },
  currentTheme: { value: string }
) {
  const readCssVar = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim()

  const defineCustomThemes = () => {
    monaco.editor.defineTheme('nuist-light', {
      base: 'vs',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': readCssVar('--default-box-color') || '#ffffff'
      }
    })
    monaco.editor.defineTheme('nuist-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [],
      colors: {
        'editor.background': readCssVar('--default-box-color') || '#1e1e1e'
      }
    })
  }

  const settingStore = useSettingStore()
  const { isDark } = storeToRefs(settingStore)

  watch(
    isDark,
    (val) => {
      const theme = val ? 'nuist-dark' : 'nuist-light'
      if (currentTheme.value === theme) return
      defineCustomThemes()
      currentTheme.value = theme
      monaco.editor.setTheme(theme)
      if (editorInstance.value) {
        editorInstance.value.updateOptions({ theme })
        const domNode = editorInstance.value.getDomNode()
        if (domNode) {
          domNode.classList.remove('vs', 'vs-dark')
          domNode.classList.add(val ? 'vs-dark' : 'vs')
        }
      }
    },
    { immediate: true }
  )

  return { defineCustomThemes, isDark }
}
