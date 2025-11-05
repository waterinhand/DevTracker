<template>
  <div v-if="issues && issues.length > 0 && expanded" class="bg-white rounded-lg shadow-sm border border-gray-200">
    <div class="p-6 border-b border-gray-200">
      <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
        🎫 关联的 Jira 工单 ({{ issues.length }})
      </h3>
    </div>
    <div class="p-6">
      <div class="space-y-3">
        <div v-for="issue in issues" :key="issue.key" class="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer" @click="$emit('open', issue.key)">
          <div class="flex items-start justify-between">
            <div class="flex-1">
              <h4 class="font-medium text-gray-900">{{ issue.key }} - {{ issue.summary }}</h4>
              <div class="mt-1 flex items-center gap-4 text-sm text-gray-600">
                <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium"
                  :class="issue.status === 'Done' ? 'bg-green-100 text-green-800' : 'bg-blue-100 text-blue-800'">
                  {{ issue.status }}
                </span>
                <span v-if="issue.assignee">👤 {{ issue.assignee }}</span>
              </div>
            </div>
            <svg class="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
            </svg>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import type { JiraIssue } from '../../types/report'
const props = defineProps<{
  issues: JiraIssue[]
  expanded: boolean
}>()
const emit = defineEmits(['open'])
</script>
