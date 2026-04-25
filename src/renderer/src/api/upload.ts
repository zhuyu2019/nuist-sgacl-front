import request from '@/utils/http'

/**
 * 上传用户头像
 * @param file 头像文件
 */
export function uploadAvatar(file: File) {
  const formData = new FormData()
  formData.append('file', file)
  
  return request.post<{
    avatarUrl: string
  }>({
    url: '/api/user/avatar/me',
    params: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}
