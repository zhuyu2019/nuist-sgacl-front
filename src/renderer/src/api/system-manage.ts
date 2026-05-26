import request from '@/utils/http'

// ==================== 用户管理 ====================

// 获取用户列表
export function fetchGetUserList(params: Api.SystemManage.UserSearchParams) {
  return request.get<Api.SystemManage.UserList>({
    url: '/api/user/list',
    params
  })
}

// 创建用户
export function fetchCreateUser(params: {
  userName: string
  realName?: string
  nickName?: string
  email?: string
  phone?: string
  gender?: number
  status?: number
  avatar?: string
  address?: string
}) {
  return request.post({
    url: '/api/user',
    params
  })
}

// 更新用户
export function fetchUpdateUser(
  userId: string,
  params: {
    userName?: string
    realName?: string
    nickName?: string
    email?: string
    phone?: string
    gender?: number
    status?: number
    avatar?: string
    address?: string
  }
) {
  return request.put({
    url: `/api/user/${userId}`,
    params
  })
}

// 删除用户
export function fetchDeleteUser(userId: string) {
  return request.del({
    url: `/api/user/${userId}`
  })
}

// ==================== 字典管理 ====================

// 获取字典类型列表
export function fetchGetDictTypeList(params: Api.SystemManage.DictTypeSearchParams) {
  return request.get<Api.SystemManage.DictTypeList>({
    url: '/api/dict/type/list',
    params
  })
}

// 获取所有字典类型（下拉选择）
export function fetchGetAllDictTypes() {
  return request.get<Api.SystemManage.DictTypeListItem[]>({
    url: '/api/dict/type/all'
  })
}

// 创建字典类型
export function fetchCreateDictType(params: {
  dictName: string
  dictType: string
  status?: number
  sortOrder?: number
  remark?: string
}) {
  return request.post({
    url: '/api/dict/type',
    params
  })
}

// 更新字典类型
export function fetchUpdateDictType(
  typeId: string,
  params: {
    dictName?: string
    dictType?: string
    status?: number
    sortOrder?: number
    remark?: string
  }
) {
  return request.put({
    url: `/api/dict/type/${typeId}`,
    params
  })
}

// 删除字典类型
export function fetchDeleteDictType(typeId: string) {
  return request.del({
    url: `/api/dict/type/${typeId}`
  })
}

// 获取字典数据列表
export function fetchGetDictDataList(params: Api.SystemManage.DictDataSearchParams) {
  return request.get<Api.SystemManage.DictDataList>({
    url: '/api/dict/data/list',
    params
  })
}

// 根据字典类型获取数据
export function fetchGetDictDataByType(dictType: string) {
  return request.get<Api.SystemManage.DictDataListItem[]>({
    url: `/api/dict/data/by-type/${dictType}`
  })
}

// 创建字典数据
export function fetchCreateDictData(params: {
  dictTypeId: string
  dictLabel: string
  dictValue: string
  sortOrder?: number
  status?: number
  cssClass?: string
  listClass?: string
  remark?: string
}) {
  return request.post({
    url: '/api/dict/data',
    params
  })
}

// 更新字典数据
export function fetchUpdateDictData(
  dataId: string,
  params: {
    dictTypeId?: string
    dictLabel?: string
    dictValue?: string
    sortOrder?: number
    status?: number
    cssClass?: string
    listClass?: string
    remark?: string
  }
) {
  return request.put({
    url: `/api/dict/data/${dataId}`,
    params
  })
}

// 删除字典数据
export function fetchDeleteDictData(dataId: string) {
  return request.del({
    url: `/api/dict/data/${dataId}`
  })
}
