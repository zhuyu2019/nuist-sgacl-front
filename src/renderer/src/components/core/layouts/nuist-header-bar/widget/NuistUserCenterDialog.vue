<template>
  <ElDialog
    v-model="visible"
    width="760px"
    class="nuist-user-center-dialog"
    :close-on-click-modal="false"
    append-to-body
    @open="handleOpen"
  >
    <div class="user-center-shell" v-loading="loading">
      <button class="dialog-close" type="button" aria-label="关闭" @click="visible = false">
        <NuistSvgIcon icon="ri:close-line" />
      </button>
      <aside class="user-panel">
        <div class="avatar-wrap">
          <img class="avatar" :src="avatarUrl" alt="avatar" @click="triggerAvatarUpload" />
          <button class="avatar-action" type="button" @click="triggerAvatarUpload">
            <NuistSvgIcon icon="ri:camera-line" />
          </button>
          <input
            ref="avatarInput"
            type="file"
            accept="image/*"
            class="hidden"
            @change="handleAvatarChange"
          />
        </div>
        <div class="user-name">{{ displayName }}</div>
        <div class="user-account">{{ userInfo.email || userInfo.userName || '-' }}</div>

        <div class="info-list">
          <div class="info-item">
            <NuistSvgIcon icon="ri:user-3-line" />
            <span>{{ userInfo.realName || '-' }}</span>
          </div>
          <div class="info-item">
            <NuistSvgIcon icon="ri:phone-line" />
            <span>{{ userInfo.phone || '-' }}</span>
          </div>
          <div class="info-item">
            <NuistSvgIcon icon="ri:map-pin-line" />
            <span>{{ userInfo.address || '-' }}</span>
          </div>
        </div>

        <div class="tag-header">
          <span>标签</span>
          <button v-if="tags.length < 10" type="button" @click="showAddTagDialog = true">
            <NuistSvgIcon icon="ri:add-line" />
          </button>
        </div>
        <div class="tag-list">
          <button
            v-for="item in tags"
            :key="item.name"
            type="button"
            class="tag-item"
            :style="{
              backgroundColor: `${item.color}18`,
              borderColor: `${item.color}55`,
              color: item.color
            }"
            title="点击删除标签"
            @click="handleTagClick(item)"
          >
            {{ item.name }}
          </button>
          <span v-if="tags.length === 0" class="empty-text">暂无标签</span>
        </div>
      </aside>

      <section class="form-panel">
        <div class="dialog-title">个人中心</div>
        <ElTabs v-model="activeTab" class="center-tabs">
          <ElTabPane label="资料" name="profile">
            <ElForm
              :model="form"
              :rules="rules"
              label-width="72px"
              label-position="top"
              class="profile-form"
            >
              <div class="form-grid">
                <ElFormItem label="姓名" prop="realName">
                  <ElInput v-model="form.realName" :disabled="!isEdit" />
                </ElFormItem>
                <ElFormItem label="性别" prop="sex">
                  <ElSelect v-model="form.sex" placeholder="请选择" :disabled="!isEdit">
                    <ElOption
                      v-for="item in genderOptions"
                      :key="item.value"
                      :label="item.label"
                      :value="item.value"
                    />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem label="昵称" prop="nickName">
                  <ElInput v-model="form.nickName" :disabled="!isEdit" />
                </ElFormItem>
                <ElFormItem label="邮箱" prop="email">
                  <ElInput v-model="form.email" :disabled="!isEdit" />
                </ElFormItem>
                <ElFormItem label="手机" prop="mobile">
                  <ElInput v-model="form.mobile" :disabled="!isEdit" />
                </ElFormItem>
                <ElFormItem label="地址" prop="address">
                  <ElInput v-model="form.address" :disabled="!isEdit" />
                </ElFormItem>
              </div>
              <ElFormItem label="个人介绍" prop="introduction">
                <ElInput
                  v-model="form.introduction"
                  type="textarea"
                  :rows="4"
                  :disabled="!isEdit"
                />
              </ElFormItem>
              <div class="form-actions">
                <ElButton v-if="isEdit" @click="cancelEdit">取消</ElButton>
                <ElButton type="primary" @click="edit">
                  {{ isEdit ? '保存' : '编辑资料' }}
                </ElButton>
              </div>
            </ElForm>
          </ElTabPane>

          <ElTabPane label="安全" name="security">
            <ElForm :model="pwdForm" label-width="86px" label-position="top" class="password-form">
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
              <div class="form-actions">
                <ElButton v-if="isEditPwd" @click="cancelPwdEdit">取消</ElButton>
                <ElButton type="primary" @click="editPwd">
                  {{ isEditPwd ? '保存' : '修改密码' }}
                </ElButton>
              </div>
            </ElForm>
          </ElTabPane>
        </ElTabs>
      </section>
    </div>

    <ElDialog
      v-model="showAddTagDialog"
      title="添加标签"
      width="360px"
      append-to-body
      :close-on-click-modal="false"
    >
      <ElForm :model="tagForm" label-width="52px">
        <ElFormItem label="名称" prop="name">
          <ElInput v-model="tagForm.name" placeholder="请输入标签名称" maxlength="10" />
        </ElFormItem>
        <ElFormItem label="颜色">
          <div class="color-row">
            <button
              v-for="color in presetColors"
              :key="color"
              type="button"
              class="color-dot"
              :class="{ active: tagForm.color === color }"
              :style="{ backgroundColor: color }"
              @click="tagForm.color = color"
            />
            <ElColorPicker v-model="tagForm.color" :predefine="presetColors" />
          </div>
        </ElFormItem>
      </ElForm>
      <template #footer>
        <ElButton @click="showAddTagDialog = false">取消</ElButton>
        <ElButton type="primary" @click="handleAddTag">确定</ElButton>
      </template>
    </ElDialog>
  </ElDialog>
</template>

<script setup lang="ts">
import type { FormRules } from 'element-plus'
import { ElMessage, ElMessageBox } from 'element-plus'
import { fetchGetUserInfo } from '@/api/auth'
import {
  addUserTag,
  deleteUserTag,
  getUserTags,
  updateUserPassword,
  updateUserProfile
} from '@/api/user'
import { uploadAvatar } from '@/api/upload'
import { useUserStore } from '@/store/modules/user'

defineOptions({ name: 'NuistUserCenterDialog' })

const visible = defineModel<boolean>({ default: false })

const userStore = useUserStore()
const userInfo = computed(() => userStore.getUserInfo)

const activeTab = ref('profile')
const isEdit = ref(false)
const isEditPwd = ref(false)
const loading = ref(false)
const hasLoaded = ref(false)
const avatarInput = ref<HTMLInputElement>()
const avatarUrl = ref('/files/system/avatar/default.png')

const form = reactive({
  realName: '',
  nickName: '',
  email: '',
  mobile: '',
  address: '',
  sex: '1',
  introduction: ''
})

const pwdForm = reactive({
  password: '',
  newPassword: '',
  confirmPassword: ''
})

const rules = reactive<FormRules>({
  realName: [{ min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }],
  nickName: [{ min: 2, max: 50, message: '长度在 2 到 50 个字符', trigger: 'blur' }],
  email: [{ required: true, message: '请输入邮箱', trigger: 'blur' }]
})

const genderOptions = [
  { value: '1', label: '男' },
  { value: '2', label: '女' }
]

const tags = ref<Api.TagItem[]>([])
const showAddTagDialog = ref(false)
const tagForm = reactive({
  name: '',
  color: '#1f8efa'
})
const presetColors = [
  '#1f8efa',
  '#20b486',
  '#f59e0b',
  '#ef4444',
  '#8b5cf6',
  '#06b6d4',
  '#64748b',
  '#ec4899'
]
const apiBaseUrl = import.meta.env.VITE_API_PROXY_URL || import.meta.env.VITE_API_URL || 'http://47.117.90.125:8090'

const displayName = computed(() => {
  return userInfo.value.nickName || userInfo.value.realName || userInfo.value.userName || '-'
})

const getAvatarUrl = () => {
  if (userInfo.value.avatar) {
    if (userInfo.value.avatar.startsWith('http')) {
      return userInfo.value.avatar
    }
    return `${apiBaseUrl}${userInfo.value.avatar}`
  }
  return '/files/system/avatar/default.png'
}

const fillForm = (data: Partial<Api.Auth.UserInfo>) => {
  form.realName = data.realName || ''
  form.nickName = data.nickName || ''
  form.email = data.email || ''
  form.mobile = data.phone || ''
  form.sex = String(data.gender || '1')
  form.address = data.address || ''
  form.introduction = data.introduction || ''
  avatarUrl.value = getAvatarUrl()
}

const resetPwdForm = () => {
  pwdForm.password = ''
  pwdForm.newPassword = ''
  pwdForm.confirmPassword = ''
}

const loadUserInfo = async () => {
  const data = await fetchGetUserInfo()
  userStore.setUserInfo(data)
  fillForm(data)
}

const loadUserTags = async () => {
  tags.value = (await getUserTags()) || []
}

const handleOpen = async () => {
  activeTab.value = 'profile'
  isEdit.value = false
  isEditPwd.value = false
  resetPwdForm()
  if (hasLoaded.value) {
    avatarUrl.value = getAvatarUrl()
    return
  }
  try {
    loading.value = true
    await Promise.all([loadUserInfo(), loadUserTags()])
    hasLoaded.value = true
  } catch (error) {
    console.error('加载个人中心失败:', error)
  } finally {
    loading.value = false
  }
}

const triggerAvatarUpload = () => {
  avatarInput.value?.click()
}

const handleAvatarChange = async (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return

  try {
    loading.value = true
    const res = await uploadAvatar(file)
    avatarUrl.value = `${apiBaseUrl}${res.avatarUrl}`
    await loadUserInfo()
    ElMessage.success('头像上传成功')
  } catch (error) {
    console.error('头像上传失败:', error)
  } finally {
    loading.value = false
    target.value = ''
  }
}

const cancelEdit = () => {
  fillForm(userStore.getUserInfo)
  isEdit.value = false
}

const edit = async () => {
  if (!isEdit.value) {
    isEdit.value = true
    return
  }

  try {
    loading.value = true
    await updateUserProfile({
      realName: form.realName,
      nickName: form.nickName,
      email: form.email,
      phone: form.mobile,
      gender: parseInt(form.sex),
      address: form.address,
      introduction: form.introduction
    })
    await loadUserInfo()
    isEdit.value = false
    ElMessage.success('保存成功')
  } catch (error) {
    console.error('保存失败:', error)
  } finally {
    loading.value = false
  }
}

const cancelPwdEdit = () => {
  resetPwdForm()
  isEditPwd.value = false
}

const editPwd = async () => {
  if (!isEditPwd.value) {
    isEditPwd.value = true
    return
  }
  if (!pwdForm.password || !pwdForm.newPassword || !pwdForm.confirmPassword) {
    ElMessage.warning('请完整填写密码信息')
    return
  }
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
    setTimeout(() => {
      window.api?.logout?.()
    }, 1500)
  } catch (error) {
    console.error('修改密码失败:', error)
  } finally {
    loading.value = false
  }
}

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
    tags.value = await addUserTag({
      name: tagForm.name.trim(),
      color: tagForm.color
    })
    tagForm.name = ''
    tagForm.color = '#1f8efa'
    showAddTagDialog.value = false
    ElMessage.success('添加成功')
  } catch (error) {
    console.error('添加标签失败:', error)
  }
}

const handleTagClick = async (tag: Api.TagItem) => {
  try {
    await ElMessageBox.confirm(`确定要删除标签 "${tag.name}" 吗？`, '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    })
    tags.value = await deleteUserTag(tag.name)
    ElMessage.success('删除成功')
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除标签失败:', error)
    }
  }
}

watch(
  () => userInfo.value.avatar,
  () => {
    avatarUrl.value = getAvatarUrl()
  }
)
</script>

<style scoped>
.user-center-shell {
  position: relative;
  display: grid;
  grid-template-columns: 250px 1fr;
  min-height: 500px;
  background: #fff;
}

.dialog-close {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  font-size: 18px;
  color: var(--nuist-gray-600);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
}

.dialog-close:hover {
  color: var(--nuist-gray-900);
  background: var(--nuist-gray-200);
}

.user-panel {
  padding: 0 24px 30px;
  border-right: 1px solid var(--nuist-gray-300);
  background: linear-gradient(180deg, var(--el-color-primary-light-9), #fff 130px);
}

.avatar-wrap {
  position: relative;
  width: 86px;
  height: 86px;
  margin: 30px auto 0;
}

.avatar {
  width: 86px;
  height: 86px;
  object-fit: cover;
  border: 3px solid #fff;
  border-radius: 50%;
  box-shadow: 0 8px 22px rgb(15 23 42 / 12%);
  cursor: pointer;
}

.avatar-action {
  position: absolute;
  right: 0;
  bottom: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  color: #fff;
  cursor: pointer;
  background: var(--el-color-primary);
  border: 2px solid #fff;
  border-radius: 50%;
}

.user-name {
  margin-top: 16px;
  overflow: hidden;
  font-size: 18px;
  font-weight: 600;
  color: var(--nuist-gray-900);
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.user-account {
  margin-top: 5px;
  overflow: hidden;
  font-size: 12px;
  color: var(--nuist-gray-600);
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.info-list {
  padding-top: 18px;
  margin-top: 22px;
  border-top: 1px solid var(--nuist-gray-300);
}

.info-item {
  display: flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  margin-bottom: 12px;
  font-size: 13px;
  color: var(--nuist-gray-700);
}

.info-item span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tag-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 24px;
  font-size: 13px;
  font-weight: 600;
  color: var(--nuist-gray-800);
}

.tag-header button {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  color: var(--el-color-primary);
  cursor: pointer;
  background: var(--el-color-primary-light-9);
  border: 0;
  border-radius: 6px;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.tag-item {
  max-width: 100%;
  padding: 4px 8px;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.3;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
  border: 1px solid;
  border-radius: 6px;
}

.empty-text {
  font-size: 12px;
  color: var(--nuist-gray-500);
}

.form-panel {
  min-width: 0;
  padding: 26px 28px 24px;
}

.dialog-title {
  margin-bottom: 12px;
  font-size: 20px;
  font-weight: 600;
  color: var(--nuist-gray-900);
}

.center-tabs :deep(.el-tabs__header) {
  margin-bottom: 18px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 16px;
}

.profile-form :deep(.el-form-item),
.password-form :deep(.el-form-item) {
  margin-bottom: 18px;
}

.form-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 4px;
}

.password-form {
  max-width: 420px;
}

.color-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.color-dot {
  width: 22px;
  height: 22px;
  cursor: pointer;
  border: 2px solid transparent;
  border-radius: 50%;
}

.color-dot.active {
  border-color: var(--nuist-gray-900);
  transform: scale(1.08);
}

@media (max-width: 820px) {
  .user-center-shell {
    grid-template-columns: 1fr;
  }

  .user-panel {
    border-right: 0;
    border-bottom: 1px solid var(--nuist-gray-300);
  }

  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>

<style>
.nuist-user-center-dialog {
  padding: 0 !important;
  overflow: hidden;
}

.nuist-user-center-dialog .el-dialog__header {
  display: none !important;
  padding: 0 !important;
  margin: 0 !important;
}

.nuist-user-center-dialog .el-dialog__body {
  padding: 0 !important;
}
</style>
