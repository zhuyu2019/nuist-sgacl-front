import request from '@/utils/http'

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

export function uploadImage(file: File, category: string = 'file') {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('category', category)

  return request.post<{
    url: string
    fileName: string
  }>({
    url: '/api/file/upload',
    params: formData,
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  })
}
