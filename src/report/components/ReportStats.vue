<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <h3 class="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
      📊 统计概览
    </h3>
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <button v-if="unmatchedCount > 0" @click="$emit('toggle', 'unmatched')"
        :class="['bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 text-center transition-all hover:shadow-md', expandedSections.unmatched ? 'ring-2 ring-blue-300' : '']">
        <div class="text-2xl font-bold text-blue-600">{{ unmatchedCount }}</div>
        <div class="text-sm text-blue-700">未匹配提交</div>
      </button>
      <div v-else class="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 text-center">
        <div class="text-2xl font-bold text-blue-600">{{ unmatchedCount }}</div>
        <div class="text-sm text-blue-700">未匹配提交</div>
      </div>
      <button v-if="jiraCount > 0" @click="$emit('toggle', 'jiraIssues')"
        :class="['bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 text-center transition-all hover:shadow-md', expandedSections.jiraIssues ? 'ring-2 ring-green-300' : '']">
        <div class="text-2xl font-bold text-green-600">{{ jiraCount }}</div>
        <div class="text-sm text-green-700">关联工单</div>
      </button>
      <div v-else class="bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 text-center">
        <div class="text-2xl font-bold text-green-600">{{ jiraCount }}</div>
        <div class="text-sm text-green-700">关联工单</div>
      </div>
      <button v-if="matchedCount > 0" @click="$emit('toggle', 'matching')"
        :class="['bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg p-4 text-center transition-all hover:shadow-md', expandedSections.matching ? 'ring-2 ring-purple-300' : '']">
        <div class="text-2xl font-bold text-purple-600">{{ matchedCount }}</div>
        <div class="text-sm text-purple-700">匹配提交</div>
      </button>
      <div v-else class="bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg p-4 text-center">
        <div class="text-2xl font-bold text-purple-600">{{ matchedCount }}</div>
        <div class="text-sm text-purple-700">匹配提交</div>
      </div>
      <div class="bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg p-4 text-center">
        <div class="text-2xl font-bold text-orange-600">{{ matchRate }}%</div>
        <div class="text-sm text-orange-700">匹配率</div>
      </div>
    </div>
    <div class="mt-4 p-3 bg-gray-50 rounded-lg">
      <p class="text-sm text-gray-600">
        <strong>时间范围：</strong>{{ timeRange }} |
        <strong>仓库：</strong>{{ repositories }}
      </p>
    </div>
  </div>
</template>
<script setup lang="ts">
const props = defineProps<{
  unmatchedCount: number
  jiraCount: number
  matchedCount: number
  matchRate: number
  timeRange: string
  repositories: string
  expandedSections: Record<string, boolean>
}>()
const emit = defineEmits(['toggle'])
</script>
