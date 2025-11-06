<template>
  <div class="font-sans text-gray-900 bg-white rounded-xl border border-blue-100">
    <!-- header -->
    <div class="px-8 py-5 border-b border-blue-100 flex items-center justify-between">
      <div class="flex items-center">
        <h3 class="text-xl font-bold text-gray-900 flex items-center gap-1 tracking-tight">
          📊 {{ t('trendAnalysis') }}
        </h3>
        <div class="text-gray-500 ml-4" v-if="date">{{ date }}</div>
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

    <div class="px-8 py-6 space-y-8">
      <!-- 概览统计卡片 -->
      <div class="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div class="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-5 border border-blue-200">
          <div class="text-sm text-blue-700 font-medium mb-1">{{ t('totalCommits') }}</div>
          <div class="text-3xl font-bold text-blue-900">{{ totalCommits }}</div>
        </div>
        <div class="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-5 border border-green-200">
          <div class="text-sm text-green-700 font-medium mb-1">{{ t('totalIssues') }}</div>
          <div class="text-3xl font-bold text-green-900">{{ totalIssues }}</div>
        </div>
        <div class="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-5 border border-purple-200">
          <div class="text-sm text-purple-700 font-medium mb-1">{{ t('activeMembers') }}</div>
          <div class="text-3xl font-bold text-purple-900">{{ activeMembers }}</div>
        </div>
        <div class="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-5 border border-orange-200">
          <div class="text-sm text-orange-700 font-medium mb-1">{{ t('avgCommitsPerDay') }}</div>
          <div class="text-3xl font-bold text-orange-900">{{ avgCommitsPerDay }}</div>
        </div>
      </div>

      <!-- 每日提交趋势 -->
      <div class="bg-white rounded-lg border border-gray-200 p-6">
        <h4 class="text-lg font-semibold text-gray-900 mb-4">{{ t('dailyCommitTrend') }}</h4>
        <div class="relative h-64 px-4">
          <!-- Y轴网格线 -->
          <div class="absolute inset-0 flex flex-col justify-between border-l border-b border-gray-200">
            <div v-for="i in 5" :key="i" class="border-t border-gray-100 relative">
              <span class="absolute -left-12 -top-2 text-xs text-gray-500">{{ Math.round(maxDailyCommits * (5-i) / 4) }}</span>
            </div>
          </div>
          
          <!-- 折线图 - 线条和填充 -->
          <svg class="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <!-- 填充区域 -->
            <defs>
              <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" style="stop-color:#3B82F6;stop-opacity:0.2" />
                <stop offset="100%" style="stop-color:#3B82F6;stop-opacity:0" />
              </linearGradient>
            </defs>
            <path v-if="dailyCommits.length > 0" 
                  :d="lineChartAreaPath" 
                  fill="url(#areaGradient)" />
            
            <!-- 折线 -->
            <path v-if="dailyCommits.length > 0" 
                  :d="lineChartPath" 
                  fill="none" 
                  stroke="#3B82F6" 
                  stroke-width="0.5" 
                  stroke-linecap="round" 
                  stroke-linejoin="round" 
                  vector-effect="non-scaling-stroke" />
          </svg>
          
          <!-- 数据点 - 使用 HTML div 保持圆形 -->
          <div v-for="(day, index) in dailyCommits" :key="index" 
               class="absolute w-3 h-3 -ml-1.5 -mt-1.5 rounded-full bg-blue-500 border-2 border-white cursor-pointer hover:w-4 hover:h-4 hover:-ml-2 hover:-mt-2 hover:scale-125 transition-all shadow-md group z-10"
               :style="{
                 left: `${(index / (dailyCommits.length - 1)) * 100}%`,
                 top: `${100 - (day.count / maxDailyCommits) * 100}%`
               }">
            <!-- 自定义 tooltip -->
            <div class="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-gray-900 text-white text-xs rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-20 shadow-lg">
              {{ day.label }}: {{ day.count }} {{ t('commits') }}
              <div class="absolute top-full left-1/2 -translate-x-1/2 -mt-px border-4 border-transparent border-t-gray-900"></div>
            </div>
          </div>
          
          <!-- X轴标签 -->
          <div class="absolute -bottom-6 left-0 right-0 flex justify-between text-xs text-gray-600">
            <span>{{ dailyCommits[0]?.label }}</span>
            <span v-if="dailyCommits.length > 2">{{ dailyCommits[Math.floor(dailyCommits.length / 2)]?.label }}</span>
            <span>{{ dailyCommits[dailyCommits.length - 1]?.label }}</span>
          </div>
        </div>
      </div>

      <!-- 成员贡献度 -->
      <div class="bg-white rounded-lg border border-gray-200 p-6">
        <h4 class="text-lg font-semibold text-gray-900 mb-4">{{ t('memberContribution') }}</h4>
        <div class="space-y-3">
          <div v-for="member in memberStats" :key="member.name" class="space-y-1">
            <div class="flex items-center justify-between text-sm">
              <span class="font-medium text-gray-900">{{ member.name }}</span>
              <span class="text-gray-600">{{ member.commits }} {{ t('commits') }} ({{ member.percentage }}%)</span>
            </div>
            <div class="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
              <div class="h-full rounded-full transition-all" 
                   :style="{ width: `${member.percentage}%`, backgroundColor: member.color }">
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Issue 状态分布 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Issue 状态饼图 -->
        <div class="bg-white rounded-lg border border-gray-200 p-6">
          <h4 class="text-lg font-semibold text-gray-900 mb-4">{{ t('issueStatusDistribution') }}</h4>
          <div class="flex items-center justify-center h-64">
            <div class="relative w-48 h-48">
              <svg viewBox="0 0 100 100" class="transform -rotate-90">
                <circle v-for="(segment, index) in pieSegments" :key="index"
                  :cx="50" :cy="50" :r="40"
                  fill="transparent"
                  :stroke="segment.color"
                  :stroke-width="20"
                  :stroke-dasharray="`${segment.percentage * 2.51327} 251.327`"
                  :stroke-dashoffset="`${-segment.offset * 2.51327}`"
                  class="transition-all"
                />
              </svg>
              <div class="absolute inset-0 flex items-center justify-center">
                <div class="text-center">
                  <div class="text-2xl font-bold text-gray-900">{{ totalIssues }}</div>
                  <div class="text-xs text-gray-600">{{ t('issues') }}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="mt-4 space-y-2">
            <div v-for="status in issueStatusStats" :key="status.label" class="flex items-center justify-between text-sm">
              <div class="flex items-center gap-2">
                <div class="w-3 h-3 rounded-full" :style="{ backgroundColor: status.color }"></div>
                <span class="text-gray-700">{{ status.label }}</span>
              </div>
              <span class="font-medium text-gray-900">{{ status.count }} ({{ status.percentage }}%)</span>
            </div>
          </div>
        </div>

        <!-- 仓库贡献分布 -->
        <div class="bg-white rounded-lg border border-gray-200 p-6">
          <h4 class="text-lg font-semibold text-gray-900 mb-4">{{ t('repositoryContribution') }}</h4>
          <div class="space-y-3">
            <div v-for="repo in repositoryStats" :key="repo.name" class="space-y-1">
              <div class="flex items-center justify-between text-sm">
                <span class="font-medium text-gray-900 truncate" :title="repo.name">{{ repo.shortName }}</span>
                <span class="text-gray-600">{{ repo.commits }} {{ t('commits') }}</span>
              </div>
              <div class="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                <div class="h-full bg-indigo-500 rounded-full transition-all" 
                     :style="{ width: `${repo.percentage}%` }">
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 提交时间分布（热力图） -->
      <div class="bg-white rounded-lg border border-gray-200 p-6">
        <h4 class="text-lg font-semibold text-gray-900 mb-4">{{ t('commitTimeHeatmap') }}</h4>
        <div class="overflow-x-auto">
          <div class="inline-flex flex-col gap-1 min-w-full">
            <div class="flex gap-1 items-center">
              <div class="w-16 text-xs text-gray-600"></div>
              <div v-for="hour in 24" :key="hour" class="w-8 text-xs text-center text-gray-600">
                {{ hour - 1 }}
              </div>
            </div>
            <div v-for="(day, dayIndex) in timeHeatmap" :key="dayIndex" class="flex gap-1 items-center">
              <div class="w-16 text-xs text-gray-600">{{ day.label }}</div>
              <div v-for="(count, hourIndex) in day.hours" :key="hourIndex" 
                   class="w-8 h-8 rounded transition-all hover:scale-110 cursor-pointer relative group"
                   :style="{ backgroundColor: getHeatmapColor(count) }">
                <div v-if="count > 0" class="absolute -top-8 left-1/2 transform -translate-x-1/2 bg-gray-900 text-white px-2 py-1 rounded text-xs opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-10">
                  {{ count }} {{ t('commits') }}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="flex items-center justify-end gap-2 mt-4 text-xs text-gray-600">
          <span>{{ t('less') }}</span>
          <div class="flex gap-1">
            <div class="w-4 h-4 rounded" style="background-color: #ebedf0"></div>
            <div class="w-4 h-4 rounded" style="background-color: #c6e48b"></div>
            <div class="w-4 h-4 rounded" style="background-color: #7bc96f"></div>
            <div class="w-4 h-4 rounded" style="background-color: #239a3b"></div>
            <div class="w-4 h-4 rounded" style="background-color: #196127"></div>
          </div>
          <span>{{ t('more') }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  jiraIssues: any[]
  commits: any[]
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

/* refresh handler */
function handleRefresh() {
  console.log('[TrendPreview] 刷新按钮被点击')
  // 触发 emit 事件让父组件处理刷新
  emit('refresh')
  // 如果有 onRefresh prop，也调用它（向后兼容）
  if (props.onRefresh) {
    props.onRefresh()
  }
}

const date = computed(() => {
  if (!props.timeRange) return ''
  const d = props.timeRange.endDate || new Date()
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
})

// 总提交数
const totalCommits = computed(() => props.commits?.length || 0)

// 总 Issue 数
const totalIssues = computed(() => props.jiraIssues?.length || 0)

// 活跃成员数（使用邮箱去重，优先显示完整名字）
const activeMembers = computed(() => {
  if (!props.commits) return 0
  
  const merged = new Map<string, { name: string, email: string }>()
  
  props.commits.forEach(commit => {
    const authorEmail = commit.author.email.trim()
    const authorName = (commit.author.name || authorEmail).trim()
    const normEmail = normalizeEmail(authorEmail)
    
    if (!merged.has(normEmail)) {
      merged.set(normEmail, { name: authorName, email: authorEmail })
    } else {
      const existing = merged.get(normEmail)!
      // 优先选择更长、更完整的名字
      if (authorName.length > existing.name.length || 
          (authorName.includes(' ') && !existing.name.includes(' ')) ||
          (authorName !== authorName.toLowerCase() && existing.name === existing.name.toLowerCase())) {
        existing.name = authorName
      }
    }
  })
  
  return merged.size
})

// 平均每天提交数
const avgCommitsPerDay = computed(() => {
  if (!props.timeRange || totalCommits.value === 0) return 0
  const days = Math.ceil((props.timeRange.endDate.getTime() - props.timeRange.startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1
  return Math.round(totalCommits.value / days * 10) / 10
})

// 每日提交统计
const dailyCommits = computed(() => {
  if (!props.timeRange || !props.commits) return []
  
  const startDate = new Date(props.timeRange.startDate)
  const endDate = new Date(props.timeRange.endDate)
  const dayMap = new Map<string, number>()
  
  // 初始化所有日期
  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    const key = d.toISOString().split('T')[0]
    dayMap.set(key, 0)
  }
  
  // 统计每天的提交数
  props.commits.forEach(commit => {
    const date = new Date(commit.author.date)
    const key = date.toISOString().split('T')[0]
    dayMap.set(key, (dayMap.get(key) || 0) + 1)
  })
  
  return Array.from(dayMap.entries()).map(([date, count]) => ({
    date,
    count,
    label: new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  }))
})

const maxDailyCommits = computed(() => {
  return Math.max(...dailyCommits.value.map(d => d.count), 1)
})

// 折线图路径
const lineChartPath = computed(() => {
  if (dailyCommits.value.length === 0) return ''
  
  const points = dailyCommits.value.map((day, index) => {
    const x = (index / (dailyCommits.value.length - 1)) * 100
    const y = 100 - (day.count / maxDailyCommits.value) * 100
    return `${x},${y}`
  })
  
  return `M ${points.join(' L ')}`
})

// 折线图填充区域路径
const lineChartAreaPath = computed(() => {
  if (dailyCommits.value.length === 0) return ''
  
  const points = dailyCommits.value.map((day, index) => {
    const x = (index / (dailyCommits.value.length - 1)) * 100
    const y = 100 - (day.count / maxDailyCommits.value) * 100
    return `${x},${y}`
  })
  
  return `M 0,100 L ${points.join(' L ')} L 100,100 Z`
})

// 归一化 email（忽略大小写和 + 后缀）
function normalizeEmail(email?: string) {
  return email ? email.trim().toLowerCase().replace(/\+[^@]*/, '') : ''
}

// 成员统计
const memberStats = computed(() => {
  if (!props.commits) return []
  
  // 先构建用户映射（与 TechnicalReportPreview 相同的逻辑）
  const userMap = new Map<string, { email: string; name: string }>()
  props.commits.forEach(c => {
    if (c.author?.email) {
      const raw = c.author.email.trim()
      const norm = normalizeEmail(raw)
      const name = (c.author.name || raw).trim()
      
      if (!userMap.has(norm)) {
        userMap.set(norm, { email: raw, name })
      } else {
        // 如果新名字更长、更完整（包含空格或混合大小写），则更新
        const existing = userMap.get(norm)!
        if (name.length > existing.name.length || 
            (name.includes(' ') && !existing.name.includes(' ')) ||
            (name !== name.toLowerCase() && existing.name === existing.name.toLowerCase())) {
          existing.name = name
        }
      }
    }
  })
  
  // 统计每个用户的提交数
  const commitCountMap = new Map<string, number>()
  props.commits.forEach(commit => {
    const email = normalizeEmail(commit.author?.email)
    if (email) {
      commitCountMap.set(email, (commitCountMap.get(email) || 0) + 1)
    }
  })
  
  const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6']
  
  return Array.from(userMap.entries())
    .map(([email, user], index) => ({
      name: user.name,
      commits: commitCountMap.get(email) || 0,
      percentage: Math.round(((commitCountMap.get(email) || 0) / totalCommits.value) * 100),
      color: colors[index % colors.length]
    }))
    .filter(member => member.commits > 0)
    .sort((a, b) => b.commits - a.commits)
})

// Issue 状态统计
const issueStatusStats = computed(() => {
  if (!props.jiraIssues) return []
  
  const statusMap = new Map<string, number>()
  props.jiraIssues.forEach(issue => {
    const status = issue.status || 'Unknown'
    statusMap.set(status, (statusMap.get(status) || 0) + 1)
  })
  
  const statusColors: Record<string, string> = {
    'Done': '#10b981',
    'Closed': '#10b981',
    'In Progress': '#3b82f6',
    'Ongoing': '#3b82f6',
    'To Do': '#6b7280',
    'Pending': '#f59e0b',
  }
  
  return Array.from(statusMap.entries())
    .map(([label, count]) => ({
      label,
      count,
      percentage: Math.round((count / totalIssues.value) * 100),
      color: statusColors[label] || '#6b7280'
    }))
    .sort((a, b) => b.count - a.count)
})

// 饼图分段
const pieSegments = computed(() => {
  let offset = 0
  return issueStatusStats.value.map(stat => {
    const segment = {
      label: stat.label,
      percentage: stat.percentage,
      color: stat.color,
      offset
    }
    offset += stat.percentage
    return segment
  })
})

// 仓库统计
const repositoryStats = computed(() => {
  if (!props.commits) return []
  
  const repoMap = new Map<string, number>()
  props.commits.forEach(commit => {
    const repo = commit.repository || 'Unknown'
    repoMap.set(repo, (repoMap.get(repo) || 0) + 1)
  })
  
  return Array.from(repoMap.entries())
    .map(([name, commits]) => ({
      name,
      shortName: name.split('/').pop() || name,
      commits,
      percentage: Math.round((commits / totalCommits.value) * 100)
    }))
    .sort((a, b) => b.commits - a.commits)
})

// 提交时间热力图
const timeHeatmap = computed(() => {
  if (!props.commits) return []
  
  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  const heatmap = dayLabels.map(label => ({
    label,
    hours: new Array(24).fill(0)
  }))
  
  props.commits.forEach(commit => {
    const date = new Date(commit.author.date)
    const day = date.getDay()
    const hour = date.getHours()
    heatmap[day].hours[hour]++
  })
  
  return heatmap
})

const getHeatmapColor = (count: number) => {
  if (count === 0) return '#ebedf0'
  if (count <= 2) return '#c6e48b'
  if (count <= 4) return '#7bc96f'
  if (count <= 6) return '#239a3b'
  return '#196127'
}
</script>

<style scoped>
/* 添加平滑过渡效果 */
.transition-all {
  transition: all 0.3s ease;
}
</style>
