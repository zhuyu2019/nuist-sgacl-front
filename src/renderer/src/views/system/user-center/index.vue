<!-- 个人中心页面 -->
<template>
  <div class="w-full h-full p-0 bg-transparent border-none shadow-none">
    <div class="relative flex-b mt-2.5 max-md:block max-md:mt-1">
      <div class="w-112 mr-5 max-md:w-full max-md:mr-0">
        <div class="nuist-card-sm relative p-9 pb-6 overflow-hidden text-center">
          <img class="absolute top-0 left-0 w-full h-50 object-cover" src="@imgs/user/bg.webp" />
          <div class="relative z-10 w-20 h-20 mt-30 mx-auto">
            <img
              class="w-full h-full object-cover border-2 border-white rounded-full cursor-pointer"
              :src="avatarUrl"
              @click="triggerAvatarUpload"
            />
            <input
              ref="avatarInput"
              type="file"
              accept="image/*"
              class="hidden"
              @change="handleAvatarChange"
            />
            <div
              class="absolute bottom-0 right-0 w-6 h-6 bg-primary rounded-full flex items-center justify-center cursor-pointer"
              @click="triggerAvatarUpload"
            >
              <NuistSvgIcon icon="ri:camera-line" class="text-white text-xs" />
            </div>
          </div>
          <h2 class="mt-5 text-xl font-normal">{{ userInfo.userName || '-' }}</h2>
          <p class="mt-5 text-sm">{{ userInfo.introduction || '专注于用户体验跟视觉设计' }}</p>

          <div class="w-75 mx-auto mt-7.5 text-left">
            <div class="mt-2.5">
              <NuistSvgIcon icon="ri:mail-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ userInfo.email || '-' }}</span>
            </div>
            <div class="mt-2.5">
              <NuistSvgIcon icon="ri:user-3-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ userInfo.realName || '-' }}</span>
            </div>
            <div class="mt-2.5">
              <NuistSvgIcon icon="ri:map-pin-line" class="text-g-700" />
              <span class="ml-2 text-sm">{{ userInfo.address || '-' }}</span>
            </div>
            <div class="mt-2.5">
              <NuistSvgIcon icon="ri:dribbble-fill" class="text-g-700" />
              <span class="ml-2 text-sm">{{ userInfo.role || '-' }}</span>
            </div>
          </div>

          <div class="mt-10">
            <h3 class="text-sm font-medium">标签</h3>
            <div class="flex flex-wrap justify-center mt-3.5">
              <div
                v-for="item in tags"
                :key="item.name"
                class="py-1 px-1.5 mr-2.5 mb-2.5 text-xs border rounded cursor-pointer transition-opacity hover:opacity-80"
                :style="{
                  backgroundColor: item.color + '20',
                  borderColor: item.color,
                  color: item.color
                }"
                @click="handleTagClick(item)"
                title="点击删除标签"
              >
                {{ item.name }}
              </div>
              <div
                v-if="tags.length < 10"
                class="py-1 px-1.5 mr-2.5 mb-2.5 text-xs border border-dashed border-g-400 rounded cursor-pointer text-g-500 hover:border-primary hover:text-primary transition-colors"
                @click="showAddTagDialog = true"
              >
                + 添加
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="flex-1 overflow-hidden max-md:w-full max-md:mt-3.5">
        <div class="nuist-card-sm">
          <h1 class="p-4 text-xl font-normal border-b border-g-300">基本设置</h1>

          <ElForm
            :model="form"
            class="box-border p-5 [&>.el-row_.el-form-item]:w-[calc(50%-10px)] [&>.el-row_.el-input]:w-full [&>.el-row_.el-select]:w-full"
            ref="ruleFormRef"
            :rules="rules"
            label-width="86px"
            label-position="top"
          >
            <ElRow>
              <ElFormItem label="姓名" prop="realName">
                <ElInput v-model="form.realName" :disabled="!isEdit" />
              </ElFormItem>
              <ElFormItem label="性别" prop="sex" class="ml-5">
                <ElSelect v-model="form.sex" placeholder="Select" :disabled="!isEdit">
                  <ElOption
                    v-for="item in options"
                    :key="item.value"
                    :label="item.label"
                    :value="item.value"
                  />
                </ElSelect>
              </ElFormItem>
            </ElRow>

            <ElRow>
              <ElFormItem label="昵称" prop="nikeName">
                <ElInput v-model="form.nikeName" :disabled="!isEdit" />
              </ElFormItem>
              <ElFormItem label="邮箱" prop="email" class="ml-5">
                <ElInput v-model="form.email" :disabled="!isEdit" />
              </ElFormItem>
            </ElRow>

            <ElRow>
              <ElFormItem label="手机" prop="mobile">
                <ElInput v-model="form.mobile" :disabled="!isEdit" />
              </ElFormItem>
              <ElFormItem label="地址" prop="address" class="ml-5">
                <ElInput v-model="form.address" :disabled="!isEdit" />
              </ElFormItem>
            </ElRow>

            <ElFormItem label="个人介绍" prop="des" class="h-32">
              <ElInput type="textarea" :rows="4" v-model="form.des" :disabled="!isEdit" />
            </ElFormItem>

            <div class="flex-c justify-end [&_.el-button]:!w-27.5">
              <ElButton type="primary" class="w-22.5" v-ripple @click="edit">
                {{ isEdit ? '保存' : '编辑' }}
              </ElButton>
            </div>
          </ElForm>
        </div>

        <div class="nuist-card-sm my-5">
          <h1 class="p-4 text-xl font-normal border-b border-g-300">更改密码</h1>

          <ElForm :model="pwdForm" class="box-border p-5" label-width="86px" label-position="top">
            <ElFormItem label="当前密码" prop="password">
              <ElInput
                v-model="pwdForm.password"
                type="password"
                :disabled="!isEditPwd"
                show-password
              />
            </ElFormItem>

            <ElFormItem label="新密码" prop="newPassword">
              <ElInput
                v-model="pwdForm.newPassword"
                type="password"
                :disabled="!isEditPwd"
                show-password
              />
            </ElFormItem>

            <ElFormItem label="确认新密码" prop="confirmPassword">
              <ElInput
                v-model="pwdForm.confirmPassword"
                type="password"
                :disabled="!isEditPwd"
                show-password
              />
            </ElFormItem>

            <div class="flex-c justify-end [&_.el-button]:!w-27.5">
              <ElButton type="primary" class="w-22.5" v-ripple @click="editPwd">
                {{ isEditPwd ? '保存' : '编辑' }}
              </ElButton>
            </div>
          </ElForm>
        </div>
      </div>
    </div>

    <!-- 添加标签对话框 -->
    <ElDialog
      v-model="showAddTagDialog"
      title="添加标签"
      width="400px"
      :close-on-click-modal="false"
    >
      <ElForm :model="tagForm" label-width="60px">
        <ElFormItem label="名称" prop="name">
          <ElInput
            v-model="tagForm.name"
            placeholder="请输入标签名称"
            maxlength="10"
            show-word-limit
          />
        </ElFormItem>
        <ElFormItem label="颜色">
          <div class="flex flex-wrap items-center gap-2">
            <div
              v-for="color in presetColors"
              :key="color"
              class="w-6 h-6 rounded-full cursor-pointer border-2 transition-all"
              :class="tagForm.color === color ? 'border-g-800 scale-110' : 'border-transparent'"
              :style="{ backgroundColor: color }"
              @click="tagForm.color = color"
            />
            <ElColorPicker v-model="tagForm.color" show-alpha :predefine="presetColors" />
          </div>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showAddTagDialog = false">取消</ElButton>
        <ElButton type="primary" @click="handleAddTag">确定</ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<script setup lang="ts">
import { useUserStore } from '@/store/modules/user'
import { fetchGetUserInfo } from '@/api/auth'
import {
  updateUserProfile,
  updateUserPassword,
  getUserTags,
  addUserTag,
  deleteUserTag
} from '@/api/user'
import { uploadAvatar } from '@/api/upload'
import type { FormRules } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'

defineOptions({ name: 'UserCenter' })

const userStore = useUserStore()
const userInfo = computed(() => userStore.getUserInfo)

const isEdit = ref(false)
const isEditPwd = ref(false)
const date = ref('')
const loading = ref(false)
const avatarInput = ref<HTMLInputElement>()
const avatarUrl = ref('/files/system/avatar/default.png')

// 计算头像URL
const getAvatarUrl = () => {
  if (userInfo.value.avatar) {
    // 如果是完整URL直接使用，否则加上后端地址
    if (userInfo.value.avatar.startsWith('http')) {
      return userInfo.value.avatar
    }
    return `http://localhost:8080${userInfo.value.avatar}`
  }
  return '/files/system/avatar/default.png'
}

// 触发头像上传
const triggerAvatarUpload = () => {
  avatarInput.value?.click()
}

// 处理头像选择
const handleAvatarChange = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  try {
    const res = await uploadAvatar(file)
    avatarUrl.value = `http://localhost:8080${res.avatarUrl}`

    // 更新 store 中的头像
    const currentInfo = userStore.getUserInfo
    userStore.setUserInfo({
      ...currentInfo,
      avatar: res.avatarUrl
    } as Api.Auth.UserInfo)

    ElMessage.success('头像上传成功')
  } catch (error) {
    console.error('头像上传失败:', error)
  } finally {
    // 清空 input，允许重复选择同一文件
    target.value = ''
  }
}

/**
 * 用户信息表单
 */
const form = reactive({
  realName: '',
  nikeName: '',
  email: '',
  mobile: '',
  address: '',
  sex: '1',
  des: ''
})

/**
 * 密码修改表单
 */
const pwdForm = reactive({
  password: '',
  newPassword: '',
  confirmPassword: ''
})

/**
 * 表单验证规则
 */
const rules = reactive<FormRules>({
  realName: [
    { required: true, message: '请输入姓名', trigger: 'blur' },
    { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
  ],
  nikeName: [
    { required: true, message: '请输入昵称', trigger: 'blur' },
    { min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }
  ],
  email: [{ required: true, message: '请输入邮箱', trigger: 'blur' }],
  mobile: [{ required: true, message: '请输入手机号码', trigger: 'blur' }],
  address: [{ required: true, message: '请输入地址', trigger: 'blur' }],
  sex: [{ required: true, message: '请选择性别', trigger: 'blur' }]
})

/**
 * 性别选项
 */
const options = [
  { value: '1', label: '男' },
  { value: '2', label: '女' }
]

/**
 * 用户标签列表
 */
const tags = ref<Api.TagItem[]>([])
const showAddTagDialog = ref(false)
const tagForm = reactive({
  name: '',
  color: '#409EFF'
})
const presetColors = [
  '#FF5733',
  '#33FF57',
  '#3357FF',
  '#FF33F6',
  '#F6FF33',
  '#33FFF6',
  '#FF8C33',
  '#8C33FF',
  '#FF3333',
  '#33FF8C',
  '#338CFF',
  '#FF338C'
]

/**
 * 加载用户标签
 */
const loadUserTags = async () => {
  try {
    const res = await getUserTags()
    tags.value = res || []
  } catch (error) {
    console.error('获取标签失败:', error)
  }
}

/**
 * 添加标签
 */
const handleAddTag = async () => {
  if (!tagForm.name.trim()) {
    ElMessage.warning('请输入标签名称')
    return
  }
  if (tags.value.length >= 10) {
    ElMessage.warning('最多只能有10个标签')
    return
  }
  try {
    const res = await addUserTag({
      name: tagForm.name.trim(),
      color: tagForm.color
    })
    tags.value = res
    tagForm.name = ''
    tagForm.color = '#409EFF'
    showAddTagDialog.value = false
    ElMessage.success('添加成功')
  } catch (error) {
    console.error('添加标签失败:', error)
  }
}

/**
 * 删除标签
 */
const handleTagClick = async (tag: Api.TagItem) => {
  try {
    await ElMessageBox.confirm(`确定要删除标签 "${tag.name}" 吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    const res = await deleteUserTag(tag.name)
    tags.value = res
    ElMessage.success('删除成功')
  } catch (error: any) {
    if (error !== 'cancel') {
      console.error('删除标签失败:', error)
    }
  }
}

/**
 * 加载用户信息
 */
const loadUserInfo = async () => {
  try {
    const data = await fetchGetUserInfo()

    // 更新 store
    userStore.setUserInfo(data)

    // 填充表单
    form.realName = data.realName || ''
    form.nikeName = data.nickName || ''
    form.email = data.email || ''
    form.mobile = data.phone || ''
    form.sex = String(data.gender || '1')
    form.address = data.address || ''
    form.des = data.introduction || ''

    // 更新头像
    avatarUrl.value = getAvatarUrl()
  } catch (error) {
    console.error('获取用户信息失败:', error)
  }
}

onMounted(() => {
  getDate()
  loadUserInfo()
  loadUserTags()
})

/**
 * 根据当前时间获取问候语
 */
const getDate = () => {
  const h = new Date().getHours()

  if (h >= 6 && h < 9) date.value = '早上好'
  else if (h >= 9 && h < 11) date.value = '上午好'
  else if (h >= 11 && h < 13) date.value = '中午好'
  else if (h >= 13 && h < 18) date.value = '下午好'
  else if (h >= 18 && h < 24) date.value = '晚上好'
  else date.value = '很晚了，早点睡'
}

/**
 * 切换用户信息编辑状态
 */
const edit = async () => {
  if (isEdit.value) {
    // 保存
    try {
      loading.value = true
      await updateUserProfile({
        realName: form.realName,
        nickName: form.nikeName,
        email: form.email,
        phone: form.mobile,
        gender: parseInt(form.sex),
        address: form.address,
        introduction: form.des
      })
      ElMessage.success('保存成功')
      isEdit.value = false
    } catch (error) {
      console.error('保存失败:', error)
    } finally {
      loading.value = false
    }
  } else {
    isEdit.value = true
  }
}

/**
 * 切换密码编辑状态
 */
const editPwd = async () => {
  if (isEditPwd.value) {
    // 保存密码
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      ElMessage.error('两次输入的新密码不一致')
      return
    }
    try {
      loading.value = true
      await updateUserPassword({
        oldPassword: pwdForm.password,
        newPassword: pwdForm.newPassword,
        confirmPassword: pwdForm.confirmPassword
      })
      ElMessage.success('密码修改成功，请重新登录')

      // 延迟1秒后退出登录，关闭主窗口并显示登录窗口
      setTimeout(() => {
        if (window.api && window.api.logout) {
          window.api.logout()
        }
      }, 1500)
    } catch (error: any) {
      // request 函数已经显示了错误消息，这里不再重复显示
      console.error('修改密码失败:', error)
    } finally {
      loading.value = false
    }
  } else {
    isEditPwd.value = true
  }
}
</script>
