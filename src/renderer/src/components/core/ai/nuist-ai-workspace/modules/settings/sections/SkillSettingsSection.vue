<template>
  <section class="settings-section skill-section">
    <div class="section-title-row">
      <div>
        <h3>Skills</h3>
        <p>查看 Skill 来源、诊断问题和完整正文。模型运行时仍按需通过 run_skill 加载正文。</p>
      </div>
      <div class="section-actions">
        <ElTag :type="issueCount ? 'warning' : 'success'" effect="light">
          {{ skills.length }} 个 · {{ issueCount }} 个问题
        </ElTag>
        <ElButton size="small" text :loading="loading" @click="$emit('refresh')">
          <NuistSvgIcon icon="ri:refresh-line" :size="14" />
          刷新
        </ElButton>
      </div>
    </div>

    <div v-if="skills.length" class="skill-toolbar">
      <ElInput
        v-model="keyword"
        clearable
        placeholder="搜索名称、描述、工具或路径"
        class="skill-search"
      >
        <template #prefix>
          <NuistSvgIcon icon="ri:search-line" :size="14" />
        </template>
      </ElInput>
      <ElSelect v-model="scopeFilter" class="skill-filter" placeholder="来源">
        <ElOption value="all" label="全部来源" />
        <ElOption
          v-for="scope in scopeOptions"
          :key="scope"
          :value="scope"
          :label="scopeLabel(scope)"
        />
      </ElSelect>
      <ElSelect v-model="issueFilter" class="skill-filter" placeholder="状态">
        <ElOption value="all" label="全部状态" />
        <ElOption value="normal" label="无问题" />
        <ElOption value="issues" label="有问题" />
      </ElSelect>
    </div>

    <div v-if="skills.length" class="skill-summary-grid">
      <div class="summary-tile">
        <span>工作区</span>
        <strong>{{ countByScope.workspace || 0 }}</strong>
      </div>
      <div class="summary-tile">
        <span>项目</span>
        <strong>{{ countByScope.project || 0 }}</strong>
      </div>
      <div class="summary-tile">
        <span>用户</span>
        <strong>{{ countByScope.user || 0 }}</strong>
      </div>
      <div class="summary-tile">
        <span>正文行数</span>
        <strong>{{ totalBodyLines }}</strong>
      </div>
    </div>

    <ElScrollbar v-if="filteredSkills.length" max-height="360px" class="skill-scroll">
      <div class="skill-list">
        <article
          v-for="skill in filteredSkills"
          :key="skill.path"
          :class="['skill-card', { warning: hasIssues(skill) }]"
        >
          <div class="skill-main">
            <div class="skill-icon">
              <NuistSvgIcon :icon="hasIssues(skill) ? 'ri:alert-line' : 'ri:booklet-line'" :size="16" />
            </div>
            <div class="skill-content">
              <div class="skill-title">
                <strong>{{ skill.name }}</strong>
                <ElTag size="small" effect="plain">{{ scopeLabel(skill.scope) }}</ElTag>
                <ElTag size="small" :type="skill.runAs === 'subagent' ? 'warning' : 'success'" effect="plain">
                  {{ skill.runAs }}
                </ElTag>
                <ElTag v-if="hasIssues(skill)" size="small" type="warning" effect="light">
                  {{ skill.issues?.length || 0 }} 个问题
                </ElTag>
              </div>
              <p>{{ skill.description || '暂无描述' }}</p>
              <div class="skill-path-row">
                <div class="skill-path" :title="skill.path">{{ skill.path }}</div>
                <div class="skill-meta-row">
                  <span>{{ formatBodySize(skill.bodyBytes) }}</span>
                  <span>{{ skill.bodyLines || 0 }} 行</span>
                  <span>{{ formatUpdatedAt(skill.updatedAt) }}</span>
                </div>
              </div>
              <div v-if="skill.allowedTools.length" class="skill-tools">
                <ElTag v-for="tool in skill.allowedTools" :key="tool" size="small" effect="plain">
                  {{ tool }}
                </ElTag>
              </div>
              <div v-if="skill.issues?.length" class="skill-issues">
                <div v-for="issue in skill.issues" :key="`${skill.path}-${issue.code}`" class="skill-issue">
                  <NuistSvgIcon icon="ri:error-warning-line" :size="13" />
                  <span>{{ issue.message }}</span>
                </div>
              </div>
            </div>
            <div class="skill-card-actions">
              <ElButton size="small" plain :loading="detailLoadingName === skill.name" @click="openSkillDetail(skill)">
                查看
              </ElButton>
              <ElButton size="small" type="primary" @click="openSkillPath(skill.path)">
                打开
              </ElButton>
            </div>
          </div>
        </article>
      </div>
    </ElScrollbar>

    <div v-else-if="skills.length" class="empty-panel">
      没有匹配当前筛选条件的 Skill。
    </div>

    <div v-else class="empty-panel">
      暂未发现 Skill。项目 Skill 可放在 <code>.agents/skills/&lt;skill-name&gt;/SKILL.md</code>。
    </div>

    <ElDialog
      v-model="detailVisible"
      class="skill-detail-dialog"
      width="min(1180px, 92vw)"
      align-center
      append-to-body
      destroy-on-close
      :title="detailTitle"
    >
      <div v-if="selectedSkill" class="skill-detail-shell">
        <div class="detail-meta-grid">
          <div class="detail-meta">
            <span>来源</span>
            <strong>{{ scopeLabel(selectedSkill.scope) }}</strong>
          </div>
          <div class="detail-meta">
            <span>运行方式</span>
            <strong>{{ selectedSkill.runAs }}</strong>
          </div>
          <div class="detail-meta">
            <span>正文</span>
            <strong>{{ formatBodySize(selectedSkill.bodyBytes) }} · {{ selectedSkill.bodyLines || 0 }} 行</strong>
          </div>
          <div class="detail-meta">
            <span>更新时间</span>
            <strong>{{ formatUpdatedAt(selectedSkill.updatedAt) }}</strong>
          </div>
        </div>

        <div class="detail-path-card">
          <NuistSvgIcon icon="ri:file-text-line" :size="16" />
          <span :title="selectedSkill.path">{{ selectedSkill.path }}</span>
          <ElButton size="small" text @click="openSkillPath(selectedSkill.path)">打开文件</ElButton>
        </div>

        <div v-if="selectedSkill.issues?.length" class="detail-issues">
          <div v-for="issue in selectedSkill.issues" :key="issue.code" class="detail-issue">
            <strong>{{ issue.severity === 'error' ? '错误' : '警告' }}</strong>
            <span>{{ issue.message }}</span>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-section-title">Frontmatter</div>
          <pre>{{ frontmatterText }}</pre>
        </div>

        <div class="detail-section">
          <div class="detail-section-title">Skill 正文</div>
          <ElScrollbar max-height="52vh" class="skill-body-scroll">
            <pre>{{ selectedSkill.body || '正文为空' }}</pre>
          </ElScrollbar>
        </div>
      </div>
      <div v-else class="empty-panel">未读取到 Skill 详情。</div>

      <template #footer>
        <div class="dialog-footer">
          <span>这里仅用于管理查看，不会改变模型的渐进式加载策略。</span>
          <ElButton @click="detailVisible = false">关闭</ElButton>
        </div>
      </template>
    </ElDialog>
  </section>
</template>

<script setup lang="ts">
import NuistSvgIcon from '@/components/core/base/nuist-svg-icon/index.vue'
import type { SkillDocument, SkillItem } from '../../../types/settings'

defineOptions({ name: 'SkillSettingsSection' })

const props = defineProps<{
  skills: SkillItem[]
  loading: boolean
  workspace?: string
}>()

defineEmits<{
  refresh: []
}>()

const keyword = ref('')
const scopeFilter = ref('all')
const issueFilter = ref<'all' | 'normal' | 'issues'>('all')
const detailVisible = ref(false)
const detailLoadingName = ref('')
const selectedSkill = ref<SkillDocument | null>(null)

const scopeOptions = computed(() =>
  Array.from(new Set(props.skills.map((skill) => skill.scope).filter(Boolean))).sort()
)
const issueCount = computed(() =>
  props.skills.reduce((count, skill) => count + (skill.issues?.length || 0), 0)
)
const totalBodyLines = computed(() =>
  props.skills.reduce((count, skill) => count + Number(skill.bodyLines || 0), 0)
)
const countByScope = computed(() =>
  props.skills.reduce<Record<string, number>>((acc, skill) => {
    acc[skill.scope] = (acc[skill.scope] || 0) + 1
    return acc
  }, {})
)
const filteredSkills = computed(() => {
  const q = keyword.value.trim().toLowerCase()
  return props.skills.filter((skill) => {
    if (scopeFilter.value !== 'all' && skill.scope !== scopeFilter.value) return false
    if (issueFilter.value === 'normal' && hasIssues(skill)) return false
    if (issueFilter.value === 'issues' && !hasIssues(skill)) return false
    if (!q) return true
    return [
      skill.name,
      skill.description,
      skill.path,
      skill.runAs,
      skill.scope,
      ...(skill.allowedTools || []),
      ...(skill.frontmatterKeys || [])
    ]
      .join(' ')
      .toLowerCase()
      .includes(q)
  })
})
const detailTitle = computed(() =>
  selectedSkill.value ? `${selectedSkill.value.name} · Skill 详情` : 'Skill 详情'
)
const frontmatterText = computed(() => {
  const frontmatter = selectedSkill.value?.frontmatter || {}
  return Object.keys(frontmatter).length ? JSON.stringify(frontmatter, null, 2) : '无 frontmatter'
})

async function openSkillDetail(skill: SkillItem) {
  detailLoadingName.value = skill.name
  try {
    const detail = await window.api.agentSkill(skill.name, props.workspace)
    selectedSkill.value = detail || {
      ...skill,
      body: '',
      frontmatter: {}
    }
    detailVisible.value = true
  } catch (error) {
    ElMessage.error(error instanceof Error ? error.message : '读取 Skill 详情失败')
  } finally {
    detailLoadingName.value = ''
  }
}

async function openSkillPath(path: string) {
  const ok = await window.api.agentOpenPath(path)
  if (!ok) ElMessage.warning('文件不存在或无法打开')
}

function hasIssues(skill: SkillItem) {
  return Boolean(skill.issues?.length)
}

function scopeLabel(scope: string) {
  if (scope === 'workspace') return '工作区'
  if (scope === 'project') return '项目'
  if (scope === 'user') return '用户'
  if (scope === 'builtin') return '内置'
  return scope || '未知'
}

function formatBodySize(bytes?: number) {
  const value = Number(bytes || 0)
  if (value <= 0) return '0 B'
  if (value < 1024) return `${value} B`
  return `${(value / 1024).toFixed(1)} KB`
}

function formatUpdatedAt(value?: string) {
  if (!value) return '未知'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '未知'
  return date.toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}
</script>

<style scoped lang="scss">
.settings-section {
  padding: 16px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-bg-color);
}

.section-title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;

  h3 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
    color: var(--el-text-color-primary);
  }

  p {
    margin: 4px 0 0;
    font-size: 12px;
    line-height: 1.5;
    color: var(--el-text-color-secondary);
  }
}

.section-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.skill-toolbar {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 118px 118px;
  gap: 8px;
  margin-bottom: 10px;
}

.skill-search,
.skill-filter {
  min-width: 0;
}

.skill-summary-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 10px;
}

.summary-tile,
.detail-meta {
  min-width: 0;
  padding: 9px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);

  span {
    display: block;
    margin-bottom: 3px;
    font-size: 11px;
    color: var(--el-text-color-secondary);
  }

  strong {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13px;
    color: var(--el-text-color-primary);
  }
}

.skill-scroll {
  :deep(.el-scrollbar__view) {
    padding: 0;
  }
}

.skill-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.skill-card {
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);

  &.warning {
    border-color: color-mix(in srgb, var(--el-color-warning) 34%, var(--el-border-color-lighter));
    background: color-mix(in srgb, var(--el-color-warning-light-9) 56%, var(--el-bg-color));
  }
}

.skill-main {
  display: grid;
  grid-template-columns: 30px 1fr auto;
  gap: 10px;
  min-width: 0;
}

.skill-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  color: var(--el-color-primary);
  background: color-mix(in srgb, var(--el-color-primary) 10%, transparent);
}

.skill-content {
  min-width: 0;

  p {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    margin: 6px 0;
    font-size: 12px;
    line-height: 1.6;
    color: var(--el-text-color-regular);
  }
}

.skill-title,
.skill-tools {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}

.skill-title strong {
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.skill-meta-row {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-shrink: 0;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.skill-path-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin-top: 6px;
}

.skill-path {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.skill-tools {
  margin-top: 8px;
}

.skill-issues,
.detail-issues {
  display: grid;
  gap: 6px;
  margin-top: 8px;
}

.skill-issue,
.detail-issue {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  padding: 7px 8px;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: color-mix(in srgb, var(--el-color-warning) 70%, var(--el-text-color-primary));
  background: color-mix(in srgb, var(--el-color-warning-light-9) 70%, var(--el-bg-color));
}

.skill-card-actions {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  flex-shrink: 0;
  width: 48px;

  :deep(.el-button) {
    width: 100%;
    margin-left: 0;
  }
}

.empty-panel {
  padding: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
  border: 1px dashed var(--el-border-color);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);

  code {
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    color: var(--el-color-primary);
  }
}

.skill-detail-shell {
  display: grid;
  gap: 12px;
}

.detail-meta-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.detail-path-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  background: var(--el-fill-color-extra-light);

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 12px;
    color: var(--el-text-color-regular);
  }
}

.detail-section {
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  overflow: hidden;
  background: var(--el-bg-color);
}

.detail-section-title {
  padding: 8px 10px;
  font-size: 12px;
  font-weight: 650;
  color: var(--el-text-color-primary);
  background: var(--el-fill-color-lighter);
  border-bottom: 1px solid var(--el-border-color-lighter);
}

pre {
  margin: 0;
  padding: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
  line-height: 1.65;
  color: var(--el-text-color-primary);
}

.skill-body-scroll {
  background: color-mix(in srgb, var(--el-fill-color-extra-light) 42%, var(--el-bg-color));
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;

  span {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }
}

@media (max-width: 720px) {
  .skill-toolbar,
  .skill-summary-grid,
  .detail-meta-grid {
    grid-template-columns: 1fr;
  }

  .skill-main {
    grid-template-columns: 30px 1fr;
  }

  .skill-card-actions {
    grid-column: 2;
  }
}
</style>
