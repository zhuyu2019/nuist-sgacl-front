import axios, { AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import { useUserStore } from '@/store/modules/user'
import { ApiStatus } from './status'
import { HttpError, handleError, showError, showSuccess } from './error'
import { $t } from '@/locales'
import { BaseResponse } from '@/types'

const REQUEST_TIMEOUT = 15000
const LOGOUT_DELAY = 500
const MAX_RETRIES = 0
const RETRY_DELAY = 1000
const UNAUTHORIZED_DEBOUNCE_TIME = 3000

let isUnauthorizedErrorShown = false
let unauthorizedTimer: NodeJS.Timeout | null = null

let isRefreshing = false
let refreshSubscribers: Array<(token: string) => void> = []

interface ExtendedAxiosRequestConfig extends AxiosRequestConfig {
  showErrorMessage?: boolean
  showSuccessMessage?: boolean
  _skipRefresh?: boolean
  _retry?: boolean
}

const { VITE_API_URL, VITE_WITH_CREDENTIALS } = import.meta.env

const axiosInstance = axios.create({
  timeout: REQUEST_TIMEOUT,
  baseURL: VITE_API_URL,
  withCredentials: VITE_WITH_CREDENTIALS === 'true',
  validateStatus: (status) => status >= 200 && status < 300,
  transformResponse: [
    (data, headers) => {
      const contentType = headers['content-type'] as string | undefined
      if (contentType?.includes('application/json')) {
        try {
          return JSON.parse(data)
        } catch {
          return data
        }
      }
      return data
    }
  ]
})

axiosInstance.interceptors.request.use(
  (request: InternalAxiosRequestConfig) => {
    const { accessToken } = useUserStore()
    if (accessToken) request.headers.set('Authorization', accessToken)

    if (request.data && !(request.data instanceof FormData) && !request.headers['Content-Type']) {
      request.headers.set('Content-Type', 'application/json')
      request.data = JSON.stringify(request.data)
    }

    return request
  },
  (error) => {
    showError(createHttpError($t('httpMsg.requestConfigError'), ApiStatus.error))
    return Promise.reject(error)
  }
)

axiosInstance.interceptors.response.use(
  (response: AxiosResponse<BaseResponse>) => {
    const { code, msg } = response.data
    if (code === ApiStatus.success) return response
    if (code === ApiStatus.unauthorized) {
      handleUnauthorizedError(msg, response.config as ExtendedAxiosRequestConfig)
    }
    throw createHttpError(msg || $t('httpMsg.requestFailed'), code)
  },
  (error) => {
    if (error.response?.status === ApiStatus.unauthorized) {
      handleUnauthorizedError(undefined, error.config as ExtendedAxiosRequestConfig)
      return Promise.reject(error)
    }
    return Promise.reject(handleError(error))
  }
)

function createHttpError(message: string, code: number): HttpError {
  return new HttpError(message, code)
}

async function handleUnauthorizedError(
  message?: string,
  originalConfig?: ExtendedAxiosRequestConfig
): Promise<AxiosResponse> {
  const error = createHttpError(message || $t('httpMsg.unauthorized'), ApiStatus.unauthorized)

  if (originalConfig?._skipRefresh || originalConfig?._retry) {
    if (!isUnauthorizedErrorShown) {
      isUnauthorizedErrorShown = true
      logOut()
      unauthorizedTimer = setTimeout(resetUnauthorizedError, UNAUTHORIZED_DEBOUNCE_TIME)
      showError(error, true)
    }
    throw error
  }

  const userStore = useUserStore()
  if (!userStore.refreshToken) {
    if (!isUnauthorizedErrorShown) {
      isUnauthorizedErrorShown = true
      logOut()
      unauthorizedTimer = setTimeout(resetUnauthorizedError, UNAUTHORIZED_DEBOUNCE_TIME)
      showError(error, true)
    }
    throw error
  }

  if (!isRefreshing) {
    isRefreshing = true
    try {
      const { fetchRefreshToken } = await import('@/api/auth')
      const result = await fetchRefreshToken(userStore.refreshToken)
      userStore.setToken(result.token, result.refreshToken)

      refreshSubscribers.forEach((cb) => cb(result.token))
      refreshSubscribers = []
      isRefreshing = false
      resetUnauthorizedError()

      if (originalConfig) {
        originalConfig._retry = true
        originalConfig.headers = originalConfig.headers || {}
        originalConfig.headers['Authorization'] = result.token
        return await axiosInstance(originalConfig)
      }
    } catch {
      isRefreshing = false
      refreshSubscribers = []
      if (!isUnauthorizedErrorShown) {
        isUnauthorizedErrorShown = true
        logOut()
        unauthorizedTimer = setTimeout(resetUnauthorizedError, UNAUTHORIZED_DEBOUNCE_TIME)
        showError(error, true)
      }
      throw error
    }
  }

  return new Promise<AxiosResponse>((resolve, reject) => {
    refreshSubscribers.push((newToken: string) => {
      if (originalConfig) {
        originalConfig._retry = true
        originalConfig.headers = originalConfig.headers || {}
        originalConfig.headers['Authorization'] = newToken
        resolve(axiosInstance(originalConfig))
      } else {
        reject(error)
      }
    })
  })
}

function resetUnauthorizedError(): void {
  isUnauthorizedErrorShown = false
  if (unauthorizedTimer) clearTimeout(unauthorizedTimer)
  unauthorizedTimer = null
}

function logOut(): void {
  setTimeout(() => {
    useUserStore().logOut()
  }, LOGOUT_DELAY)
}

function shouldRetry(statusCode: number): boolean {
  return [
    ApiStatus.requestTimeout,
    ApiStatus.internalServerError,
    ApiStatus.badGateway,
    ApiStatus.serviceUnavailable,
    ApiStatus.gatewayTimeout
  ].includes(statusCode)
}

async function retryRequest<T>(
  config: ExtendedAxiosRequestConfig,
  retries: number = MAX_RETRIES
): Promise<T> {
  try {
    return await request<T>(config)
  } catch (error) {
    if (retries > 0 && error instanceof HttpError && shouldRetry(error.code)) {
      await delay(RETRY_DELAY)
      return retryRequest<T>(config, retries - 1)
    }
    throw error
  }
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function request<T = any>(config: ExtendedAxiosRequestConfig): Promise<T> {
  if (
    ['POST', 'PUT'].includes(config.method?.toUpperCase() || '') &&
    config.params &&
    !config.data
  ) {
    config.data = config.params
    config.params = undefined
  }

  try {
    const res = await axiosInstance.request<BaseResponse<T>>(config)

    if (config.showSuccessMessage && res.data.msg) {
      showSuccess(res.data.msg)
    }

    return res.data.data as T
  } catch (error) {
    if (error instanceof HttpError && error.code !== ApiStatus.unauthorized) {
      const showMsg = config.showErrorMessage !== false
      showError(error, showMsg)
    }
    return Promise.reject(error)
  }
}

const api = {
  get<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'GET' })
  },
  post<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'POST' })
  },
  put<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'PUT' })
  },
  del<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>({ ...config, method: 'DELETE' })
  },
  request<T>(config: ExtendedAxiosRequestConfig) {
    return retryRequest<T>(config)
  }
}

export default api
