<template>
  <div class="bg-white rounded-lg shadow-sm">
    <div class="p-6 border-b border-gray-200">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold text-gray-900">Jira Issues</h3>
        <div class="flex items-center gap-2">
          <span class="bg-purple-100 text-purple-800 px-2 py-1 rounded-full text-sm font-medium">
            {{ jiraIssues.length }} issues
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
        v-for="issue in jiraIssues" 
        :key="issue.key"
        class="p-4 hover:bg-gray-50 transition-colors duration-150 cursor-pointer"
        @click="$emit('open-jira-issue', issue.key)"
      >
        <div class="flex items-start gap-3">
          <!-- Issue Type Icon -->
          <div class="flex-shrink-0 mt-1">
            <div class="w-6 h-6 bg-blue-100 rounded flex items-center justify-center">
              <svg class="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.53 2c0 2.4 1.97 4.37 4.37 4.37h.53v5.27c0 2.4-1.97 4.37-4.37 4.37s-4.37-1.97-4.37-4.37V2h3.84zm5.27 10.64c2.4 0 4.37 1.97 4.37 4.37s-1.97 4.37-4.37 4.37h-5.27V16.8c2.4 0 4.37-1.97 4.37-4.37v-4.37h.9v4.58z"/>
              </svg>
            </div>
          </div>

          <div class="flex-1 min-w-0">
            <!-- Issue Header -->
            <div class="flex items-start justify-between mb-2">
              <div class="flex items-center gap-2">
                <h4 class="text-sm font-medium text-blue-900">{{ issue.key }}</h4>
                <span 
                  :class="['px-2 py-0.5 rounded-full text-xs font-medium', getStatusClass(issue.status)]"
                >
                  {{ issue.status }}
                </span>
                <span v-if="issue.priority" class="text-xs text-gray-500">
                  {{ issue.priority }}
                </span>
              </div>
              <div class="flex-shrink-0 ml-2">
                <svg class="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                </svg>
              </div>
            </div>

            <!-- Issue Summary -->
            <p class="text-sm text-gray-900 mb-3 leading-relaxed">{{ issue.summary }}</p>

            <!-- Issue Details -->
            <div class="flex items-center gap-4 text-xs text-gray-500 mb-3">
              <span v-if="issue.assignee" class="flex items-center gap-1">
                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clip-rule="evenodd"></path>
                </svg>
                {{ issue.assignee }}
              </span>
              <span v-if="issue.reporter" class="flex items-center gap-1">
                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-6-3a2 2 0 11-4 0 2 2 0 014 0zm-2 4a5 5 0 00-4.546 2.916A5.986 5.986 0 0010 16a5.986 5.986 0 004.546-2.084A5 5 0 0010 11z" clip-rule="evenodd"></path>
                </svg>
                {{ issue.reporter }}
              </span>
              <span v-if="issue.created" class="flex items-center gap-1">
                <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clip-rule="evenodd"></path>
                </svg>
                {{ formatDate(issue.created) }}
              </span>
            </div>

            <!-- Related Commits -->
            <div v-if="getRelatedCommits(issue.key).length > 0" class="space-y-1">
              <h5 class="text-xs font-medium text-gray-700 mb-1">{{ t('relatedCommits') }} ({{ getRelatedCommits(issue.key).length }})</h5>
              <div class="space-y-1">
                <div 
                  v-for="commit in getRelatedCommits(issue.key).slice(0, 3)" 
                  :key="commit.sha"
                  class="flex items-center gap-2 p-2 bg-green-50 rounded border border-green-200 text-xs"
                >
                  <div class="w-2 h-2 bg-green-500 rounded-full flex-shrink-0"></div>
                  <span class="font-mono text-green-700 flex-shrink-0">{{ commit.sha.substring(0, 7) }}</span>
                  <span class="text-green-800 truncate flex-1">{{ commit.message }}</span>
                  <a 
                    :href="commit.url" 
                    target="_blank"
                    class="text-green-600 hover:text-green-800 flex-shrink-0"
                    @click.stop
                  >
                    <svg class="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M11 3a1 1 0 100 2h2.586l-6.293 6.293a1 1 0 101.414 1.414L15 6.414V9a1 1 0 102 0V4a1 1 0 00-1-1h-5z"></path>
                      <path d="M5 5a2 2 0 00-2 2v6a2 2 0 002 2h6a2 2 0 002-2v-1a1 1 0 10-2 0v1H5V7h1a1 1 0 000-2H5z"></path>
                    </svg>
                  </a>
                </div>
                <div 
                  v-if="getRelatedCommits(issue.key).length > 3"
                  class="text-xs text-gray-500 text-center py-1"
                >
                  {{ t('moreCommits', { count: getRelatedCommits(issue.key).length - 3 }) }}
                </div>
              </div>
            </div>

            <!-- Labels -->
            <div v-if="issue.labels && issue.labels.length > 0" class="flex flex-wrap gap-1 mt-3">
              <span 
                v-for="label in issue.labels" 
                :key="label"
                class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-800"
              >
                {{ label }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Empty State -->
    <div v-if="jiraIssues.length === 0" class="p-8 text-center">
      <svg class="w-12 h-12 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"></path>
      </svg>
  <p class="text-gray-500">{{ t('noJiraRecords') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import type { JiraIssue, GitHubCommit } from '../../types/report'

interface Props {
  jiraIssues: JiraIssue[]
  commits?: GitHubCommit[]
  defaultExpanded?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  commits: () => [],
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
    day: 'numeric'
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

const getRelatedCommits = (issueKey: string) => {
  if (!props.commits) return []
  return props.commits.filter(commit => 
    commit.relatedIssues?.some(issue => issue.key === issueKey)
  )
}
</script>
