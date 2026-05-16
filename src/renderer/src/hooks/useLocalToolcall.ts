import { ref } from 'vue'
import { useAiSettingsStore } from '@/store/modules/aiSettings'
import { useUserStore } from '@/store/modules/user'

interface ToolcallDelegate {
  tool_call_id: string
  name: string
  label: string
  icon: string
  arguments: { command: string; description: string; workdir: string }
  arguments_json: string
  is_sensitive: boolean
}

interface TerminalResult {
  tool_call_id: string
  status: string
  stdout: string
  stderr: string
  exit_code: number
  duration_ms: number
}

// Module-level singleton refs (shared across all callers)
const pendingDelegate = ref<ToolcallDelegate | null>(null)
const showConfirm = ref(false)
const confirmingDelegate = ref<ToolcallDelegate | null>(null)
let _onResultCallback: ((result: TerminalResult) => void) | null = null

export function useLocalToolcall() {
  const getApiBaseUrl = (): string => {
    try {
      const url = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_PROXY_URL || ''
      return url.replace(/\/+$/, '')
    } catch {
      return ''
    }
  }

  const getToken = (): string => {
    try {
      const userStore = useUserStore()
      return userStore.accessToken || ''
    } catch {
      return ''
    }
  }

  /** 注册终端结果回调，由 useChat 调用以更新消息中的终端段 */
  const setOnResultCallback = (cb: (result: TerminalResult) => void) => {
    _onResultCallback = cb
  }

  const onDelegate = (data: ToolcallDelegate) => {
    pendingDelegate.value = data
    const aiSettings = useAiSettingsStore()
    const permission = aiSettings.getContextSettings('global').terminalPermission

    if (permission === 'disabled') return

    if (permission === 'trust' && !data.is_sensitive) {
      executeAndSubmit(data)
      return
    }

    confirmingDelegate.value = data
    showConfirm.value = true
  }

  const confirmAndExecute = async () => {
    if (!confirmingDelegate.value) return
    showConfirm.value = false
    const data = confirmingDelegate.value
    confirmingDelegate.value = null
    await executeAndSubmit(data)
  }

  const cancelExecute = async () => {
    if (!confirmingDelegate.value) return
    showConfirm.value = false
    const data = confirmingDelegate.value
    confirmingDelegate.value = null
    const result: TerminalResult = {
      tool_call_id: data.tool_call_id,
      status: 'cancelled',
      stdout: '',
      stderr: '用户已取消命令执行',
      exit_code: -1,
      duration_ms: 0
    }
    // 先更新 UI，再异步提交
    _onResultCallback?.(result)
    submitResult(data.tool_call_id, result)
  }

  const executeAndSubmit = async (data: ToolcallDelegate) => {
    try {
      const startTime = Date.now()
      const result = await window.api.executeLocalTool({
        command: data.arguments.command,
        workdir: data.arguments.workdir || undefined
      })
      const durationMs = Date.now() - startTime

      const terminalResult: TerminalResult = {
        tool_call_id: data.tool_call_id,
        status: result.exitCode === 0 ? 'done' : 'error',
        stdout: result.stdout,
        stderr: result.stderr,
        exit_code: result.exitCode,
        duration_ms: durationMs
      }

      // 先更新前端终端段 UI，不等 HTTP POST
      _onResultCallback?.(terminalResult)
      // 再异步提交结果给后端（不 await，避免阻塞 UI 更新）
      submitResult(data.tool_call_id, terminalResult)
    } catch (err: any) {
      console.error('[local-tool] execute error:', err)
      const terminalResult: TerminalResult = {
        tool_call_id: data.tool_call_id,
        status: 'error',
        stdout: '',
        stderr: err.message || 'Execution failed',
        exit_code: 1,
        duration_ms: 0
      }
      _onResultCallback?.(terminalResult)
      submitResult(data.tool_call_id, terminalResult)
    }
  }

  const submitResult = async (
    callId: string,
    result: { status: string; stdout: string; stderr: string; exit_code: number; duration_ms: number }
  ) => {
    try {
      const baseUrl = getApiBaseUrl()
      const url = baseUrl ? `${baseUrl}/api/ai/toolcall-result` : '/api/ai/toolcall-result'
      const token = getToken()

      await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          call_id: callId,
          ...result
        })
      })
    } catch (err) {
      console.error('[local-tool] submit result error:', err)
    }
  }

  return {
    pendingDelegate,
    showConfirm,
    confirmingDelegate,
    onDelegate,
    setOnResultCallback,
    confirmAndExecute,
    cancelExecute
  }
}
