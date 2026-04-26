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

/**
 * 获取当前用户标签
 */
export function getUserTags() {
  return request.get<Api.TagItem[]>({
    url: '/api/user/tags/me'
  })
}

/**
 * 更新当前用户标签（全量更新）
 * @param tags 标签列表
 */
export function updateUserTags(tags: Api.TagItem[]) {
  return request.put<Api.TagItem[]>({
    url: '/api/user/tags/me',
    params: { tags }
  })
}

/**
 * 添加单个标签
 * @param tag 标签对象
 */
export function addUserTag(tag: Api.TagItem) {
  return request.post<Api.TagItem[]>({
    url: '/api/user/tags/me',
    params: tag
  })
}

/**
 * 删除单个标签
 * @param tagName 标签名称
 */
export function deleteUserTag(tagName: string) {
  return request.del<Api.TagItem[]>({
    url: `/api/user/tags/me/${encodeURIComponent(tagName)}`
  })
}
