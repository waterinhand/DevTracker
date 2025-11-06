<template>
  <div class="font-sans text-gray-900 bg-white rounded-xl border border-blue-100">
    <!-- header -->
    <div class="px-8 py-5 border-b border-blue-100 flex items-center">
      <h3 class="text-xl font-bold text-gray-900 flex items-center gap-1 tracking-tight">
        {{ title }}
      </h3>
      <div class="text-gray-500 ml-4" v-if="date">{{ date }}</div>
    </div>

    <div class="px-8 py-6">
      <!-- Tabs -->
      <div class="mb-6 flex flex-wrap gap-2 items-center border-b border-blue-100 pb-2">
        <button
          v-for="tab in tabs"
          :key="tab.key"
          @click="selectedTab = tab.key"
          :class="[
            'px-4 py-1.5 text-sm font-medium transition-colors duration-150 border-none rounded-t-lg',
            selectedTab === tab.key
              ? 'text-blue-700 bg-white border-b-2 border-b-blue-600 shadow-none'
              : 'text-gray-500 bg-white hover:text-blue-600'
          ]"
          style="border-bottom-width: 2px; border-bottom-style: solid; border-bottom-color: transparent;"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Content Box -->
      <div class="relative rounded-xl bg-white p-7">
        <!-- All users summary -->
        <div v-if="selectedTab === 'all'">
          <div class="flex items-start justify-between mb-6">
            <div class="text-lg font-bold text-gray-900 tracking-tight">{{ t('allMembersSummary') }}</div>
          </div>
          
          <!-- 工作概览 -->
          <div class="mb-8 p-5 bg-blue-50 rounded-lg border border-blue-100">
            <div class="text-base font-semibold text-gray-900 mb-2">📊 {{ t('weekSummary') }}</div>
            <div class="text-sm text-gray-700 leading-relaxed">
              {{ allWorkSummary }}
            </div>
          </div>
          
          <div class="space-y-8">
            <!-- 已完成的工作 -->
            <div v-if="allStatusGroups.find(g => g.key === 'ready')?.issues.length">
              <div class="text-lg font-bold mb-4 text-gray-900 flex items-center gap-2">
                <span>✅</span>
                <span>{{ locale === 'zh' ? '已完成' : 'Completed' }}</span>
              </div>
              <div class="space-y-4">
                <div v-for="(issue, index) in allStatusGroups.find(g => g.key === 'ready')?.issues" :key="issue.key" class="pl-4 border-l-4 border-green-400">
                  <div class="mb-3">
                    <div class="text-base text-gray-900 leading-relaxed mb-2">
                      <span class="font-semibold">{{ index + 1 }}.</span>
                      <span class="ml-2">{{ issue.summary }}</span>
                      <a :href="`https://jira.com/browse/${issue.key}`" target="_blank" class="ml-2 text-xs text-blue-600 hover:underline font-mono">[{{ issue.key }}]</a>
                    </div>
                    <div v-if="issue.description || issue.timeline || getIssueContributors(issue).length" class="text-sm text-gray-600 leading-relaxed ml-6 space-y-2">
                      <div v-if="issue.timeline" class="bg-white p-2 rounded border border-gray-200">
                        <span class="font-medium text-gray-700">{{ t('timeline') }}:</span> {{ issue.timeline }}
                      </div>
                      <div v-if="issue.description" class="whitespace-pre-line">
                        {{ issue.description }}
                      </div>
                      <div v-if="getIssueContributors(issue).length" class="text-xs text-gray-500 flex items-center gap-1">
                        <span>👥</span>
                        <span>{{ t('contributors') }}:</span>
                        <span>{{ getIssueContributors(issue).join(', ') }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 进行中的工作 -->
            <div v-if="allStatusGroups.find(g => g.key === 'ongoing')?.issues.length">
              <div class="text-lg font-bold mb-4 text-gray-900 flex items-center gap-2">
                <span>🔄</span>
                <span>{{ locale === 'zh' ? '进行中' : 'In Progress' }}</span>
              </div>
              <div class="space-y-4">
                <div v-for="(issue, index) in allStatusGroups.find(g => g.key === 'ongoing')?.issues" :key="issue.key" class="pl-4 border-l-4 border-blue-400">
                  <div class="mb-3">
                    <div class="text-base text-gray-900 leading-relaxed mb-2">
                      <span class="font-semibold">{{ index + 1 }}.</span>
                      <span class="ml-2">{{ issue.summary }}</span>
                      <a :href="`https://jira.com/browse/${issue.key}`" target="_blank" class="ml-2 text-xs text-blue-600 hover:underline font-mono">[{{ issue.key }}]</a>
                    </div>
                    <div v-if="issue.description || issue.timeline || getIssueContributors(issue).length" class="text-sm text-gray-600 leading-relaxed ml-6 space-y-2">
                      <div v-if="issue.timeline" class="bg-white p-2 rounded border border-gray-200">
                        <span class="font-medium text-gray-700">{{ t('timeline') }}:</span> {{ issue.timeline }}
                      </div>
                      <div v-if="issue.description" class="whitespace-pre-line">
                        {{ issue.description }}
                      </div>
                      <div v-if="getIssueContributors(issue).length" class="text-xs text-gray-500 flex items-center gap-1">
                        <span>👥</span>
                        <span>{{ t('contributors') }}:</span>
                        <span>{{ getIssueContributors(issue).join(', ') }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 即将开始的工作 -->
            <div v-if="allStatusGroups.find(g => g.key === 'upcoming')?.issues.length">
              <div class="text-lg font-bold mb-4 text-gray-900 flex items-center gap-2">
                <span>📋</span>
                <span>{{ locale === 'zh' ? '计划中' : 'Upcoming' }}</span>
              </div>
              <div class="space-y-4">
                <div v-for="(issue, index) in allStatusGroups.find(g => g.key === 'upcoming')?.issues" :key="issue.key" class="pl-4 border-l-4 border-gray-400">
                  <div class="mb-3">
                    <div class="text-base text-gray-900 leading-relaxed mb-2">
                      <span class="font-semibold">{{ index + 1 }}.</span>
                      <span class="ml-2">{{ issue.summary }}</span>
                      <a :href="`https://jira.com/browse/${issue.key}`" target="_blank" class="ml-2 text-xs text-blue-600 hover:underline font-mono">[{{ issue.key }}]</a>
                    </div>
                    <div v-if="issue.description || issue.timeline || getIssueContributors(issue).length" class="text-sm text-gray-600 leading-relaxed ml-6 space-y-2">
                      <div v-if="issue.timeline" class="bg-white p-2 rounded border border-gray-200">
                        <span class="font-medium text-gray-700">{{ t('timeline') }}:</span> {{ issue.timeline }}
                      </div>
                      <div v-if="issue.description" class="whitespace-pre-line">
                        {{ issue.description }}
                      </div>
                      <div v-if="getIssueContributors(issue).length" class="text-xs text-gray-500 flex items-center gap-1">
                        <span>👥</span>
                        <span>{{ t('contributors') }}:</span>
                        <span>{{ getIssueContributors(issue).join(', ') }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Individual user -->
        <div v-else>
          <div class="space-y-8">
            <!-- 已完成的工作 -->
            <div v-if="currentUserStatusGroups.find(g => g.key === 'ready')?.issues.length">
              <div class="text-lg font-bold mb-4 text-gray-900">
                {{ locale === 'zh' ? '已完成' : 'Completed' }}
              </div>
              <div class="space-y-4">
                <div v-for="(issue, index) in currentUserStatusGroups.find(g => g.key === 'ready')?.issues" :key="issue.key">
                  <div class="mb-3">
                    <div class="text-base text-gray-900 leading-relaxed mb-2">
                      <span class="font-semibold">{{ index + 1 }}.</span>
                      <span class="ml-2">{{ issue.summary }}</span>
                      <a :href="`https://jira.com/browse/${issue.key}`" target="_blank" class="ml-2 text-xs text-blue-600 hover:underline font-mono">[{{ issue.key }}]</a>
                    </div>
                    <div v-if="issue.description || issue.timeline" class="text-sm text-gray-600 leading-relaxed ml-6 space-y-2">
                      <div v-if="issue.timeline">
                        <span class="font-medium text-gray-700">{{ t('timeline') }}:</span> {{ issue.timeline }}
                      </div>
                      <div v-if="issue.description" class="whitespace-pre-line">
                        {{ issue.description }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 进行中的工作 -->
            <div v-if="currentUserStatusGroups.find(g => g.key === 'ongoing')?.issues.length">
              <div class="text-lg font-bold mb-4 text-gray-900">
                {{ locale === 'zh' ? '进行中' : 'In Progress' }}
              </div>
              <div class="space-y-4">
                <div v-for="(issue, index) in currentUserStatusGroups.find(g => g.key === 'ongoing')?.issues" :key="issue.key">
                  <div class="mb-3">
                    <div class="text-base text-gray-900 leading-relaxed mb-2">
                      <span class="font-semibold">{{ index + 1 }}.</span>
                      <span class="ml-2">{{ issue.summary }}</span>
                      <a :href="`https://jira.com/browse/${issue.key}`" target="_blank" class="ml-2 text-xs text-blue-600 hover:underline font-mono">[{{ issue.key }}]</a>
                    </div>
                    <div v-if="issue.description || issue.timeline" class="text-sm text-gray-600 leading-relaxed ml-6 space-y-2">
                      <div v-if="issue.timeline">
                        <span class="font-medium text-gray-700">{{ t('timeline') }}:</span> {{ issue.timeline }}
                      </div>
                      <div v-if="issue.description" class="whitespace-pre-line">
                        {{ issue.description }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- 即将开始的工作 -->
            <div v-if="currentUserStatusGroups.find(g => g.key === 'upcoming')?.issues.length">
              <div class="text-lg font-bold mb-4 text-gray-900">
                {{ locale === 'zh' ? '计划中' : 'Upcoming' }}
              </div>
              <div class="space-y-4">
                <div v-for="(issue, index) in currentUserStatusGroups.find(g => g.key === 'upcoming')?.issues" :key="issue.key">
                  <div class="mb-3">
                    <div class="text-base text-gray-900 leading-relaxed mb-2">
                      <span class="font-semibold">{{ index + 1 }}.</span>
                      <span class="ml-2">{{ issue.summary }}</span>
                      <a :href="`https://jira.com/browse/${issue.key}`" target="_blank" class="ml-2 text-xs text-blue-600 hover:underline font-mono">[{{ issue.key }}]</a>
                    </div>
                    <div v-if="issue.description || issue.timeline" class="text-sm text-gray-600 leading-relaxed ml-6 space-y-2">
                      <div v-if="issue.timeline">
                        <span class="font-medium text-gray-700">{{ t('timeline') }}:</span> {{ issue.timeline }}
                      </div>
                      <div v-if="issue.description" class="whitespace-pre-line">
                        {{ issue.description }}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            <div v-if="currentUserStatusGroups.every(g => !g.issues.length)">
              <p class="text-sm text-gray-400">{{ t('noWorkThisWeek') }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()

const props = defineProps<{
  jiraIssues: any[]
  commits: any[]
  timeRange?: { startDate: Date; endDate: Date }
}>()

const title = computed(() => t('weeklyReleaseReport'))
const date = computed(() => {
  if (!props.timeRange) return ''
  const d = props.timeRange.endDate || new Date()
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
})

// 归一化 email（忽略大小写和 + 后缀）
function normalizeEmail(email?: string) {
  return email ? email.trim().toLowerCase().replace(/\+[^@]*/, '') : ''
}

// 状态分组
const statusGroups = [
  { 
    key: 'ready', 
    label: computed(() => {
      if (!props.timeRange) return t('readyForRelease')
      const d = props.timeRange.endDate || new Date()
      const month = d.getMonth() + 1
      const day = d.getDate()
      // 根据语言环境拼接字符串
      if (locale.value === 'zh') {
        return `准备 ${month}/${day} 发布`
      } else {
        return `Ready for ${month}/${day} release`
      }
    }), 
    match: (issue: any) => /ready|integrated|done|closed/i.test(issue.status) 
  },
  { key: 'ongoing', label: computed(() => t('ongoing')), match: (issue: any) => /in progress|doing|ongoing|finalized|analysis/i.test(issue.status) },
  { key: 'upcoming', label: computed(() => t('upcoming')), match: (issue: any) => /upcoming|not started|pending|tbd|spike/i.test(issue.status) },
]

// 所有用户（通过 email 归一化去重）
const allUsers = computed(() => {
  const merged = new Map<string, { email: string; name: string }>()
  const nameSet = new Set<string>() // 用于检测重复的显示名称
  
  props.commits?.forEach(c => {
    if (c.author?.email) {
      const raw = c.author.email.trim()
      const norm = normalizeEmail(raw)
      const name = (c.author.name || raw).trim()
      
      if (!merged.has(norm)) {
        merged.set(norm, { email: raw, name })
        nameSet.add(name.toLowerCase())
      } else {
        // 如果新名字更长、更完整（包含空格或混合大小写），则更新
        const existing = merged.get(norm)!
        const oldNameLower = existing.name.toLowerCase()
        const newNameLower = name.toLowerCase()
        
        if (name.length > existing.name.length || 
            (name.includes(' ') && !existing.name.includes(' ')) ||
            (name !== name.toLowerCase() && existing.name === existing.name.toLowerCase())) {
          nameSet.delete(oldNameLower)
          existing.name = name
          nameSet.add(newNameLower)
        }
      }
    }
  })
  
  // 二次去重：如果有相同的显示名称但不同的 email，添加后缀区分
  const result = Array.from(merged.values())
  const nameCount = new Map<string, number>()
  result.forEach(user => {
    const lower = user.name.toLowerCase()
    nameCount.set(lower, (nameCount.get(lower) || 0) + 1)
  })
  
  // 如果有重复的名称，添加 email 前缀区分
  const seenNames = new Map<string, number>()
  return result.map(user => {
    const lower = user.name.toLowerCase()
    if (nameCount.get(lower)! > 1) {
      const count = (seenNames.get(lower) || 0) + 1
      seenNames.set(lower, count)
      return {
        ...user,
        name: `${user.name} (${user.email.split('@')[0]})`
      }
    }
    return user
  })
})

// tabs
const tabs = computed(() => {
  return [
    { key: 'all', label: t('allMembers') },
    ...allUsers.value.map(u => ({ key: normalizeEmail(u.email), label: u.name }))
  ]
})

const selectedTab = ref('all')

// 查找用户名
const findUserName = (normEmail: string) => {
  const user = allUsers.value.find(u => normalizeEmail(u.email) === normEmail)
  return user?.name || normEmail
}

// 全部成员汇总（按状态分组）
const allStatusGroups = computed(() => {
  const groups = statusGroups.map(sg => ({ key: sg.key, label: sg.label, issues: [] as any[] }))
  const issueKeySet = new Set<string>()
  // 收集所有 commit 关联的 issue
  props.commits?.forEach(c => {
    if (c.relatedIssues && Array.isArray(c.relatedIssues)) {
      c.relatedIssues.forEach((issue: any) => {
        if (issue.key) issueKeySet.add(issue.key)
      })
    }
  })
  // 找到这些 issue 的详细信息
  const allIssues = Array.from(issueKeySet).map(key => props.jiraIssues.find((i: any) => i.key === key)).filter(Boolean)
  // 按状态分组
  allIssues.forEach((issue: any) => {
    for (const sg of statusGroups) {
      if (sg.match(issue)) {
        const g = groups.find(g => g.key === sg.key)
        if (g) g.issues.push(issue)
        return
      }
    }
  })
  return groups
})

// 当前用户的状态分组
const currentUserStatusGroups = computed(() => {
  if (selectedTab.value === 'all') return []
  const groups = statusGroups.map(sg => ({ key: sg.key, label: sg.label, issues: [] as any[] }))
  const issueKeySet = new Set<string>()
  // 收集该用户所有 commit 关联的 issue
  props.commits?.forEach(c => {
    if (c.author?.email && normalizeEmail(c.author.email) === selectedTab.value && c.relatedIssues && Array.isArray(c.relatedIssues)) {
      c.relatedIssues.forEach((issue: any) => {
        if (issue.key) issueKeySet.add(issue.key)
      })
    }
  })
  // 找到这些 issue 的详细信息
  const userIssues = Array.from(issueKeySet).map(key => props.jiraIssues.find((i: any) => i.key === key)).filter(Boolean)
  // 按状态分组
  userIssues.forEach((issue: any) => {
    for (const sg of statusGroups) {
      if (sg.match(issue)) {
        const g = groups.find(g => g.key === sg.key)
        if (g) g.issues.push(issue)
        return
      }
    }
  })
  return groups
})

// 获取某个 issue 的所有参与人员
const getIssueContributors = (issue: any) => {
  const contributors = new Set<string>()
  props.commits?.forEach(c => {
    if (c.relatedIssues && Array.isArray(c.relatedIssues)) {
      const hasThisIssue = c.relatedIssues.some((i: any) => i.key === issue.key)
      if (hasThisIssue && c.author?.name) {
        contributors.add(c.author.name)
      }
    }
  })
  return Array.from(contributors)
}

// 全员工作总结
const allWorkSummary = computed(() => {
  const readyCount = allStatusGroups.value.find(g => g.key === 'ready')?.issues.length || 0
  const ongoingCount = allStatusGroups.value.find(g => g.key === 'ongoing')?.issues.length || 0
  const upcomingCount = allStatusGroups.value.find(g => g.key === 'upcoming')?.issues.length || 0
  
  const parts: string[] = []
  if (readyCount > 0) {
    parts.push(locale.value === 'zh' 
      ? `已完成 ${readyCount} 项任务，准备发布` 
      : `Completed ${readyCount} task${readyCount > 1 ? 's' : ''}, ready for release`)
  }
  if (ongoingCount > 0) {
    parts.push(locale.value === 'zh' 
      ? `${ongoingCount} 项任务进行中` 
      : `${ongoingCount} task${ongoingCount > 1 ? 's' : ''} in progress`)
  }
  if (upcomingCount > 0) {
    parts.push(locale.value === 'zh' 
      ? `${upcomingCount} 项任务即将开始` 
      : `${upcomingCount} upcoming task${upcomingCount > 1 ? 's' : ''}`)
  }
  
  if (parts.length === 0) {
    return locale.value === 'zh' ? '本周暂无工作记录。' : 'No work recorded this week.'
  }
  
  const summary = parts.join(locale.value === 'zh' ? '；' : '; ')
  return locale.value === 'zh' 
    ? `本周团队${summary}。` 
    : `This week, the team ${summary}.`
})

// 当前用户工作总结
const currentUserWorkSummary = computed(() => {
  const readyCount = currentUserStatusGroups.value.find(g => g.key === 'ready')?.issues.length || 0
  const ongoingCount = currentUserStatusGroups.value.find(g => g.key === 'ongoing')?.issues.length || 0
  const upcomingCount = currentUserStatusGroups.value.find(g => g.key === 'upcoming')?.issues.length || 0
  
  const parts: string[] = []
  if (readyCount > 0) {
    parts.push(locale.value === 'zh' 
      ? `完成了 ${readyCount} 项任务` 
      : `completed ${readyCount} task${readyCount > 1 ? 's' : ''}`)
  }
  if (ongoingCount > 0) {
    parts.push(locale.value === 'zh' 
      ? `${ongoingCount} 项任务进行中` 
      : `${ongoingCount} task${ongoingCount > 1 ? 's' : ''} in progress`)
  }
  if (upcomingCount > 0) {
    parts.push(locale.value === 'zh' 
      ? `计划开始 ${upcomingCount} 项新任务` 
      : `planning to start ${upcomingCount} new task${upcomingCount > 1 ? 's' : ''}`)
  }
  
  if (parts.length === 0) {
    return locale.value === 'zh' ? '本周暂无工作记录。' : 'No work recorded this week.'
  }
  
  const summary = parts.join(locale.value === 'zh' ? '，' : ', ')
  return locale.value === 'zh' 
    ? `本周${summary}。` 
    : `This week, ${summary}.`
})

</script>

<style scoped>
.user-activity-report {
  width: 100%;
}
.member-row {
  display: flex;
  gap: 24px;
  align-items: flex-start;
}
.member-col {
  flex: 1;
  min-width: 220px;
}
.section-title {
  color: #2563eb;
  margin-bottom: 10px;
  letter-spacing: 0.5px;
}
.section-item {
  background: #f9fafb;
  border-radius: 10px;
  box-shadow: 0 1px 4px rgba(59,130,246,0.04);
  margin-bottom: 12px;
  padding: 12px 16px;
}
.item-title {
  font-weight: 600;
  color: #111827;
  font-size: 1.08rem;
  margin-bottom: 4px;
}
.item-desc {
  color: #374151;
  font-size: 1rem;
  margin-bottom: 4px;
}
.item-issues {
  margin-bottom: 4px;
}
.issue-tag {
  display: inline-block;
  background: #e0e7ff;
  color: #3730a3;
  font-size: 0.95em;
  border-radius: 6px;
  padding: 2px 8px;
  margin-right: 6px;
  margin-bottom: 2px;
}
.item-status {
  color: #059669;
  font-size: 0.98em;
  font-weight: 500;
}
</style>
