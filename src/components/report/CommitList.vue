<template>
  <div class="bg-white rounded-lg shadow-sm">
    <div class="p-6 border-b border-gray-200">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold text-gray-900">GitHub Commits</h3>
        <div class="flex items-center gap-2">
          <span class="bg-blue-100 text-blue-800 px-2 py-1 rounded-full text-sm font-medium">
            {{ commits.length }} commits
          </span>
          <button
            @click="isExpanded = !isExpanded"
            class="p-1 hover:bg-gray-100 rounded"
          >
            <svg 
              :class="['w-5 h-5 text-gray-400 transition-transform duration-200', isExpanded && 'rotate-180']"
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
            </svg>
          </button>
        </div>
      </div>
    </div>

    <div v-show="isExpanded" class="divide-y divide-gray-100">
      <div 
        v-for="commit in commits" 
        :key="commit.sha"
        class="p-4 hover:bg-gray-50 transition-colors duration-150"
      >
        <div class="flex items-start gap-3">
          <!-- Commit Icon -->
          <div class="flex-shrink-0 mt-1">
            <div class="w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
              <svg class="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"></path>
              </svg>
            </div>
          </div>

          <div class="flex-1 min-w-0">
            <!-- Commit Message -->
            <div class="flex items-start justify-between">
              <h4 class="text-sm font-medium text-gray-900 mb-1 leading-tight">
                {{ commit.message }}
              </h4>
              <a 
                :href="commit.url" 
                target="_blank"
                class="flex-shrink-0 ml-2 text-gray-400 hover:text-blue-600 transition-colors"
                :title="t('viewOnGitHub')"
              >
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z"></path>
                  <path d="M5 5a2 2 0 00-2 2v6a2 2 0 002 2h6a2 2 0 002-2v-1a1 1 0 10-2 0v1H5V7h1a1 1 0 000-2H5z"></path>
                </svg>
              </a>
            </div>

            <!-- Commit Meta -->
            <div class="flex items-center gap-4 text-xs text-gray-500 mb-2">
              <span class="flex items-center gap-1">
                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clip-rule="evenodd"></path>
                </svg>
                {{ commit.author.name }}
              </span>
              <span class="flex items-center gap-1">
                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clip-rule="evenodd"></path>
                </svg>
                {{ formatDate(commit.author.date) }}
              </span>
              <span class="font-mono bg-gray-100 px-1 rounded">
                {{ commit.sha.substring(0, 7) }}
              </span>
            </div>

            <!-- Related Issues -->
            <div v-if="commit.relatedIssues && commit.relatedIssues.length > 0" class="space-y-2">
              <div 
                v-for="issue in commit.relatedIssues" 
                :key="issue.key"
                class="flex items-center gap-2 p-2 bg-blue-50 rounded-lg border border-blue-200 cursor-pointer hover:bg-blue-100 transition-colors"
                @click="$emit('open-jira-issue', issue.key)"
              >
                <div class="flex-shrink-0">
                  <svg class="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M11.53 2c0 2.4 1.97 4.37 4.37 4.37h.53v5.27c0 2.4-1.97 4.37-4.37 4.37s-4.37-1.97-4.37-4.37V2h3.84zm5.27 10.64c2.4 0 4.37 1.97 4.37 4.37s-1.97 4.37-4.37 4.37h-5.27V16.8c2.4 0 4.37-1.97 4.37-4.37v-4.37h.9v4.58z"/>
                  </svg>
                </div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="font-medium text-blue-900 text-sm">{{ issue.key }}</span>
                    <span 
                      :class="['px-2 py-0.5 rounded-full text-xs font-medium', getStatusClass(issue.status)]"
                    >
                      {{ issue.status }}
                    </span>
                    <span 
                      :class="['px-2 py-0.5 rounded-full text-xs font-medium', getMatchTypeClass(issue.matchType)]"
                    >
                      {{ issue.matchType === 'exact' ? t('matchTypeExact') : t('matchTypeFuzzy') }}
                    </span>
                  </div>
                  <p class="text-sm text-blue-700 truncate mt-1">{{ issue.summary }}</p>
                </div>
                <div class="flex-shrink-0">
                  <svg class="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                  </svg>
                </div>
              </div>
            </div>

            <!-- No Issues Found -->
            <div v-else class="text-sm text-gray-500 italic">
              {{ t('noRelatedJira') }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-if="commits.length === 0" class="p-8 text-center">
      <svg class="w-12 h-12 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"></path>
      </svg>
      <p class="text-gray-500">{{ t('noCommits') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import type { GitHubCommit } from '../../types/report'

interface Props {
  commits: GitHubCommit[]
  defaultExpanded?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  defaultExpanded: true
})

const isExpanded = ref(props.defaultExpanded)

defineEmits<{
  'open-jira-issue': [key: string]
}>()

const formatDate = (dateString: string) => {
  const date = new Date(dateString)
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const getStatusClass = (status: string) => {
  const statusClasses: Record<string, string> = {
    'Done': 'bg-green-100 text-green-800',
    'In Progress': 'bg-blue-100 text-blue-800',
    'To Do': 'bg-gray-100 text-gray-800',
    'Ready for Testing': 'bg-yellow-100 text-yellow-800',
    'Testing': 'bg-orange-100 text-orange-800',
    'Closed': 'bg-purple-100 text-purple-800'
  }
  return statusClasses[status] || 'bg-gray-100 text-gray-800'
}

const getMatchTypeClass = (matchType: 'exact' | 'fuzzy') => {
  return matchType === 'exact' 
    ? 'bg-green-100 text-green-800' 
    : 'bg-yellow-100 text-yellow-800'
}
</script>
