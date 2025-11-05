<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200">
    <div class="p-6 border-b border-gray-200">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
          📈 {{ t('productTrend.title') || '产品交付趋势' }}
          <span class="text-sm font-normal text-gray-500">
            {{ t('productTrend.subtitle') || '关注交付进度与节奏' }}
          </span>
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

    <div class="p-6 space-y-6">
      <!-- 核心指标卡片 -->
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <!-- 完成率 -->
        <div class="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4 border border-green-200">
          <div class="flex items-center justify-between mb-2">
            <span class="text-sm font-medium text-green-700">{{ t('productTrend.completionRate') || '完成率' }}</span>
            <svg class="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
          </div>
          <div class="text-3xl font-bold text-green-600">{{ completionRate }}%</div>
          <div class="text-xs text-green-600 mt-1">
            {{ closedIssues.length }} / {{ totalIssues }} {{ t('productTrend.completed') || '已完成' }}
          </div>
        </div>

        <!-- 未完成 -->
        <div class="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4 border border-orange-200">
          <div class="flex items-center justify-between mb-2">
            <span class="text-sm font-medium text-orange-700">{{ t('productTrend.remaining') || '剩余任务' }}</span>
            <svg class="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
          </div>
          <div class="text-3xl font-bold text-orange-600">{{ openIssues.length }}</div>
          <div class="text-xs text-orange-600 mt-1">
            {{ t('productTrend.needsAttention') || '需要关注' }}
          </div>
        </div>

        <!-- 阻塞任务 -->
        <div :class="[
          'rounded-lg p-4 border',
          blockedIssues.length > 0 
            ? 'bg-gradient-to-br from-red-50 to-red-100 border-red-200' 
            : 'bg-gradient-to-br from-gray-50 to-gray-100 border-gray-200'
        ]">
          <div class="flex items-center justify-between mb-2">
            <span :class="[
              'text-sm font-medium',
              blockedIssues.length > 0 ? 'text-red-700' : 'text-gray-700'
            ]">{{ t('productTrend.blocked') || '阻塞任务' }}</span>
            <svg v-if="blockedIssues.length > 0" class="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
            </svg>
            <svg v-else class="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
            </svg>
          </div>
          <div :class="[
            'text-3xl font-bold',
            blockedIssues.length > 0 ? 'text-red-600' : 'text-gray-600'
          ]">{{ blockedIssues.length }}</div>
          <div :class="[
            'text-xs mt-1',
            blockedIssues.length > 0 ? 'text-red-600' : 'text-gray-600'
          ]">
            {{ blockedIssues.length > 0 ? t('productTrend.urgentAction') : t('productTrend.noBlocked') || '需紧急处理' }}
          </div>
        </div>

        <!-- 平均完成周期 -->
        <div class="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4 border border-blue-200">
          <div class="flex items-center justify-between mb-2">
            <span class="text-sm font-medium text-blue-700">{{ t('productTrend.avgCycleTime') || '平均周期' }}</span>
            <svg class="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"></path>
            </svg>
          </div>
          <div class="text-3xl font-bold text-blue-600">{{ avgCycleTime }}</div>
        </div>
      </div>

      <!-- 状态分布与趋势 -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- 状态分布 -->
        <div class="border border-gray-200 rounded-lg p-4">
          <h4 class="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            📊 {{ t('productTrend.statusDistribution') || '状态分布' }}
          </h4>
          <div class="space-y-3">
            <div v-for="(count, status) in statusDistribution" :key="status" class="flex items-center gap-3">
              <div class="flex-1">
                <div class="flex items-center justify-between mb-1">
                  <span class="text-sm font-medium text-gray-700">{{ status }}</span>
                  <span class="text-sm text-gray-600">{{ count }} ({{ Math.round(count / totalIssues * 100) }}%)</span>
                </div>
                <div class="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    :class="getStatusBarColor(String(status))"
                    class="h-2 rounded-full transition-all duration-500"
                    :style="{ width: `${(count / totalIssues * 100)}%` }"
                  ></div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 可能卡住的任务 -->
        <div class="border border-gray-200 rounded-lg p-4">
          <h4 class="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
            ⏰ {{ t('productTrend.stuckIssues') || '可能卡住的任务' }}
            <span class="text-xs font-normal text-gray-500">({{ t('productTrend.over7Days') || '超过7天未更新' }})</span>
          </h4>
          <div v-if="stuckIssues.length === 0" class="text-center py-6 text-gray-400">
            <svg class="w-12 h-12 mx-auto mb-2 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <p class="text-sm">{{ t('productTrend.noStuckIssues') || '无卡住的任务' }}</p>
          </div>
          <div v-else class="space-y-2 max-h-64 overflow-y-auto">
            <div 
              v-for="issue in stuckIssues.slice(0, 5)" 
              :key="issue.key"
              class="p-3 bg-yellow-50 border border-yellow-200 rounded-lg hover:bg-yellow-100 transition-colors"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="flex-1 min-w-0">
                  <a 
                    :href="getJiraIssueUrl(issue.key)" 
                    target="_blank"
                    class="text-sm font-medium text-blue-600 hover:underline"
                  >
                    {{ issue.key }}
                  </a>
                  <p class="text-xs text-gray-600 mt-1 line-clamp-2">{{ issue.summary }}</p>
                  <div class="flex items-center gap-2 mt-2">
                    <span class="px-2 py-0.5 bg-yellow-200 text-yellow-800 text-xs rounded">{{ issue.status }}</span>
                    <span class="text-xs text-gray-500">{{ getDaysStuck(issue) }} {{ t('productTrend.daysStuck') || '天未更新' }}</span>
                  </div>
                </div>
              </div>
            </div>
            <div v-if="stuckIssues.length > 5" class="text-center pt-2">
              <span class="text-xs text-gray-500">{{ t('productTrend.andMore') || '还有' }} {{ stuckIssues.length - 5 }} {{ t('productTrend.moreIssues') || '个' }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 每日提交趋势 -->
      <div class="border border-gray-200 rounded-lg p-4">
        <h4 class="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
          💻 {{ t('productTrend.dailyCommitTrend') || '每日提交趋势' }}
          <span class="text-xs font-normal text-gray-500">{{ t('productTrend.healthCheck') || '开发节奏健康度检查' }}</span>
        </h4>
        
        <!-- 趋势分析摘要 - 只在版本未完成时显示 -->
        <div v-if="!isVersionCompleted" class="mb-4 p-3 rounded-lg" :class="commitHealthClass">
          <div class="flex items-start gap-2">
            <svg class="w-5 h-5 flex-shrink-0 mt-0.5" :class="commitHealthIconClass" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" :d="commitHealthIcon"></path>
            </svg>
            <div class="flex-1">
              <p class="text-sm font-medium" :class="commitHealthTextClass">{{ commitHealthTitle }}</p>
              <p class="text-xs mt-1" :class="commitHealthTextClass">{{ commitHealthMessage }}</p>
            </div>
          </div>
        </div>
        
        <!-- 已完成版本的提示 -->
        <div v-if="isVersionCompleted" class="mb-4 p-3 rounded-lg bg-gray-50 border border-gray-200">
          <div class="flex items-start gap-2">
            <svg class="w-5 h-5 flex-shrink-0 mt-0.5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <div class="flex-1">
              <p class="text-sm font-medium text-gray-700">{{ t('productTrend.versionCompleted') || '✅ 版本已完成' }}</p>
              <p class="text-xs mt-1 text-gray-600">{{ t('productTrend.versionCompletedMsg') || '所有 issues 已关闭，以下为历史提交记录' }}</p>
            </div>
          </div>
        </div>

        <!-- 每日提交趋势图 -->
        <div class="space-y-2">
          <!-- SVG 折线图 -->
          <div class="w-full h-32 relative">
            <svg class="w-full h-full" viewBox="0 0 800 120" preserveAspectRatio="none">
              <!-- 背景网格线 -->
              <line v-for="i in 5" :key="`grid-${i}`" 
                x1="0" :y1="i * 24" x2="800" :y2="i * 24" 
                stroke="#e5e7eb" stroke-width="0.5" />
              
              <!-- 折线路径 -->
              <polyline 
                :points="lineChartPoints"
                fill="none" 
                stroke="#3b82f6" 
                stroke-width="2"
                stroke-linejoin="round"
              />
              
              <!-- 填充区域 -->
              <polygon 
                :points="areaChartPoints"
                fill="url(#gradient)" 
                opacity="0.3"
              />
              
              <!-- 数据点 -->
              <circle 
                v-for="(point, index) in dailyCommitData" 
                :key="index"
                :cx="getPointX(index)"
                :cy="getPointY(point.count)"
                r="3"
                :fill="point.count > 0 ? '#3b82f6' : '#d1d5db'"
                class="cursor-pointer"
              >
                <title>{{ formatShortDate(point.date) }}: {{ point.count }} commits</title>
              </circle>
              
              <!-- 渐变定义 -->
              <defs>
                <linearGradient id="gradient" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" style="stop-color:#3b82f6;stop-opacity:1" />
                  <stop offset="100%" style="stop-color:#3b82f6;stop-opacity:0" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          
          <!-- X 轴日期标签 -->
          <div class="flex justify-between text-xs text-gray-500 px-1">
            <span>{{ dailyCommitData.length > 0 ? formatShortDate(dailyCommitData[0].date) : '' }}</span>
            <span v-if="dailyCommitData.length > 7">{{ dailyCommitData.length > 7 ? formatShortDate(dailyCommitData[Math.floor(dailyCommitData.length / 2)].date) : '' }}</span>
            <span>{{ dailyCommitData.length > 0 ? formatShortDate(dailyCommitData[dailyCommitData.length - 1].date) : '' }}</span>
          </div>
        </div>

        <!-- 统计信息 -->
        <div class="mt-4 pt-4 border-t border-gray-200 grid grid-cols-3 gap-4 text-center">
          <div>
            <div class="text-lg font-bold text-gray-900">{{ totalCommitsInPeriod }}</div>
            <div class="text-xs text-gray-500">{{ t('productTrend.totalCommits') || '总提交数' }}</div>
          </div>
          <div>
            <div class="text-lg font-bold text-gray-900">{{ avgCommitsPerDay }}</div>
            <div class="text-xs text-gray-500">{{ t('productTrend.avgPerDay') || '日均提交' }}</div>
          </div>
          <div>
            <div class="text-lg font-bold text-gray-900">{{ activeDays }}</div>
            <div class="text-xs text-gray-500">{{ t('productTrend.activeDays') || '活跃天数' }}</div>
          </div>
        </div>
      </div>

      <!-- Issue 完成周期分析 -->
      <div class="border border-gray-200 rounded-lg p-4">
        <h4 class="text-sm font-semibold text-gray-900 mb-4 flex items-center gap-2">
          ⏱️ {{ t('productTrend.cycleTimeAnalysis') || 'Issue 完成周期分析' }}
        </h4>
        
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <!-- 最快完成 -->
          <button 
            @click="showCycleTimeDetails('fastest')"
            class="text-center p-3 bg-green-50 rounded-lg border border-green-200 hover:bg-green-100 transition-colors cursor-pointer"
          >
            <div class="text-2xl font-bold text-green-600">{{ fastestCycleTime }}</div>
            <div class="text-xs text-green-700 mt-1">{{ t('productTrend.fastest') || '最快' }}</div>
            <div class="text-xs text-green-600 mt-1 font-medium">{{ fastestIssueCount }} {{ t('productTrend.issues') || 'issues' }}</div>
          </button>
          <!-- 平均周期 -->
          <button 
            @click="showCycleTimeDetails('average')"
            class="text-center p-3 bg-blue-50 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer"
          >
            <div class="text-2xl font-bold text-blue-600">{{ avgCycleTime }}</div>
            <div class="text-xs text-blue-700 mt-1">{{ t('productTrend.average') || '平均' }}</div>
            <div class="text-xs text-blue-600 mt-1 font-medium">{{ averageIssueCount }} {{ t('productTrend.issues') || 'issues' }}</div>
          </button>
          <!-- 最慢完成 -->
          <button 
            @click="showCycleTimeDetails('slowest')"
            class="text-center p-3 bg-orange-50 rounded-lg border border-orange-200 hover:bg-orange-100 transition-colors cursor-pointer"
          >
            <div class="text-2xl font-bold text-orange-600">{{ slowestCycleTime }}</div>
            <div class="text-xs text-orange-700 mt-1">{{ t('productTrend.slowest') || '最慢' }}</div>
            <div class="text-xs text-orange-600 mt-1 font-medium">{{ slowestIssueCount }} {{ t('productTrend.issues') || 'issues' }}</div>
          </button>
        </div>

        <!-- 按类型分析（如果有类型信息） -->
        <div v-if="cycleTimeByType.length > 0" class="space-y-3">
          <div class="text-xs font-medium text-gray-700 mb-2">{{ t('productTrend.byIssueType') || '按 Issue 类型' }}</div>
          <div v-for="item in cycleTimeByType" :key="item.type" class="flex items-center justify-between p-2 bg-gray-50 rounded">
            <span class="text-sm text-gray-700">{{ item.type }}</span>
            <div class="flex items-center gap-2">
              <span class="text-sm font-medium text-gray-900">{{ item.avgDays }} {{ t('productTrend.days') || '天' }}</span>
              <span class="text-xs text-gray-500">({{ item.count }} issues)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <!-- 周期时间详情弹窗 -->
    <div v-if="showDialog" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" @click="showDialog = false">
      <div class="bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[80vh] overflow-hidden" @click.stop>
        <div class="p-4 border-b border-gray-200 flex items-center justify-between">
          <h3 class="text-lg font-semibold text-gray-900">{{ dialogTitle }}</h3>
          <button @click="showDialog = false" class="text-gray-400 hover:text-gray-600">
            <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
            </svg>
          </button>
        </div>
        <div class="p-4 overflow-y-auto max-h-[calc(80vh-80px)]">
          <div v-if="dialogIssues.length === 0" class="text-center py-8 text-gray-500">
            暂无数据
          </div>
          <div v-else class="space-y-2">
            <div 
              v-for="issue in dialogIssues" 
              :key="issue.key"
              class="p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="flex-1">
                  <a 
                    :href="getJiraIssueUrl(issue.key)" 
                    target="_blank"
                    class="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline"
                  >
                    {{ issue.key }}
                  </a>
                  <p class="text-sm text-gray-700 mt-1">{{ issue.summary }}</p>
                  <div class="flex items-center gap-2 mt-2">
                    <span class="px-2 py-0.5 bg-green-200 text-green-800 text-xs rounded">{{ issue.status }}</span>
                    <span class="text-xs text-gray-500">{{ issue.cycleTime }} {{ t('productTrend.days') || '天' }}</span>
                  </div>
                </div>
              </div>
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
import { useJira } from '../../composables/useJira'
import type { JiraIssue, GitHubCommit } from '../../types/report'

const { t } = useI18n()
const { jiraConfig } = useJira()

// 弹窗状态
const showDialog = ref(false)
const dialogTitle = ref('')
const dialogIssues = ref<Array<JiraIssue & { cycleTime: number }>>([])

interface Props {
  jiraIssues: JiraIssue[]
  commits: GitHubCommit[]
  timeRange: {
    startDate: Date
    endDate: Date
  }
  onRefresh?: () => void
  isRefreshing?: boolean
}

const props = defineProps<Props>()

// 基础统计
const totalIssues = computed(() => props.jiraIssues.length)
const closedIssues = computed(() => 
  props.jiraIssues.filter(issue => 
    issue.status?.toLowerCase().includes('done') || 
    issue.status?.toLowerCase().includes('closed') ||
    issue.status?.toLowerCase().includes('resolved')
  )
)
const openIssues = computed(() => 
  props.jiraIssues.filter(issue => !closedIssues.value.includes(issue))
)
const blockedIssues = computed(() => 
  props.jiraIssues.filter(issue => 
    issue.status?.toLowerCase().includes('blocked') ||
    issue.status?.toLowerCase().includes('阻塞')
  )
)

// 判断版本是否已完成（所有 issues 都关闭）
const isVersionCompleted = computed(() => {
  if (totalIssues.value === 0) return false
  return closedIssues.value.length === totalIssues.value
})

// 完成率
const completionRate = computed(() => {
  if (totalIssues.value === 0) return 0
  return Math.round((closedIssues.value.length / totalIssues.value) * 100)
})

// 状态分布
const statusDistribution = computed(() => {
  const distribution: Record<string, number> = {}
  props.jiraIssues.forEach(issue => {
    const status = issue.status || 'Unknown'
    distribution[status] = (distribution[status] || 0) + 1
  })
  // 按数量排序
  return Object.fromEntries(
    Object.entries(distribution).sort(([, a], [, b]) => b - a)
  )
})

// 获取状态条颜色
function getStatusBarColor(status: string): string {
  const statusLower = status.toLowerCase()
  if (statusLower.includes('done') || statusLower.includes('closed') || statusLower.includes('resolved')) {
    return 'bg-green-500'
  }
  if (statusLower.includes('progress') || statusLower.includes('review')) {
    return 'bg-blue-500'
  }
  if (statusLower.includes('blocked') || statusLower.includes('阻塞')) {
    return 'bg-red-500'
  }
  if (statusLower.includes('todo') || statusLower.includes('open')) {
    return 'bg-gray-500'
  }
  return 'bg-purple-500'
}

// 可能卡住的任务（超过7天未更新）
const stuckIssues = computed(() => {
  const now = new Date()
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  
  return props.jiraIssues
    .filter(issue => {
      // 排除已关闭的
      if (closedIssues.value.includes(issue)) return false
      
      // 检查最后更新时间
      if (!issue.updated) return false
      const updated = new Date(issue.updated)
      return updated < sevenDaysAgo
    })
    .sort((a, b) => {
      const aDate = new Date(a.updated || 0)
      const bDate = new Date(b.updated || 0)
      return aDate.getTime() - bDate.getTime()
    })
})

// 获取卡住天数
function getDaysStuck(issue: JiraIssue): number {
  if (!issue.updated) return 0
  const now = new Date()
  const updated = new Date(issue.updated)
  return Math.floor((now.getTime() - updated.getTime()) / (24 * 60 * 60 * 1000))
}

// 每日提交数据（基于实际commits的日期范围，最多显示30天）
const dailyCommitData = computed(() => {
  
  if (props.commits.length === 0) {
    // 没有 commits，显示最近14天
    const days = 14
    const result: Array<{ date: Date; count: number }> = []
    const end = new Date()
    
    for (let i = days - 1; i >= 0; i--) {
      const date = new Date(end)
      date.setDate(date.getDate() - i)
      date.setHours(0, 0, 0, 0)
      result.push({ date, count: 0 })
    }
    return result
  }
  
  
  // 找出所有 commits 的日期范围
  const commitDates = props.commits
    .filter(c => c.author?.date)
    .map(c => new Date(c.author.date))
  
  const minDate = new Date(Math.min(...commitDates.map(d => d.getTime())))
  const maxDate = new Date(Math.max(...commitDates.map(d => d.getTime())))
  
  // 设置开始和结束日期（包含边界）
  const start = new Date(minDate)
  start.setHours(0, 0, 0, 0)
  
  const end = new Date(maxDate)
  end.setHours(0, 0, 0, 0)
  
  // 计算天数差
  const daysDiff = Math.floor((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1
  
  // 如果范围太大（超过30天），只显示最后30天
  const days = Math.min(daysDiff, 30)
  const displayStart = new Date(end)
  displayStart.setDate(displayStart.getDate() - days + 1)
  
  
  const result: Array<{ date: Date; count: number }> = []
  
  for (let i = 0; i < days; i++) {
    const date = new Date(displayStart)
    date.setDate(date.getDate() + i)
    
    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + 1)
    
    const count = props.commits.filter(commit => {
      if (!commit.author?.date) return false
      const commitDate = new Date(commit.author.date)
      return commitDate >= date && commitDate < nextDate
    }).length
    
    result.push({ date, count })
  }
  
  return result
})

// 提交趋势健康度分析
const commitHealthAnalysis = computed(() => {
  const data = dailyCommitData.value
  const counts = data.map(d => d.count)
  const totalCommits = counts.reduce((sum, c) => sum + c, 0)
  const avgCommits = totalCommits / data.length
  const activeDays = counts.filter(c => c > 0).length
  
  // 检测长期无提交（连续3天以上）
  let maxGap = 0
  let currentGap = 0
  counts.forEach(count => {
    if (count === 0) {
      currentGap++
      maxGap = Math.max(maxGap, currentGap)
    } else {
      currentGap = 0
    }
  })
  
  // 检测末期爆发（最后3天提交量 > 前期平均的2倍）
  const lastThreeDays = counts.slice(-3)
  const firstPart = counts.slice(0, -3)
  const avgFirst = firstPart.reduce((sum, c) => sum + c, 0) / firstPart.length
  const avgLast = lastThreeDays.reduce((sum, c) => sum + c, 0) / 3
  const hasLateBurst = avgLast > avgFirst * 2 && avgFirst > 0
  
  // 节奏稳定性（标准差）
  const variance = counts.reduce((sum, c) => sum + Math.pow(c - avgCommits, 2), 0) / counts.length
  const stdDev = Math.sqrt(variance)
  const isStable = stdDev < avgCommits * 0.8 // 标准差小于平均值的80%认为稳定
  
  return {
    totalCommits,
    avgCommits: avgCommits.toFixed(1),
    activeDays,
    maxGap,
    hasLateBurst,
    isStable,
    hasLongGap: maxGap >= 3
  }
})

const totalCommitsInPeriod = computed(() => commitHealthAnalysis.value.totalCommits)
const avgCommitsPerDay = computed(() => commitHealthAnalysis.value.avgCommits)
const activeDays = computed(() => commitHealthAnalysis.value.activeDays)

// 提交健康度样式
const commitHealthClass = computed(() => {
  const analysis = commitHealthAnalysis.value
  if (analysis.hasLongGap || analysis.totalCommits < 5) {
    return 'bg-red-50 border border-red-200'
  }
  if (analysis.hasLateBurst || !analysis.isStable) {
    return 'bg-yellow-50 border border-yellow-200'
  }
  return 'bg-green-50 border border-green-200'
})

const commitHealthIconClass = computed(() => {
  const analysis = commitHealthAnalysis.value
  if (analysis.hasLongGap || analysis.totalCommits < 5) {
    return 'text-red-600'
  }
  if (analysis.hasLateBurst || !analysis.isStable) {
    return 'text-yellow-600'
  }
  return 'text-green-600'
})

const commitHealthIcon = computed(() => {
  const analysis = commitHealthAnalysis.value
  if (analysis.hasLongGap || analysis.totalCommits < 5) {
    return 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z'
  }
  if (analysis.hasLateBurst || !analysis.isStable) {
    return 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z'
  }
  return 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z'
})

const commitHealthTextClass = computed(() => {
  const analysis = commitHealthAnalysis.value
  if (analysis.hasLongGap || analysis.totalCommits < 5) {
    return 'text-red-700'
  }
  if (analysis.hasLateBurst || !analysis.isStable) {
    return 'text-yellow-700'
  }
  return 'text-green-700'
})

const commitHealthTitle = computed(() => {
  const analysis = commitHealthAnalysis.value
  if (analysis.hasLongGap) {
    return t('productTrend.health.longGap') || '⚠️ 存在长期停滞'
  }
  if (analysis.totalCommits < 5) {
    return t('productTrend.health.lowActivity') || '⚠️ 提交活跃度低'
  }
  if (analysis.hasLateBurst) {
    return t('productTrend.health.lateBurst') || '⚠️ 末期爆发式提交'
  }
  if (!analysis.isStable) {
    return t('productTrend.health.unstable') || '⚠️ 节奏不够稳定'
  }
  return t('productTrend.health.healthy') || '✅ 节奏健康'
})

const commitHealthMessage = computed(() => {
  const analysis = commitHealthAnalysis.value
  if (analysis.hasLongGap) {
    return t('productTrend.health.longGapMsg') || `连续 ${analysis.maxGap} 天无提交，可能开发停滞或等待需求`
  }
  if (analysis.totalCommits < 5) {
    return t('productTrend.health.lowActivityMsg') || '近期提交量较少，建议关注开发进度'
  }
  if (analysis.hasLateBurst) {
    return t('productTrend.health.lateBurstMsg') || '最后几天提交量激增，可能存在赶工情况'
  }
  if (!analysis.isStable) {
    return t('productTrend.health.unstableMsg') || '提交节奏波动较大，建议优化任务分配'
  }
  return t('productTrend.health.healthyMsg') || '提交节奏稳定，开发进度良好'
})

// 提交柱状图宽度
function getCommitBarWidth(count: number): number {
  const max = Math.max(...dailyCommitData.value.map(d => d.count), 1)
  return (count / max) * 100
}

// 提交柱状图颜色
function getCommitBarColor(count: number): string {
  if (count === 0) return 'bg-gray-300'
  if (count >= 10) return 'bg-green-500'
  if (count >= 5) return 'bg-blue-500'
  return 'bg-yellow-500'
}

// 折线图 X 坐标
function getPointX(index: number): number {
  const totalPoints = dailyCommitData.value.length
  if (totalPoints <= 1) return 400
  return (index / (totalPoints - 1)) * 800
}

// 折线图 Y 坐标（反转，因为 SVG Y 轴向下）
function getPointY(count: number): number {
  const maxCount = Math.max(...dailyCommitData.value.map(d => d.count), 1)
  return 120 - (count / maxCount) * 100 // 留20px边距
}

// 折线图路径点
const lineChartPoints = computed(() => {
  return dailyCommitData.value
    .map((point, index) => `${getPointX(index)},${getPointY(point.count)}`)
    .join(' ')
})

// 填充区域路径点（包含底部）
const areaChartPoints = computed(() => {
  const points = dailyCommitData.value
    .map((point, index) => `${getPointX(index)},${getPointY(point.count)}`)
    .join(' ')
  
  // 添加底部的点来闭合路径
  const lastIndex = dailyCommitData.value.length - 1
  const bottomRight = `${getPointX(lastIndex)},120`
  const bottomLeft = `${getPointX(0)},120`
  
  return `${points} ${bottomRight} ${bottomLeft}`
})

// 解析 Jira 日期字符串（处理 -0700 格式的时区）
function parseJiraDate(dateStr: string): Date {
  if (!dateStr) return new Date()
  
  // 替换 Z 为 +00:00
  let fixedStr = dateStr.replace('Z', '+00:00')
  
  // 修复时区格式：-0700 -> -07:00
  // 检查最后5个字符是否是时区格式（+/-HHMM）
  if (fixedStr.length >= 5) {
    const lastFive = fixedStr.slice(-5)
    const hasColon = lastFive.includes(':')
    const firstChar = lastFive[0]
    
    if (!hasColon && (firstChar === '+' || firstChar === '-')) {
      // 是 +/-HHMM 格式，需要转换为 +/-HH:MM
      fixedStr = fixedStr.slice(0, -2) + ':' + fixedStr.slice(-2)
    }
  }
  
  return new Date(fixedStr)
}

// Issue 完成周期分析
const cycleTimeAnalysis = computed(() => {
  const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created))
  
  const cycleTimes = closedWithDates.map(issue => {
    // 优先使用 inProgressDate（状态变为 "2.0" 的时间），如果没有则使用 created
    const startDate = issue.inProgressDate || issue.created!
    const start = parseJiraDate(startDate)
    const resolved = parseJiraDate(issue.resolutionDate!)
    const days = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
    
    // 过滤掉负数（可能是数据异常）
    return days >= 0 ? days : 0
  }).filter(days => days >= 0)
  
  if (cycleTimes.length === 0) {
    return {
      fastest: 0,
      average: 0,
      slowest: 0,
      byType: []
    }
  }
  
  const fastest = Math.min(...cycleTimes)
  const slowest = Math.max(...cycleTimes)
  const average = Math.round(cycleTimes.reduce((sum, time) => sum + time, 0) / cycleTimes.length)
  
  // 按类型统计
  const byType: Record<string, { total: number; count: number }> = {}
  closedWithDates.forEach((issue, index) => {
    const type = issue.issueType || issue.type || 'Unknown'
    if (!byType[type]) {
      byType[type] = { total: 0, count: 0 }
    }
    byType[type].total += cycleTimes[index]
    byType[type].count++
  })
  
  const byTypeArray = Object.entries(byType).map(([type, data]) => ({
    type,
    avgDays: Math.round(data.total / data.count),
    count: data.count
  })).sort((a, b) => b.avgDays - a.avgDays)
  
  return {
    fastest,
    average,
    slowest,
    byType: byTypeArray
  }
})

const fastestCycleTime = computed(() => 
  cycleTimeAnalysis.value.fastest !== undefined && cycleTimeAnalysis.value.fastest >= 0 
    ? `${cycleTimeAnalysis.value.fastest}${t('productTrend.days') || '天'}` 
    : '-'
)
const avgCycleTime = computed(() => 
  cycleTimeAnalysis.value.average !== undefined && cycleTimeAnalysis.value.average >= 0 
    ? `${cycleTimeAnalysis.value.average}${t('productTrend.days') || '天'}` 
    : '-'
)
const slowestCycleTime = computed(() => 
  cycleTimeAnalysis.value.slowest !== undefined && cycleTimeAnalysis.value.slowest >= 0 
    ? `${cycleTimeAnalysis.value.slowest}${t('productTrend.days') || '天'}` 
    : '-'
)
const cycleTimeByType = computed(() => cycleTimeAnalysis.value.byType)

// 计算各个周期时间范围的 issue 数量
const fastestIssueCount = computed(() => {
  const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created))
  if (closedWithDates.length === 0) return 0
  
  const fastest = cycleTimeAnalysis.value.fastest
  return closedWithDates.filter(issue => {
    const startDate = issue.inProgressDate || issue.created!
    const start = parseJiraDate(startDate)
    const resolved = parseJiraDate(issue.resolutionDate!)
    const days = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
    return days === fastest
  }).length
})

const averageIssueCount = computed(() => {
  const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created))
  return closedWithDates.length
})

const slowestIssueCount = computed(() => {
  const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created))
  if (closedWithDates.length === 0) return 0
  
  const slowest = cycleTimeAnalysis.value.slowest
  return closedWithDates.filter(issue => {
    const startDate = issue.inProgressDate || issue.created!
    const start = parseJiraDate(startDate)
    const resolved = parseJiraDate(issue.resolutionDate!)
    const days = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
    return days === slowest
  }).length
})

// 格式化短日期
function formatShortDate(date: Date): string {
  return `${date.getMonth() + 1}/${date.getDate()}`
}

// 获取 Jira Issue URL
function getJiraIssueUrl(issueKey: string): string {
  return `https://${jiraConfig.value.domain}/browse/${issueKey}`
}

// 显示周期时间详情
function showCycleTimeDetails(type: 'fastest' | 'average' | 'slowest') {
  const closedWithDates = closedIssues.value.filter(issue => issue.resolutionDate && (issue.inProgressDate || issue.created))
  
  // 计算每个 issue 的周期时间（与 cycleTimeAnalysis 保持一致）
  const issuesWithCycleTime = closedWithDates.map(issue => {
    // 优先使用 inProgressDate（状态变为 "2.0" 的时间），如果没有则使用 created
    const startDate = issue.inProgressDate || issue.created!
    const start = parseJiraDate(startDate)
    const resolved = parseJiraDate(issue.resolutionDate!)
    const cycleTime = Math.floor((resolved.getTime() - start.getTime()) / (24 * 60 * 60 * 1000))
    return {
      ...issue,
      cycleTime
    }
  }).filter(issue => issue.cycleTime >= 0) // 过滤掉无效的周期时间
  
  if (issuesWithCycleTime.length === 0) {
    return
  }
  
  // 根据类型过滤和排序
  if (type === 'fastest') {
    dialogTitle.value = t('productTrend.fastestIssues') || '最快完成的 Issues'
    const fastest = Math.min(...issuesWithCycleTime.map(issue => issue.cycleTime))
    dialogIssues.value = issuesWithCycleTime.filter(issue => issue.cycleTime === fastest)
  } else if (type === 'slowest') {
    dialogTitle.value = t('productTrend.slowestIssues') || '最慢完成的 Issues'
    const slowest = Math.max(...issuesWithCycleTime.map(issue => issue.cycleTime))
    dialogIssues.value = issuesWithCycleTime.filter(issue => issue.cycleTime === slowest)
  } else {
    dialogTitle.value = t('productTrend.allIssues') || '所有已完成的 Issues'
    dialogIssues.value = issuesWithCycleTime.sort((a, b) => a.cycleTime - b.cycleTime)
  }
  
  showDialog.value = true
}
</script>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
