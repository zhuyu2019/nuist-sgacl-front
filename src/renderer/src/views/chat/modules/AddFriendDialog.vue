<template>
  <ElDialog
    v-model="dialogVisible"
    title="添加好友"
    width="520px"
    align-center
    :close-on-click-modal="false"
  >
    <div class="space-y-4">
      <ElInput
        v-model="keyword"
        placeholder="搜索用户名、昵称或邮箱"
        clearable
        @input="handleSearchInput"
      />

      <ElScrollbar max-height="360px">
        <div v-if="loading" class="py-8">
          <ElSkeleton :rows="4" animated />
        </div>
        <ElEmpty v-else-if="userList.length === 0" description="暂无可添加用户" />
        <div
          v-for="item in userList"
          :key="item.id"
          class="flex items-center gap-3 px-3 py-3 rounded-lg cursor-pointer transition-colors hover:bg-active-color/40"
          :class="{ 'bg-active-color': selectedUserId === item.id }"
          @click="selectedUserId = item.id"
        >
          <ElAvatar :size="40" :src="normalizeAvatar(item.avatar)">
            {{ getDisplayName(item).charAt(0) }}
          </ElAvatar>
          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-3">
              <span class="text-sm font-medium truncate">{{ getDisplayName(item) }}</span>
              <span class="text-xs text-g-600 shrink-0">{{ item.userName }}</span>
            </div>
            <div class="text-xs text-g-600 truncate">{{ item.userEmail || '未填写邮箱' }}</div>
          </div>
        </div>
      </ElScrollbar>

      <ElInput
        v-model="remark"
        placeholder="好友备注（可选）"
        maxlength="100"
        show-word-limit
      />
    </div>

    <template #footer>
      <div class="dialog-footer">
        <ElButton @click="dialogVisible = false">取消</ElButton>
        <ElButton type="primary" :loading="submitting" :disabled="!selectedUserId" @click="handleSubmit">
          确认添加
        </ElButton>
      </div>
    </template>
  </ElDialog>
</template>

<script setup lang="ts">
import { useDebounceFn } from '@vueuse/core'
import { fetchGetUserList } from '@/api/system-manage'
import { fetchCreateChatFriend } from '@/api/chat'
import { useUserStore } from '@/store/modules/user'

interface Props {
  visible: boolean
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'submit'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const userStore = useUserStore()
const loading = ref(false)
const submitting = ref(false)
const keyword = ref('')
const remark = ref('')
const selectedUserId = ref('')
const userList = ref<Api.SystemManage.UserListItem[]>([])

const dialogVisible = computed({
  get: () => props.visible,
  set: (value) => emit('update:visible', value)
})

const normalizeAvatar = (avatar?: string) => {
  if (!avatar) return ''
  if (avatar.startsWith('http')) return avatar
  if (avatar.startsWith('/files/')) {
    const baseUrl =
      import.meta.env.VITE_API_PROXY_URL ||
      import.meta.env.VITE_API_URL ||
      'http://47.117.90.125:8090'
    return `${baseUrl}${avatar}`
  }
  return avatar
}

const getDisplayName = (item: Api.SystemManage.UserListItem) => {
  return item.nickName || item.realName || item.userName || '未命名用户'
}

const loadUsers = async () => {
  loading.value = true
  try {
    const res = await fetchGetUserList({
      userName: keyword.value.trim() || undefined,
      current: 1,
      size: 100
    })
    const currentUserId = userStore.info?.userId
    userList.value = (res.records || []).filter((item) => item.id !== currentUserId)
  } finally {
    loading.value = false
  }
}

const handleSearchInput = useDebounceFn(() => {
  loadUsers()
}, 300)

const resetState = () => {
  keyword.value = ''
  remark.value = ''
  selectedUserId.value = ''
  userList.value = []
}

watch(
  () => props.visible,
  async (visible) => {
    if (!visible) {
      resetState()
      return
    }
    await loadUsers()
  }
)

const handleSubmit = async () => {
  if (!selectedUserId.value) return
  submitting.value = true
  try {
    await fetchCreateChatFriend({
      friendUserId: selectedUserId.value,
      remark: remark.value.trim() || undefined
    })
    ElMessage.success('好友申请已发送')
    dialogVisible.value = false
    emit('submit')
  } finally {
    submitting.value = false
  }
}
</script>
