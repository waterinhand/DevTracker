<template>
  <div class="bg-white rounded-lg shadow-sm">
  <!-- 匹配统计概览 -->
    <div class="p-6 border-b border-gray-200">
      <div class="flex items-center justify-between mb-4">
  <h3 class="text-lg font-semibold text-gray-900">{{ t('matchResult') }}</h3>
        <div class="flex items-center gap-2 text-sm text-gray-600">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          {{ t('smartMatchDone') }}
        </div>
      </div>
      
      <div class="grid grid-cols-3 gap-4">
        <StatCard
          :label="'GitHub Commits'"
          :number="commits.length"
          :clickable="true"
          @click="$emit('show-commits')"
          class="bg-gradient-to-r from-green-50 to-emerald-50 border-green-200"
        >
          <template #icon>
            <svg class="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
            </svg>
          </template>
        </StatCard>

        <StatCard
          :label="'Jira Issues'"
          :number="jiraIssues.length"
          :clickable="true"
          @click="$emit('show-jira-issues')"
          class="bg-gradient-to-r from-blue-50 to-cyan-50 border-blue-200"
        >
          <template #icon>
            <svg class="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
              <path d="M11.53 2c0 2.4 1.97 4.37 4.37 4.37h.53v5.27c0 2.4-1.97 4.37-4.37 4.37s-4.37-1.97-4.37-4.37V2h3.84zm5.27 10.64c2.4 0 4.37 1.97 4.37 4.37s-1.97 4.37-4.37 4.37h-5.27V16.8c2.4 0 4.37-1.97 4.37-4.37v-4.37h.9v4.58z"/>
            </svg>
          </template>
        </StatCard>

        <StatCard
          :label="t('matchResultRate')"
          :value="`${matchedPercentage}%`"
          class="bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200"
        >
          <template #icon>
            <svg class="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
          </template>
        </StatCard>
      </div>
    </div>

    <!-- 匹配详情 -->
    <div class="p-6">
      <div class="space-y-4">
  <!-- 匹配规则说明 -->
        <div class="bg-gradient-to-r from-indigo-50 to-blue-50 rounded-lg p-4 border-l-4 border-indigo-400">
          <div class="flex items-start gap-3">
            <svg class="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <div>
              <h4 class="text-sm font-medium text-indigo-900 mb-1">{{ t('smartMatchRule') }}</h4>
              <p class="text-sm text-indigo-700">
                {{ t('smartMatchRuleDesc') }}
              </p>
            </div>
          </div>
        </div>

        <!-- 匹配数量分布 -->
        <div class="grid grid-cols-2 gap-4">
          <div class="bg-gray-50 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-sm font-medium text-gray-700">{{ t('exactMatch') }}</span>
              <span class="text-lg font-bold text-green-600">{{ exactMatches }}</span>
            </div>
            <div class="w-full bg-gray-200 rounded-full h-2">
              <div 
                class="bg-green-500 h-2 rounded-full transition-all duration-500" 
                :style="{ width: `${exactMatchPercentage}%` }"
              ></div>
            </div>
          </div>

          <div class="bg-gray-50 rounded-lg p-4">
            <div class="flex items-center justify-between mb-2">
              <span class="text-sm font-medium text-gray-700">{{ t('fuzzyMatch') }}</span>
              <span class="text-lg font-bold text-blue-600">{{ fuzzyMatches }}</span>
            </div>
            <div class="w-full bg-gray-200 rounded-full h-2">
              <div 
                class="bg-blue-500 h-2 rounded-full transition-all duration-500" 
                :style="{ width: `${fuzzyMatchPercentage}%` }"
              ></div>
            </div>
          </div>
        </div>

        <!-- 性能优化提示 -->
        <div v-if="performanceStats" class="bg-green-50 rounded-lg p-4 border border-green-200">
          <div class="flex items-start gap-3">
            <svg class="w-5 h-5 text-green-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
            </svg>
            <div>
              <h4 class="text-sm font-medium text-green-900 mb-1">{{ t('performanceOptimized') }}</h4>
              <p class="text-sm text-green-700">
                {{ t('performanceOptimizedDesc') + performanceStats.duplicateIssues + t('performanceOptimizedDescMiddle1') + performanceStats.savedRequests + t('performanceOptimizedDescMiddle2') + performanceStats.improvementPercentage + t('performanceOptimizedDescEnd') }}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import { computed } from 'vue'
import StatCard from '../ui/StatCard.vue'
import type { GitHubCommit, JiraIssue, PerformanceStats } from '../../types/report'

interface Props {
  commits: GitHubCommit[]
  jiraIssues: JiraIssue[]
  performanceStats?: PerformanceStats
}

const props = defineProps<Props>()

defineEmits<{
  'show-commits': []
  'show-jira-issues': []
}>()

// 计算匹配统计
const exactMatches = computed(() => {
  return props.commits.filter(commit => 
    commit.relatedIssues && commit.relatedIssues.some(issue => 
      issue.matchType === 'exact'
    )
  ).length
})

const fuzzyMatches = computed(() => {
  return props.commits.filter(commit => 
    commit.relatedIssues && commit.relatedIssues.some(issue => 
      issue.matchType === 'fuzzy'
    )
  ).length
})

const matchedPercentage = computed(() => {
  if (props.commits.length === 0) return 0
  const matchedCommits = props.commits.filter(commit => 
    commit.relatedIssues && commit.relatedIssues.length > 0
  ).length
  return Math.round((matchedCommits / props.commits.length) * 100)
})

const exactMatchPercentage = computed(() => {
  if (props.commits.length === 0) return 0
  return Math.round((exactMatches.value / props.commits.length) * 100)
})

const fuzzyMatchPercentage = computed(() => {
  if (props.commits.length === 0) return 0
  return Math.round((fuzzyMatches.value / props.commits.length) * 100)
})
</script>
