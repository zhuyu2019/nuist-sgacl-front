import request from '@/utils/http'

export function fetchLogin(params: Api.Auth.LoginParams) {
  return request.post<Api.Auth.LoginResponse>({
    url: '/api/auth/login',
    params
  })
}

export function fetchGetUserInfo() {
  return request.get<Api.Auth.UserInfo>({
    url: '/api/user/info'
  })
}

export function fetchRefreshToken(refreshToken: string) {
  return request.post<Api.Auth.LoginResponse>({
    url: '/api/auth/refresh',
    params: { refreshToken },
    showErrorMessage: false,
    _skipRefresh: true
  } as any)
}

export function fetchLogout() {
  return request.post({
    url: '/api/auth/logout',
    showErrorMessage: false
  })
}
