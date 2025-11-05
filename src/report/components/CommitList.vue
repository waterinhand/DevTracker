<template>
  <div v-if="commits && commits.length > 0 && expanded" class="bg-white rounded-lg shadow-sm border border-gray-200">
    <div class="p-6 border-b border-gray-200">
      <button @click="$emit('toggle')" class="w-full flex items-center justify-between text-left">
        <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
          📝 {{ title }} ({{ commits.length }})
        </h3>
        <svg :class="['w-5 h-5 transition-transform', expanded ? 'rotate-180' : '']" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
        </svg>
      </button>
    </div>
    <div v-if="expanded" class="p-6">
      <div class="space-y-3">
        <div v-for="commit in commits.slice(0, 20)" :key="commit.sha" class="p-4 border border-gray-200 rounded-lg">
          <div class="flex items-start gap-3">
            <div class="flex-shrink-0">
              <span class="inline-flex items-center px-2 py-1 rounded text-xs font-mono bg-gray-100 text-gray-800">{{ commit.sha.substring(0, 7) }}</span>
            </div>
            <div class="flex-1 min-w-0">
              <p class="text-sm font-medium text-gray-900">{{ commit.message.split('\n')[0] }}</p>
              <div class="mt-1 flex items-center gap-4 text-sm text-gray-600">
                <span>👤 {{ commit.author.name }}</span>
                <span>📅 {{ new Date(commit.author.date).toLocaleDateString('zh-CN') }}</span>
                <!-- <span v-if="commit.repository">📁 {{ commit.repository }}</span> -->
              </div>
            </div>
            <a :href="commit.url" target="_blank" class="flex-shrink-0 text-gray-400 hover:text-gray-600">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
              </svg>
            </a>
          </div>
        </div>
        <div v-if="commits.length > 20" class="text-center py-4">
          <p class="text-sm text-gray-500">... 还有 {{ commits.length - 20 }} 个{{ title }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import type { GitHubCommit } from '../../types/report'
const props = defineProps<{
  commits: GitHubCommit[]
  expanded: boolean
  title: string
}>()
const emit = defineEmits(['toggle'])
</script>
