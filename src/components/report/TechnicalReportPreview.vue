<template>
  <div class="font-sans text-gray-900 bg-white rounded-xl border border-blue-100">
    <!-- header -->
  <div class="px-8 py-5 border-b border-blue-100 flex items-center justify-between">
    <div class="flex items-center">
      <h3 class="text-xl font-bold text-gray-900 flex items-center gap-1 tracking-tight">
        {{$t('trackerView')}}
      </h3>
      <button
        @click="copyCurrentReport"
        class="ml-4 px-3 py-1.5 text-sm rounded-lg transition-colors font-medium bg-blue-600 text-white hover:bg-blue-700 focus:ring-2 focus:ring-blue-200 focus:outline-none shadow-none"
      >
        📋 {{$t('copyCurrentView')}}
      </button>
    </div>
    <button 
      @click="handleRefresh"
      class="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1"
      type="button"
    >
      <svg v-if="isRefreshing" class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
      </svg>
      <span v-else>🔄</span>
    </button>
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
          {{$t(tab.label)}}
        </button>
      </div>

  <!-- 追踪视图 Box -->
      <div
  id="trackerBox"
        class="relative rounded-xl bg-white p-7"
      >
  <!-- 追踪汇总 -->
        <div v-if="selectedTab === 'all'">

          <div class="flex items-start justify-between mb-6">
            <div class="text-lg font-bold text-gray-900 tracking-tight">{{$t('allTrackingView')}} {{ formattedTimeRange }}</div>
          </div>

          <div class="space-y-8">
            <div v-if="allDone.length">
              <div class="text-base font-semibold mb-3 text-gray-900">{{$t('completedItems')}}</div>
              <ul>
                <li v-for="issue in allDone" :key="issue.key" class="py-4 border-b border-gray-100 last:border-b-0">
                  <div class="text-base font-medium text-gray-900 flex items-center gap-2">
                    <a :href="jiraUrl(issue.key)" target="_blank" class="text-blue-600 underline font-mono">{{ issue.key }}</a>
                    <span class="ml-2">{{ issueTitle(issue) }}</span>
                  </div>
                    <div class="text-sm text-gray-500 mt-2">{{$t('assigneeLabel')}} {{ issueAssignee(issue) }} · {{$t('statusLabel')}} {{ issueStatus(issue) }}</div>
                    <div class="text-xs text-blue-500 mt-1" v-if="showMergedToMaster(issue)">{{$t('mergedToMaster')}}</div>
                    <div class="text-xs text-gray-400 mt-1" v-else>{{$t('notMergedToMaster')}}</div>
                </li>
              </ul>
            </div>

            <div v-if="allDoing.length">
              <div class="text-base font-semibold mb-3 text-gray-900">{{$t('inProgressTasks')}}</div>
              <ul>
                <li v-for="issue in allDoing" :key="issue.key" class="py-4 border-b border-gray-100 last:border-b-0">
                  <div class="text-base font-medium text-gray-900 flex items-center gap-2">
                    <a :href="jiraUrl(issue.key)" target="_blank" class="text-blue-600 underline font-mono">{{ issue.key }}</a>
                    <span class="ml-2">{{ issueTitle(issue) }}</span>
                  </div>
                  <div class="text-sm text-gray-500 mt-2">{{$t('assigneeLabel')}} {{ issueAssignee(issue) }} · {{$t('statusLabel')}} {{ issueStatus(issue) }}</div>
                </li>
              </ul>
            </div>

            <div v-if="!allDone.length && !allDoing.length">
              <p class="text-sm text-gray-400">{{$t('noTrackingTasks')}}</p>
            </div>
          </div>
        </div>

        <!-- 个人视图 -->
        <div v-else>

          <div class="flex items-start justify-between mb-6">
            <div class="text-lg font-bold text-gray-900 tracking-tight">{{ currentUserLabel }} {{ formattedTimeRange }}</div>
          </div>

          <div class="space-y-8">
            <div v-if="userDone.length">
              <div class="text-base font-semibold mb-3 text-gray-900">{{$t('completedTasks')}}</div>
              <ul>
                <li v-for="issue in userDone" :key="issue.key" class="py-4 border-b border-gray-100 last:border-b-0">
                  <div class="text-base font-medium text-gray-900 flex items-center gap-2">
                    <a :href="jiraUrl(issue.key)" target="_blank" class="text-blue-600 underline font-mono">{{ issue.key }}</a>
                    <span class="ml-2">{{ issueTitle(issue) }}</span>
                  </div>
                    <div class="text-sm text-gray-500 mt-2">{{$t('assigneeLabel')}} {{ issueAssignee(issue) }} · {{$t('statusLabel')}} {{ issueStatus(issue) }}</div>
                    <div class="text-xs text-blue-500 mt-1" v-if="showMergedToMaster(issue)">{{$t('mergedToMaster')}}</div>
                    <div class="text-xs text-gray-400 mt-1" v-else>{{$t('notMergedToMaster')}}</div>
                </li>
              </ul>
            </div>

            <div v-if="userDoing.length">
              <div class="text-base font-semibold mb-3 text-gray-900">{{$t('inProgressTasks')}}</div>
              <ul>
                <li v-for="issue in userDoing" :key="issue.key" class="py-4 border-b border-gray-100 last:border-b-0">
                  <div class="text-base font-medium text-gray-900 flex items-center gap-2">
                    <a :href="jiraUrl(issue.key)" target="_blank" class="text-blue-600 underline font-mono">{{ issue.key }}</a>
                    <span class="ml-2">{{ issueTitle(issue) }}</span>
                  </div>
                    <div class="text-sm text-gray-500 mt-2">{{$t('assigneeLabel')}} {{ issueAssignee(issue) }} · {{$t('statusLabel')}} {{ issueStatus(issue) }}</div>
                      <div class="text-xs text-blue-500 mt-1" v-if="showMergedToMaster(issue)">{{$t('mergedToMaster')}}</div>
                      <div class="text-xs text-gray-400 mt-1" v-else>{{$t('notMergedToMaster')}}</div>
                </li>
              </ul>
            </div>

            <div v-if="!userDone.length && !userDoing.length">
              <p class="text-sm text-gray-400">{{$t('noJiraTasksThisWeek')}}</p>
            </div>
          </div>
        </div>
      </div> <!-- /reportBox -->
    </div>

    <!-- 中央 Toast -->
    <transition name="fade">
      <div
        v-if="showToast"
        class="fixed top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 
               bg-blue-600 text-white text-sm px-6 py-2.5 rounded-lg shadow-lg z-50 font-medium"
        style="min-width: 120px; text-align: center;"
      >
        {{ toastMessage }}
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { computed, onMounted, ref } from 'vue'
import { useGitHub } from '../../composables/useGitHub'
import { useJira } from '../../composables/useJira'

/* types */
interface JiraIssue {
  key: string
  fields?: any
  summary?: string
  status?: string
}
interface Commit {
  author?: {
    name?: string
    email?: string
  }
  relatedIssues?: Array<{ key: string }>
}

/* props */
const props = withDefaults(defineProps<{
  jiraIssues: JiraIssue[]
  commits: Commit[]
  timeRange?: { startDate: Date; endDate: Date }
  onRefresh?: () => void
  isRefreshing?: boolean
}>(), {
  isRefreshing: false
})

/* emits */
const emit = defineEmits<{
  refresh: []
}>()

const { githubConfig, loadGitHubConfig } = useGitHub()
const { jiraConfig } = useJira()

/* current user */
const currentUserEmail = ref<string>('')

onMounted(async () => {
  await loadGitHubConfig()
  if (githubConfig.value.token) {
    try {
      const response = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `token ${githubConfig.value.token}`,
          Accept: 'application/vnd.github.v3+json'
        }
      })
      if (response.ok) {
        const user = await response.json()
        console.log('[TechnicalReportPreview] GitHub user API 响应:', user)
        
        // 优先使用 email，如果没有 email 则不设置 currentUserEmail
        // 这样就不会出现 "My Report" tab
        if (user.email && user.email.includes('@')) {
          currentUserEmail.value = user.email
        } else {
          console.warn('[TechnicalReportPreview] GitHub 用户没有公开 email，不显示 "My Report" tab')
          currentUserEmail.value = ''
        }
      }
    } catch (err) {
      console.error('获取当前用户邮箱出错:', err)
    }
  }
})

// 判断 issue 是否已合入 master/main 分支
const showMergedToMaster = (issue: JiraIssue) => {
  const relatedCommits = (props.commits || []).filter(
    c => Array.isArray(c.relatedIssues) && c.relatedIssues.some(ri => ri.key === issue.key)
  )
  return relatedCommits.some(c => {
    if ('branch' in c && (c as any).branch && ((c as any).branch === 'master' || (c as any).branch === 'main')) return true
    if ('message' in c && typeof (c as any).message === 'string' && /master|main/i.test((c as any).message) && /merge/i.test((c as any).message)) return true
    return false
  })
}

/* helper */
function normalizeEmail(email?: string) {
  return email ? email.trim().toLowerCase().replace(/\+[^@]*/, '') : ''
}
function jiraUrl(key: string) {
  return `https://${jiraConfig.value.domain}/browse/${key}`
}
function issueTitle(issue: JiraIssue) {
  return issue.fields?.summary || issue.summary || ''
}
function issueStatus(issue: JiraIssue) {
  return issue.fields?.status?.name || issue.status || '未开始'
}
function issueAssignee(issue: JiraIssue) {
  return issue.fields?.assignee?.displayName || issue.fields?.assignee?.name || issue.fields?.assignee || t('unassigned')
}
function isDoneStatus(status: string) {
  if (!status) return false
  return /done|完成|已完成|已关闭|closed|已解决|resolved|merged|qa|测试|release|上线|deployed|prod|发布|3\.5/i.test(status)
}

/* users derived from commits */
const allUsers = computed(() => {
  const merged = new Map<string, { email: string; name: string; commitCount: number }>()
  const nameSet = new Set<string>() // 用于检测重复的显示名称
  
  props.commits?.forEach(c => {
    if (c.author?.email) {
      const raw = c.author.email.trim()
      const norm = normalizeEmail(raw)
      const name = (c.author.name || raw).trim()
      
      console.log(`[TechnicalReportPreview] 处理 commit author - raw email: "${raw}", normalized: "${norm}", name: "${name}"`)
      
      if (!merged.has(norm)) {
        merged.set(norm, { email: raw, name, commitCount: 1 })
        nameSet.add(name.toLowerCase())
      } else {
        // 优先选择更长、更完整的名字，并累计 commit 数
        const existing = merged.get(norm)!
        existing.commitCount++
        
        const oldNameLower = existing.name.toLowerCase()
        const newNameLower = name.toLowerCase()
        
        if (name.length > existing.name.length || 
            (name.includes(' ') && !existing.name.includes(' ')) ||
            (name !== name.toLowerCase() && existing.name === existing.name.toLowerCase())) {
          nameSet.delete(oldNameLower)
          existing.name = name
          nameSet.add(newNameLower)
        }
        // 更新 email 为更完整的版本（优先有 @ 符号的）
        if (raw.includes('@') && !existing.email.includes('@')) {
          existing.email = raw
        }
      }
    }
  })
  
  if (currentUserEmail.value) {
    const myNorm = normalizeEmail(currentUserEmail.value)
    console.log(`[TechnicalReportPreview] 添加当前用户 - raw: "${currentUserEmail.value}", normalized: "${myNorm}"`)
    
    // 只有当 normalized email 包含 @ 符号时才添加（说明是有效的 email）
    // 并且只在不存在时添加（不覆盖已有的 commit 数据）
    if (myNorm.includes('@') && !merged.has(myNorm)) {
      // try to find name from commits
      let myName = currentUserEmail.value
      for (const c of props.commits || []) {
        if (c.author?.email && normalizeEmail(c.author.email) === myNorm && c.author.name) {
          myName = c.author.name
          break
        }
      }
      merged.set(myNorm, { email: myNorm, name: myName, commitCount: 0 })
      nameSet.add(myName.toLowerCase())
    }
  }
  
  // 二次去重：如果有相同的显示名称但不同的 email，保留 commit 数更多的
  const result = Array.from(merged.values())
  console.log('[TechnicalReportPreview] 初始用户列表 (带 commit 数):', result)
  
  const nameCount = new Map<string, number>()
  result.forEach(user => {
    const lower = user.name.toLowerCase()
    nameCount.set(lower, (nameCount.get(lower) || 0) + 1)
  })
  
  console.log('[TechnicalReportPreview] 名称计数:', Array.from(nameCount.entries()))
  
  // 如果有重复的名称，添加 email 前缀区分
  const seenNames = new Map<string, number>()
  const finalResult = result.map(user => {
    const lower = user.name.toLowerCase()
    if (nameCount.get(lower)! > 1) {
      const count = (seenNames.get(lower) || 0) + 1
      seenNames.set(lower, count)
      console.log(`[TechnicalReportPreview] 检测到重复名称: ${user.name} (commits: ${user.commitCount}), 添加后缀`)
      return {
        email: user.email,
        name: `${user.name} (${user.email.split('@')[0]})`
      }
    }
    return {
      email: user.email,
      name: user.name
    }
  })
  
  console.log('[TechnicalReportPreview] 最终用户列表:', finalResult)
  return finalResult
})

/* tabs */
const tabs = computed(() => {
  console.log('[TechnicalReportPreview] 生成 tabs, currentUserEmail:', currentUserEmail.value)
  console.log('[TechnicalReportPreview] allUsers:', allUsers.value)
  
  // 始终显示 All Users + 所有用户的个人 tab（不区分当前用户）
  const generatedTabs = [
    { key: 'all', label: t('allUsers') },
    ...allUsers.value.map(u => ({ key: normalizeEmail(u.email), label: u.name }))
  ]
  
  console.log('[TechnicalReportPreview] 最终 tabs:', generatedTabs)
  return generatedTabs
})

const selectedTab = ref('all')

/* current user label for header */
const currentUserLabel = computed(() => {
  // 直接根据 selectedTab 查找用户名
  if (selectedTab.value === 'all') return t('allUsers')
  return findUserName(selectedTab.value)
})

/* time range formatting (short) */
function formatDateShort(d?: Date) {
  if (!d) return ''
  try {
    const date = d instanceof Date ? d : new Date(d)
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) // e.g. Mon Sep 15
  } catch {
    return String(d)
  }
}
const formattedTimeRange = computed(() => {
  if (props.timeRange?.startDate && props.timeRange?.endDate) {
    return `(${formatDateShort(props.timeRange.startDate)} ${t('toSeparator')} ${formatDateShort(props.timeRange.endDate)})`
  }
  return ''
})

/* --------- ALL summary partition ---------- */
const allDone = computed(() => {
  return (props.jiraIssues || []).filter(i => isDoneStatus(issueStatus(i)))
})
const allDoing = computed(() => {
  return (props.jiraIssues || []).filter(i => !isDoneStatus(issueStatus(i)))
})

/* --------- per-user report helpers (based on commits -> relatedIssues) ---------- */
function getUserRelatedIssues(normUserEmail: string) {
  const userCommits = (props.commits || []).filter(c => c.author?.email && normalizeEmail(c.author.email) === normUserEmail)
  const relatedKeys = new Set<string>()
  userCommits.forEach(c => {
    if (Array.isArray(c.relatedIssues)) {
      c.relatedIssues.forEach(ri => ri && ri.key && relatedKeys.add(ri.key))
    }
  })
  const issues = (props.jiraIssues || []).filter(i => relatedKeys.has(i.key))
  const done = issues.filter(i => isDoneStatus(issueStatus(i)))
  const doing = issues.filter(i => !isDoneStatus(issueStatus(i)))
  return { done, doing }
}

/* computed lists for current selections */
const userDone = computed(() => {
  if (selectedTab.value === 'all') return []
  return getUserRelatedIssues(selectedTab.value).done
})
const userDoing = computed(() => {
  if (selectedTab.value === 'all') return []
  return getUserRelatedIssues(selectedTab.value).doing
})

/* find user display name */
function findUserName(emailOrKey: string) {
  const norm = normalizeEmail(emailOrKey)
  return allUsers.value.find(u => normalizeEmail(u.email) === norm)?.name || emailOrKey
}

/* ---------- copy logic & toast ---------- */
const showToast = ref(false)
const toastMessage = ref('')

function showCenteredToast(text: string, ms = 1800) {
  toastMessage.value = text
  showToast.value = true
  setTimeout(() => {
    showToast.value = false
    toastMessage.value = ''
  }, ms)
}

/* build plain text for current view and copy */
function buildPlainTextForCurrentView() {
  let txt = ''
  if (selectedTab.value === 'all') {
    txt += t('allUsers') + ' ' + formattedTimeRange.value + '\n\n'
    if (allDone.value.length) {
      txt += t('completedTasks') + '\n'
      allDone.value.forEach(i => {
        txt += i.key + ' — ' + issueTitle(i) + ' (' + t('assigneeLabel') + ' ' + issueAssignee(i) + ', ' + t('statusLabel') + ' ' + issueStatus(i) + ')\n'
      })
      txt += '\n'
    }
    if (allDoing.value.length) {
      txt += t('inProgressTasks') + '\n'
      allDoing.value.forEach(i => {
        txt += i.key + ' — ' + issueTitle(i) + ' (' + t('assigneeLabel') + ' ' + issueAssignee(i) + ', ' + t('statusLabel') + ' ' + issueStatus(i) + ')\n'
      })
      txt += '\n'
    }
  } else {
    const userLabel = findUserName(selectedTab.value)
    txt += userLabel + ' ' + formattedTimeRange.value + '\n\n'
    const { done, doing } = getUserRelatedIssues(selectedTab.value)
    if (done.length) {
      txt += t('completedTasks') + '\n'
      done.forEach(i => (txt += i.key + ' — ' + issueTitle(i) + ' (' + t('statusLabel') + ' ' + issueStatus(i) + ')\n'))
      txt += '\n'
    }
    if (doing.length) {
      txt += t('inProgressTasks') + '\n'
      doing.forEach(i => (txt += i.key + ' — ' + issueTitle(i) + ' (' + t('statusLabel') + ' ' + issueStatus(i) + ')\n'))
      txt += '\n'
    }
    if (!done.length && !doing.length) {
      txt += t('noJiraTasksThisWeek') + '\n'
    }
  }
  return txt.trim()
}

function copyCurrentReport() {
  const txt = buildPlainTextForCurrentView()
  navigator.clipboard.writeText(txt).then(() => {
    showCenteredToast(t('copiedToClipboard'))
  }).catch(err => {
    console.error(t('copyFailed'), err)
    showCenteredToast(t('copyFailed'))
  })
}

/* refresh handler */
function handleRefresh() {
  console.log('[TechnicalReportPreview] 刷新按钮被点击')
  // 触发 emit 事件让父组件处理刷新
  emit('refresh')
  // 如果有 onRefresh prop，也调用它（向后兼容）
  if (props.onRefresh) {
    props.onRefresh()
  } else {
    // 如果没有传 onRefresh，尝试触发浏览器事件通知父组件
    console.warn('[TechnicalReportPreview] 没有提供 onRefresh 回调，请在父组件中监听 @refresh 事件')
  }
}
</script>

<style scoped>
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style>
