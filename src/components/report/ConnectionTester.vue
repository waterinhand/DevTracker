<template>
  <CollapsibleSection 
    :title="t('connectionTest')" 
    :default-expanded="false"
    class="mb-6"
  >
    <template #icon>
      <svg class="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
      </svg>
    </template>

    <div class="bg-gradient-to-r from-blue-50 to-purple-50 rounded-lg p-4 border-l-4 border-blue-400">
      <!-- 测试按钮 -->
      <div class="flex flex-wrap gap-3 mb-4">
        <button 
          class="test-btn bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700"
          @click="$emit('test-github')"
          :disabled="isTestingGitHub"
        >
          <svg class="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
          </svg>
          {{ isTestingGitHub ? t('testing') : t('testGitHub') }}
        </button>
        
        <button 
          class="test-btn bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700"
          @click="$emit('test-jira')"
          :disabled="isTestingJira"
        >
          <svg class="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 24 24">
            <path d="M11.53 2c0 2.4 1.97 4.37 4.37 4.37h.53v5.27c0 2.4-1.97 4.37-4.37 4.37s-4.37-1.97-4.37-4.37V2h3.84zm5.27 10.64c2.4 0 4.37 1.97 4.37 4.37s-1.97 4.37-4.37 4.37h-5.27V16.8c2.4 0 4.37-1.97 4.37-4.37v-4.37h.9v4.58z"/>
          </svg>
          {{ isTestingJira ? t('testing') : t('testJira') }}
        </button>
      </div>

      <!-- 帮助提示 -->
      <div class="flex items-center gap-2 text-sm text-gray-600 mb-4">
        <svg class="w-4 h-4 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
        </svg>
  {{ t('testHelp') }}
      </div>

      <!-- 测试结果 -->
      <div v-if="testResults.github || testResults.jira" class="bg-white rounded-lg p-3 border border-gray-200">
  <h4 class="text-sm font-medium text-gray-900 mb-2">{{ t('testResult') }}</h4>
        <div class="space-y-2">
          <div v-if="testResults.github" class="flex items-center gap-2 text-sm">
            <span :class="testResults.github.success ? 'text-green-600' : 'text-red-600'">
              {{ testResults.github.success ? '✅' : '❌' }}
            </span>
            <span class="font-medium">GitHub:</span>
            <span class="text-gray-600">{{ testResults.github.message }}</span>
          </div>
          <div v-if="testResults.jira" class="flex items-center gap-2 text-sm">
            <span :class="testResults.jira.success ? 'text-green-600' : 'text-red-600'">
              {{ testResults.jira.success ? '✅' : '❌' }}
            </span>
            <span class="font-medium">Jira:</span>
            <span class="text-gray-600">{{ testResults.jira.message }}</span>
          </div>
        </div>
      </div>
    </div>
  </CollapsibleSection>
</template>

<script setup lang="ts">
import CollapsibleSection from '../ui/CollapsibleSection.vue'
import { useI18n } from 'vue-i18n'
const { t } = useI18n()
import type { TestResult } from '../../types/report'

interface Props {
  isTestingGitHub: boolean
  isTestingJira: boolean
  testResults: {
    github: TestResult | null
    jira: TestResult | null
  }
}

defineProps<Props>()

defineEmits<{
  'test-github': []
  'test-jira': []
}>()
</script>

<style scoped>
.test-btn {
  color: white;
  font-weight: 500;
  padding: 0.5rem 1rem;
  border-radius: 0.5rem;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  white-space: nowrap;
}

.test-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.test-btn:not(:disabled):hover {
  transform: translateY(-0.125rem);
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
}
</style>
