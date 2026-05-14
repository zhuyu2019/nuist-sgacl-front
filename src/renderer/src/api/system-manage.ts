import request from '@/utils/http'
import { AppRouteRecord } from '@/types/router'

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
  roleIds?: string[]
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
    roleIds?: string[]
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

// ==================== 角色管理 ====================

// 获取角色列表
export function fetchGetRoleList(params: Api.SystemManage.RoleSearchParams) {
  return request.get<Api.SystemManage.RoleList>({
    url: '/api/role/list',
    params
  })
}

// 创建角色
export function fetchCreateRole(params: {
  roleName: string
  roleCode: string
  description?: string
  sortOrder?: number
  enabled?: boolean
}) {
  return request.post({
    url: '/api/role',
    params
  })
}

// 更新角色
export function fetchUpdateRole(
  roleId: string,
  params: {
    roleName?: string
    roleCode?: string
    description?: string
    sortOrder?: number
    enabled?: boolean
  }
) {
  return request.put({
    url: `/api/role/${roleId}`,
    params
  })
}

// 删除角色
export function fetchDeleteRole(roleId: string) {
  return request.del({
    url: `/api/role/${roleId}`
  })
}

// 获取角色的菜单权限
export function fetchGetRoleMenus(roleId: string) {
  return request.get<string[]>({
    url: `/api/role/${roleId}/menus`
  })
}

// 分配角色的菜单权限
export function fetchAssignRoleMenus(roleId: string, menuIds: string[]) {
  return request.put({
    url: `/api/role/${roleId}/menus`,
    params: { menuIds }
  })
}

// ==================== 菜单管理 ====================

// 获取菜单树（用于菜单管理）
export function fetchGetMenuTree() {
  return request.get<Api.SystemManage.MenuTreeItem[]>({
    url: '/api/menu/tree'
  })
}

// 获取前端路由菜单（用于侧边栏）
export function fetchGetMenuList() {
  return request.get<AppRouteRecord[]>({
    url: '/api/menu/list'
  })
}

// 创建菜单
export function fetchCreateMenu(params: {
  parentId?: string
  menuName: string
  menuType?: number
  path?: string
  component?: string
  icon?: string
  sortOrder?: number
  status?: number
  isHide?: number
  isHideTab?: number
  permission?: string
}) {
  return request.post({
    url: '/api/menu',
    params
  })
}

// 更新菜单
export function fetchUpdateMenu(
  menuId: string,
  params: {
    parentId?: string
    menuName?: string
    menuType?: number
    path?: string
    component?: string
    icon?: string
    sortOrder?: number
    status?: number
    isHide?: number
    isHideTab?: number
    permission?: string
  }
) {
  return request.put({
    url: `/api/menu/${menuId}`,
    params
  })
}

// 删除菜单
export function fetchDeleteMenu(menuId: string) {
  return request.del({
    url: `/api/menu/${menuId}`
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

// ==================== 系统监控 ====================

export function fetchGetSystemResources() {
  return request.get({ url: '/api/monitor/resources' })
}

export function fetchGetRedisStatus() {
  return request.get({ url: '/api/monitor/redis' })
}

export function fetchGetApiStats() {
  return request.get({ url: '/api/monitor/api-stats' })
}

export function fetchGetAllMonitorData() {
  return request.get({ url: '/api/monitor/all' })
}
