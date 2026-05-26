import { ref, onMounted, onUnmounted } from 'vue'

export interface OpenCodeState {
  status: 'stopped' | 'starting' | 'running' | 'error'
  port: number
  pid: number | null
  logs: string[]
  error: string | null
}

export function useOpenCode() {
  const state = ref<OpenCodeState>({ status: 'stopped', port: 4096, pid: null, logs: [], error: null })
  const loading = ref(false)

  async function start(port?: number): Promise<void> {
    loading.value = true
    state.value.status = 'starting'
    state.value.error = null
    try {
      const result = await window.api.opencodeStart(port ?? state.value.port)
      if (result.status === 'error') { state.value.status = 'error'; state.value.error = result.message ?? '启动失败' }
      else { state.value.status = 'running'; state.value.port = result.port ?? state.value.port; state.value.pid = result.pid ?? null }
    } catch (e: unknown) { state.value.status = 'error'; state.value.error = e instanceof Error ? e.message : '启动异常' }
    finally { loading.value = false }
  }

  async function stop(): Promise<void> {
    loading.value = true
    try { await window.api.opencodeStop(); state.value.status = 'stopped'; state.value.pid = null }
    catch { state.value.status = 'error'; state.value.error = '停止失败' }
    finally { loading.value = false }
  }

  async function refreshStatus(): Promise<void> {
    try {
      const result = await window.api.opencodeStatus()
      if (result.status === 'running') { state.value.status = 'running'; state.value.port = result.port ?? state.value.port; state.value.pid = result.pid ?? null }
      else { state.value.status = 'stopped'; state.value.pid = null }
    } catch { /* ignore */ }
  }

  function clearLogs(): void { state.value.logs = [] }

  onMounted(() => {
    window.api.onOpenCodeLog((log) => {
      state.value.logs.push(log)
      if (state.value.logs.length > 1000) state.value.logs.splice(0, 200)
    })
    window.api.onOpenCodeStopped((code) => {
      state.value.status = 'stopped'; state.value.pid = null
      state.value.logs.push('[进程退出，退出码: ' + code + ']')
    })
  })
  onUnmounted(() => window.api.removeOpenCodeListeners())

  return { state, loading, start, stop, refreshStatus, clearLogs }
}
