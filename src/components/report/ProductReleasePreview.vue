<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200">
    <!-- 复制成功提示 -->
    <transition name="fade">
      <div v-if="copySuccess" class="fixed top-6 left-1/2 z-50 -translate-x-1/2 px-6 py-2 bg-green-500 text-white rounded shadow-lg text-base">
        {{ $t('copySuccess') }}
      </div>
    </transition>
    
    <div class="p-6 border-b border-gray-200">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
          📊 {{ $t('productReleaseChecklist') }}
        </h3>
        <button 
          v-if="onRefresh"
          @click="onRefresh"
          :disabled="isRefreshing"
          class="text-sm text-blue-600 hover:text-blue-800 flex items-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
          type="button"
        >
          <svg v-if="isRefreshing" class="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <span v-else>🔄</span>
        </button>
      </div>
    </div>
    
    <div class="p-6">
      <!-- 概览统计 -->
      <div class="grid grid-cols-3 gap-4 mb-6">
        <a :href="jiraSearchUrl" target="_blank" class="bg-blue-50 rounded-lg p-4 hover:bg-blue-100 transition-colors cursor-pointer">
          <div class="text-2xl font-bold text-blue-600">{{ jiraIssues.length }}</div>
          <div class="text-sm text-gray-600">{{ $t('issuesTotal') }}</div>
        </a>
        <a :href="mergedIssuesSearchUrl" target="_blank" class="bg-green-50 rounded-lg p-4 hover:bg-green-100 transition-colors cursor-pointer">
          <div class="text-2xl font-bold text-green-600">{{ mergedIssuesCount }}</div>
          <div class="text-sm text-gray-600">{{ mergedCardTitle }}</div>
        </a>
        <a :href="notFullyMergedIssuesSearchUrl" target="_blank" class="bg-yellow-50 rounded-lg p-4 hover:bg-yellow-100 transition-colors cursor-pointer">
          <div class="text-2xl font-bold text-yellow-600">{{ partialMergedIssuesCount + notMergedIssuesCount + noCommitsIssuesCount }}</div>
          <div class="text-sm text-gray-600">{{ notMergedCardTitle }}</div>
        </a>
      </div>

      <!-- 发布风险提示 -->
      <div v-if="hasRisks" class="mb-6 p-4 bg-yellow-50 border-l-4 border-yellow-400 rounded">
        <div class="flex items-start">
          <svg class="w-5 h-5 text-yellow-400 mr-2 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
            <path fill-rule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>
          </svg>
          <div>
            <h4 class="text-sm font-semibold text-yellow-800">⚠️ {{ $t('releaseRisk') }}</h4>
            <p class="text-sm text-yellow-700 mt-1">
              {{ $t('matching') }} {{ partialMergedIssuesCount + notMergedIssuesCount + noCommitsIssuesCount }} {{ $t('issuesNotFullyMerged') }}
            </p>
          </div>
        </div>
      </div>

      <!-- Issue 详细列表 -->
      <div class="space-y-4">
        <div v-for="issue in enrichedIssues" :key="issue.key" 
             class="border rounded-lg p-4 hover:shadow-md transition-shadow">
          
          <!-- Issue 头部 -->
          <div class="flex items-start justify-between mb-3">
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-1">
                <a :href="getJiraIssueUrl(issue.key)" target="_blank" 
                   class="text-lg font-semibold text-blue-600 hover:underline">
                  {{ issue.key }}
                </a>
                <span :class="getMergeStatusBadgeClass(issue.mergeStatus)" 
                      class="px-2 py-1 text-xs font-medium rounded">
                  {{ getMergeStatusText(issue.mergeStatus) }}
                </span>
                <span class="px-2 py-1 text-xs font-medium rounded bg-gray-100 text-gray-700">
                  {{ issue.status }}
                </span>
              </div>
              <p class="text-gray-700">{{ issue.summary }}</p>
            </div>
          </div>

          <!-- Commits 信息 -->
          <div class="mt-3">
            <!-- Commits 摘要（始终显示前3个） -->
            <div class="space-y-2">
              <!-- 已合并到 master/main 的 commits -->
              <div v-if="issue.mergedCommits.length > 0">
                <div class="text-xs font-semibold text-green-600 mb-1">
                  {{ getMergedText(issue) }}
                </div>
                <div class="space-y-1">
                  <div v-for="commit in issue.mergedCommits.slice(0, 3)" :key="commit.sha"
                       class="text-xs text-gray-600 pl-3 border-l-2 border-green-300">
                    <code class="text-blue-600">{{ commit.sha.substring(0, 7) }}</code>
                    {{ commit.message.split('\n')[0] }}
                  </div>
                  <!-- 展开按钮（如果超过3个） -->
                  <button 
                    v-if="issue.mergedCommits.length > 3"
                    @click="toggleIssueCommits(issue.key)"
                    class="text-xs text-blue-600 hover:text-blue-800 pl-3 flex items-center gap-1">
                    <svg :class="['w-3 h-3 transition-transform', isIssueExpanded(issue.key) ? 'rotate-90' : '']" 
                         fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                    </svg>
                    {{ isIssueExpanded(issue.key) ? $t('collapse') : `${$t('moreItems')} ${issue.mergedCommits.length - 3} ${$t('items')}` }}
                  </button>
                  <!-- 展开的 commits -->
                  <div v-if="isIssueExpanded(issue.key)" class="space-y-1">
                    <div v-for="commit in issue.mergedCommits.slice(3)" :key="commit.sha"
                         class="text-xs text-gray-600 pl-3 border-l-2 border-green-300">
                      <code class="text-blue-600">{{ commit.sha.substring(0, 7) }}</code>
                      {{ commit.message.split('\n')[0] }}
                    </div>
                  </div>
                </div>
              </div>

              <!-- 未合并的 commits (在分支中) -->
              <div v-if="issue.unmergedCommits.length > 0">
                <div class="text-xs font-semibold text-orange-600 mb-1">
                  {{ getNotMergedText(issue) }} ({{ issue.unmergedCommits.length }})
                </div>
                <div class="space-y-1">
                  <div v-for="commit in issue.unmergedCommits.slice(0, 3)" :key="commit.sha"
                       class="text-xs text-gray-600 pl-3 border-l-2 border-orange-300">
                    <code class="text-blue-600">{{ commit.sha.substring(0, 7) }}</code>
                    {{ commit.message.split('\n')[0] }}
                    <span class="inline-flex items-center ml-2 px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">
                      ⚠ {{ $t('notMerged') }}
                      <span v-if="commit.branch" class="ml-1">({{ commit.branch }})</span>
                    </span>
                  </div>
                  <!-- 展开按钮（如果超过3个） -->
                  <button 
                    v-if="issue.unmergedCommits.length > 3"
                    @click="toggleIssueCommits(issue.key + '-unmerged')"
                    class="text-xs text-orange-600 hover:text-orange-800 pl-3 flex items-center gap-1">
                    <svg :class="['w-3 h-3 transition-transform', isIssueExpanded(issue.key + '-unmerged') ? 'rotate-90' : '']" 
                         fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
                    </svg>
                    {{ isIssueExpanded(issue.key + '-unmerged') ? $t('collapse') : `${$t('moreItems')} ${issue.unmergedCommits.length - 3} ${$t('items')}` }}
                  </button>
                  <!-- 展开的 commits -->
                  <div v-if="isIssueExpanded(issue.key + '-unmerged')" class="space-y-1">
                    <div v-for="commit in issue.unmergedCommits.slice(3)" :key="commit.sha"
                         class="text-xs text-gray-600 pl-3 border-l-2 border-orange-300">
                      <code class="text-blue-600">{{ commit.sha.substring(0, 7) }}</code>
                      {{ commit.message.split('\n')[0] }}
                      <span class="inline-flex items-center ml-2 px-1.5 py-0.5 rounded text-xs font-medium bg-orange-100 text-orange-800">
                        ⚠ {{ $t('notMerged') }}
                        <span v-if="commit.branch" class="ml-1">({{ commit.branch }})</span>
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <!-- PR 信息 (如果有) -->
              <div v-if="issue.pullRequests && issue.pullRequests.length > 0" class="mt-2">
                <div class="text-xs font-semibold text-purple-600 mb-1">
                  🔀 Pull Requests ({{ issue.pullRequests.length }})
                </div>
                <div class="space-y-1">
                  <div v-for="pr in issue.pullRequests" :key="pr.number"
                       class="text-xs text-gray-600 pl-3 border-l-2 border-purple-300">
                    <a :href="pr.url" target="_blank" class="text-blue-600 hover:underline">
                      #{{ pr.number }}
                    </a>
                    <span :class="pr.merged ? 'text-green-600' : 'text-orange-600'" class="ml-1">
                      {{ pr.merged ? `✓ ${$t('prMerged')}` : `⚠ ${$t('notMerged')}` }}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 负责人信息 -->
          <div class="mt-3 pt-3 border-t border-gray-200">
            <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <!-- 经手工程师 (Commit Authors) -->
              <div v-if="getIssueContributors(issue).length > 0" class="flex items-center gap-1">
                <span class="text-gray-500">{{ $t('engineer') }}:</span>
                <span class="text-gray-900">
                  {{ getIssueContributors(issue).map(c => c.name).join(', ') }}
                </span>
              </div>

              <!-- 报告人 (Reporter) -->
              <div v-if="issue.reporter" class="flex items-center gap-1">
                <span class="text-gray-500">{{ $t('reporter') }}:</span>
                <span class="text-gray-900">{{ issue.reporter }}</span>
              </div>

              <!-- 指派人/QA (Assignee) -->
              <div v-if="issue.assignee" class="flex items-center gap-1">
                <span class="text-gray-500">{{ $t('owner') }}:</span>
                <span class="text-gray-900">{{ issue.assignee }}</span>
              </div>

              <!-- 修复版本 (Fix Version) -->
              <div v-if="issue.fixVersions && issue.fixVersions.length > 0" class="flex items-center gap-1">
                <span class="text-gray-500">{{ $t('version') }}:</span>
                <span class="text-gray-900">{{ issue.fixVersions.join(', ') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="mt-6 flex gap-3">
        <button @click="copyReport"
                class="px-4 py-2 bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors">
          📋 {{ $t('copyReport') }}
        </button>
        <button @click="exportToCSV"
                class="px-4 py-2 bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors">
          📊 {{ $t('exportCSV') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useJira } from '../../composables/useJira'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

interface GitHubCommit {
  sha: string
  message: string
  author: {
    name: string
    email: string
    date: string
  }
  url: string
  branch?: string
  isMerged?: boolean
  relatedIssues?: Array<{ key: string; summary: string; status: string }>
}

interface JiraIssue {
  key: string
  summary: string
  status: string
  assignee?: string
  reporter?: string
  fixVersions?: string[]
  pullRequests?: Array<{
    number: number
    url: string
    merged: boolean
  }>
}

interface Props {
  jiraIssues: JiraIssue[]
  commits: GitHubCommit[]
  timeRange?: {
    startDate: Date
    endDate: Date
  }
  onRefresh?: () => void
  isRefreshing?: boolean
}

const props = defineProps<Props>()

const copySuccess = ref(false)

// 使用 useJira composable 获取 Jira 配置
const { jiraConfig } = useJira()

// 检测项目中实际使用的主分支
const detectedMainBranches = computed(() => {
  const branches = new Set<string>()
  props.commits.forEach(commit => {
    if (commit.branch === 'master') branches.add('master')
    if (commit.branch === 'main') branches.add('main')
  })
  return Array.from(branches)
})

// 获取主分支的显示名称
const getMainBranchName = () => {
  const branches = detectedMainBranches.value
  if (branches.length === 0) return 'master' // 默认
  if (branches.length === 1) return branches[0]
  // 如果两个分支都有，优先显示 main（更现代的命名）
  return branches.includes('main') ? 'main' : 'master'
}

// 为每个 issue 添加合并状态信息
const enrichedIssues = computed(() => {
  return props.jiraIssues.map(issue => {
    // 找到与此 issue 相关的所有 commits
    const relatedCommits = props.commits.filter(commit => 
      commit.relatedIssues?.some(ri => ri.key === issue.key)
    )

    // 判断 commit 是否已合并到 master/main，并记录合并到的分支
    const isCommitMerged = (commit: GitHubCommit): { merged: boolean; branch?: string } => {
      // 检查 branch 字段
      if (commit.branch && (commit.branch === 'master' || commit.branch === 'main')) {
        return { merged: true, branch: commit.branch }
      }
      // 检查 isMerged 字段（如果有的话）
      if (commit.isMerged === true) {
        return { merged: true, branch: commit.branch }
      }
      // 检查 commit message 是否包含 merge 到 master/main 的信息
      if (commit.message && /merge/i.test(commit.message)) {
        if (/\bmaster\b/i.test(commit.message)) {
          return { merged: true, branch: 'master' }
        }
        if (/\bmain\b/i.test(commit.message)) {
          return { merged: true, branch: 'main' }
        }
      }
      return { merged: false }
    }

    // 区分已合并和未合并的 commits，并记录合并到的分支
    const mergedCommitsWithBranch = relatedCommits.map(c => ({
      commit: c,
      mergeInfo: isCommitMerged(c)
    }))
    
    const mergedCommits = mergedCommitsWithBranch
      .filter(item => item.mergeInfo.merged)
      .map(item => item.commit)
    
    const unmergedCommits = mergedCommitsWithBranch
      .filter(item => !item.mergeInfo.merged)
      .map(item => item.commit)
    
    // 统计合并到的分支
    const mergedBranches = new Set<string>()
    mergedCommitsWithBranch.forEach(item => {
      if (item.mergeInfo.merged && item.mergeInfo.branch) {
        mergedBranches.add(item.mergeInfo.branch)
      }
    })

    // 确定合并状态
    let mergeStatus: 'merged' | 'partial' | 'not-merged' | 'no-commits'
    if (relatedCommits.length === 0) {
      // 没有找到任何相关 commit
      mergeStatus = 'no-commits'
    } else if (unmergedCommits.length === 0) {
      // 所有 commits 都已合并
      mergeStatus = 'merged'
    } else if (mergedCommits.length === 0) {
      // 有 commits 但全部未合并
      mergeStatus = 'not-merged'
    } else {
      // 部分已合并，部分未合并
      mergeStatus = 'partial'
    }

    return {
      ...issue,
      relatedCommits,
      mergedCommits,
      unmergedCommits,
      mergeStatus,
      mergedBranches: Array.from(mergedBranches)
    }
  })
})

// 统计
const mergedIssuesCount = computed(() => 
  enrichedIssues.value.filter(i => i.mergeStatus === 'merged').length
)

const partialMergedIssuesCount = computed(() => 
  enrichedIssues.value.filter(i => i.mergeStatus === 'partial').length
)

const notMergedIssuesCount = computed(() => 
  enrichedIssues.value.filter(i => i.mergeStatus === 'not-merged').length
)

const noCommitsIssuesCount = computed(() => 
  enrichedIssues.value.filter(i => i.mergeStatus === 'no-commits').length
)

const hasRisks = computed(() => 
  partialMergedIssuesCount.value + notMergedIssuesCount.value + noCommitsIssuesCount.value > 0
)

// 动态的卡片标题
const mergedCardTitle = computed(() => {
  const mainBranch = getMainBranchName()
  return `Merged to ${mainBranch}`
})

const notMergedCardTitle = computed(() => {
  const mainBranch = getMainBranchName()
  return `Not fully merged to ${mainBranch}`
})

// Jira 搜索 URL（用 issue keys 构建搜索链接）
const jiraSearchUrl = computed(() => {
  if (props.jiraIssues.length === 0) return '#'
  
  const issueKeys = props.jiraIssues.map(i => i.key).join(',')
  
  // 构建 JQL 查询：key in (ISSUE-1, ISSUE-2, ...)
  const jql = `key in (${issueKeys})`
  const encodedJql = encodeURIComponent(jql)
  
  // 使用 jiraConfig.value.domain 获取真实域名
  const domain = jiraConfig.value.domain || 'your-domain.atlassian.net'
  return `https://${domain}/issues/?jql=${encodedJql}`
})

// 已合并的 issues 搜索 URL
const mergedIssuesSearchUrl = computed(() => {
  const mergedIssues = enrichedIssues.value.filter(i => i.mergeStatus === 'merged')
  if (mergedIssues.length === 0) return '#'
  
  const issueKeys = mergedIssues.map(i => i.key).join(',')
  const jql = `key in (${issueKeys})`
  const encodedJql = encodeURIComponent(jql)
  const domain = jiraConfig.value.domain || 'your-domain.atlassian.net'
  return `https://${domain}/issues/?jql=${encodedJql}`
})

// 未完全合并的 issues 搜索 URL (包括 partial, not-merged, no-commits)
const notFullyMergedIssuesSearchUrl = computed(() => {
  const notFullyMergedIssues = enrichedIssues.value.filter(i => 
    i.mergeStatus === 'partial' || i.mergeStatus === 'not-merged' || i.mergeStatus === 'no-commits'
  )
  if (notFullyMergedIssues.length === 0) return '#'
  
  const issueKeys = notFullyMergedIssues.map(i => i.key).join(',')
  const jql = `key in (${issueKeys})`
  const encodedJql = encodeURIComponent(jql)
  const domain = jiraConfig.value.domain || 'your-domain.atlassian.net'
  return `https://${domain}/issues/?jql=${encodedJql}`
})

// 团队统计
const totalCommits = computed(() => props.commits.length)

const totalContributors = computed(() => {
  const contributors = new Set(props.commits.map(c => c.author.name))
  return contributors.size
})

const topContributors = computed(() => {
  const commitsByAuthor = new Map<string, { name: string, email: string, count: number }>()
  
  props.commits.forEach(commit => {
    const authorName = commit.author.name
    const authorEmail = commit.author.email
    
    if (!commitsByAuthor.has(authorName)) {
      commitsByAuthor.set(authorName, { name: authorName, email: authorEmail, count: 0 })
    }
    commitsByAuthor.get(authorName)!.count++
  })
  
  return Array.from(commitsByAuthor.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
})

const topAssignees = computed(() => {
  const issuesByAssignee = new Map<string, number>()
  
  props.jiraIssues.forEach(issue => {
    if (issue.assignee) {
      const count = issuesByAssignee.get(issue.assignee) || 0
      issuesByAssignee.set(issue.assignee, count + 1)
    }
  })
  
  return Array.from(issuesByAssignee.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
})

// 辅助函数
const getMergeStatusBadgeClass = (status: string) => {
  switch (status) {
    case 'merged':
      return 'bg-green-100 text-green-800'
    case 'partial':
      return 'bg-yellow-100 text-yellow-800'
    case 'not-merged':
      return 'bg-red-100 text-red-800'
    case 'no-commits':
      return 'bg-gray-100 text-gray-800'
    default:
      return 'bg-gray-100 text-gray-800'
  }
}

const getMergeStatusText = (status: string) => {
  switch (status) {
    case 'merged':
      return t('mergeStatusMerged')
    case 'partial':
      return t('mergeStatusPartial')
    case 'not-merged':
      return t('mergeStatusNotMerged')
    case 'no-commits':
      return t('mergeStatusNoCommits')
    default:
      return t('mergeStatusUnknown')
  }
}

const getJiraIssueUrl = (key: string) => {
  const domain = jiraConfig.value.domain || 'your-domain.atlassian.net'
  return `https://${domain}/browse/${key}`
}

// 获取已合并文本（根据实际分支动态显示）
const getMergedText = (issue: any) => {
  const branches = issue.mergedBranches || []
  if (branches.length === 0) {
    // 没有明确的分支信息，使用默认文本
    return t('mergedToMasterWithCount')
  } else if (branches.length === 1) {
    // 只合并到一个分支
    return `✓ Merged to ${branches[0]} (${issue.mergedCommits.length})`
  } else {
    // 合并到多个分支
    return `✓ Merged to ${branches.join(' & ')} (${issue.mergedCommits.length})`
  }
}

// 获取未合并文本（根据实际分支动态显示）
const getNotMergedText = (issue: any) => {
  const mainBranch = getMainBranchName()
  return `⚠ Not merged to ${mainBranch}`
}

// 获取某个 issue 经手的工程师列表（去重并优先显示完整名字）
const getIssueContributors = (issue: any) => {
  const merged = new Map<string, { name: string, email: string, count: number }>()
  
  issue.relatedCommits.forEach((commit: GitHubCommit) => {
    const authorEmail = commit.author.email.trim()
    const authorName = (commit.author.name || authorEmail).trim()
    const normEmail = authorEmail.toLowerCase()
    
    if (!merged.has(normEmail)) {
      merged.set(normEmail, { name: authorName, email: authorEmail, count: 0 })
    } else {
      const existing = merged.get(normEmail)!
      // 优先选择更长、更完整的名字
      if (authorName.length > existing.name.length || 
          (authorName.includes(' ') && !existing.name.includes(' ')) ||
          (authorName !== authorName.toLowerCase() && existing.name === existing.name.toLowerCase())) {
        existing.name = authorName
      }
    }
    merged.get(normEmail)!.count++
  })
  
  return Array.from(merged.values())
    .sort((a, b) => b.count - a.count)
}

// Commit 展开/折叠状态
const expandedIssues = ref<Set<string>>(new Set())

const toggleIssueCommits = (issueKey: string) => {
  if (expandedIssues.value.has(issueKey)) {
    expandedIssues.value.delete(issueKey)
  } else {
    expandedIssues.value.add(issueKey)
  }
}

const isIssueExpanded = (issueKey: string) => {
  return expandedIssues.value.has(issueKey)
}

// 复制报告
const copyReport = async () => {
  const report = generateTextReport()
  try {
    await navigator.clipboard.writeText(report)
    copySuccess.value = true
    setTimeout(() => { copySuccess.value = false }, 2000)
  } catch (err) {
    console.error(t('copyFailed'), err)
  }
}

const generateTextReport = () => {
  let report = `${t('productReleaseChecklist')}\n`
  report += `${t('generatedAt')}: ${new Date().toLocaleString('zh-CN')}\n\n`
  
  report += `📊 ${t('overview')}\n`
  report += `- ${t('issuesTotal')}: ${props.jiraIssues.length}\n`
  report += `- ${t('fullyMerged')}: ${mergedIssuesCount.value}\n`
  report += `- ${t('partiallyMerged')}: ${partialMergedIssuesCount.value}\n`
  report += `- ${t('notMerged')}: ${notMergedIssuesCount.value}\n`
  report += `- ${t('mergeStatusNoCommits')}: ${noCommitsIssuesCount.value}\n\n`

  if (hasRisks.value) {
    report += `⚠️ ${t('releaseRisk')}\n`
    report += `${t('matching')} ${partialMergedIssuesCount.value + notMergedIssuesCount.value + noCommitsIssuesCount.value} ${t('issuesNotFullyMerged')}\n\n`
  }

  report += `📋 ${t('issueDetails')}\n\n`
  enrichedIssues.value.forEach(issue => {
    report += `${issue.key} - ${getMergeStatusText(issue.mergeStatus)}\n`
    report += `${t('title')}: ${issue.summary}\n`
    report += `${t('status')}: ${issue.status}\n`
    if (issue.assignee) report += `${t('owner')}: ${issue.assignee}\n`
    report += `${t('relatedCommitsCount')}: ${issue.relatedCommits.length} ${t('items')}\n`
    if (issue.mergedCommits.length > 0) {
      report += `  - ${t('prMerged')}: ${issue.mergedCommits.length} ${t('items')}\n`
    }
    if (issue.unmergedCommits.length > 0) {
      report += `  - ${t('notMerged')}: ${issue.unmergedCommits.length} ${t('items')}\n`
    }
    report += `${t('link')}: ${getJiraIssueUrl(issue.key)}\n\n`
  })

  return report
}

// 导出 CSV
const exportToCSV = () => {
  const headers = ['Issue Key', 'Summary', 'Status', 'Assignee', 'Merge Status', 'Total Commits', 'Merged Commits', 'Unmerged Commits', 'URL']
  const rows = enrichedIssues.value.map(issue => [
    issue.key,
    `"${issue.summary.replace(/"/g, '""')}"`,
    issue.status,
    issue.assignee || '',
    getMergeStatusText(issue.mergeStatus),
    issue.relatedCommits.length,
    issue.mergedCommits.length,
    issue.unmergedCommits.length,
    getJiraIssueUrl(issue.key)
  ])

  const csv = [headers, ...rows].map(row => row.join(',')).join('\n')
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `product-release-checklist-${new Date().toISOString().split('T')[0]}.csv`
  link.click()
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
