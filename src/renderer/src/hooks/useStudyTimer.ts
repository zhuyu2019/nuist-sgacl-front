import { ref, computed } from 'vue'
import {
  fetchStartStudy,
  fetchHeartbeat,
  fetchEndStudy
} from '@/api/study-manage'

const HEARTBEAT_INTERVAL = 30000
const MIN_DURATION = 60

export function useStudyTimer(
  resourceType: 'paper' | 'note',
  resourceId: string
) {
  const duration = ref(0)
  const isRunning = ref(false)
  const isPaused = ref(false)

  let startTime: Date | null = null
  let heartbeatTimer: NodeJS.Timeout | null = null
  let durationTimer: NodeJS.Timeout | null = null
  let isListenerAdded = false

  const handleVisibilityChange = () => {
    if (!isRunning.value) return
    if (document.hidden) {
      pauseSession()
    } else {
      resumeSession()
    }
  }

  const startSession = async () => {
    if (isRunning.value) return

    try {
      startTime = new Date()
      isRunning.value = true
      isPaused.value = false
      duration.value = 0

      await fetchStartStudy({ resourceType, resourceId })

      if (!isListenerAdded) {
        document.addEventListener('visibilitychange', handleVisibilityChange)
        isListenerAdded = true
      }

      startHeartbeat()
      startDurationCounter()
    } catch (error) {
      console.error('[学习计时器] 开始学习会话失败:', error)
      isRunning.value = false
    }
  }

  const startHeartbeat = () => {
    heartbeatTimer = setInterval(async () => {
      if (!isRunning.value || isPaused.value) return
      if (document.hidden) return

      try {
        await fetchHeartbeat({ resourceType, resourceId, duration: duration.value })
      } catch (error) {
        console.error('[学习计时器] 心跳更新失败:', error)
      }
    }, HEARTBEAT_INTERVAL)
  }

  const startDurationCounter = () => {
    durationTimer = setInterval(() => {
      if (!isRunning.value || isPaused.value) return
      duration.value++
    }, 1000)
  }

  const pauseSession = () => {
    isPaused.value = true
  }

  const resumeSession = () => {
    isPaused.value = false
  }

  const endSession = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
    if (durationTimer) {
      clearInterval(durationTimer)
      durationTimer = null
    }

    if (isListenerAdded) {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      isListenerAdded = false
    }

    if (startTime && duration.value >= MIN_DURATION) {
      fetchEndStudy({ resourceType, resourceId, duration: duration.value })
    }

    isRunning.value = false
    isPaused.value = false
    startTime = null
    duration.value = 0
  }

  const formatDuration = (seconds: number) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    if (h > 0) return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
  }

  return {
    duration,
    isRunning,
    isPaused,
    formattedDuration: computed(() => formatDuration(duration.value)),
    startSession,
    endSession,
    pauseSession,
    resumeSession
  }
}
