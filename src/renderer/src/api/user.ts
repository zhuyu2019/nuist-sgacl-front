import request from '@/utils/http'

/**
 * 更新当前用户个人信息
 * @param params 个人信息参数
 */
export function updateUserProfile(params: {
  realName?: string
  nickName?: string
  email?: string
  phone?: string
  gender?: number
  address?: string
  introduction?: string
  avatar?: string
}) {
  return request.put({
    url: '/api/user/profile/me',
    params
  })
}

/**
 * 修改当前用户密码
 * @param params 密码参数
 */
export function updateUserPassword(params: {
  oldPassword: string
  newPassword: string
  confirmPassword: string
}) {
  return request.put({
    url: '/api/user/password/me',
    params
  })
}
