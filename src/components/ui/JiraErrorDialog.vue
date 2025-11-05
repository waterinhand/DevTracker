<template>
  <div v-if="show" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" @click.self="closeDialog">
    <div class="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6 animate-scale-in">
      <!-- 头部 -->
      <div class="flex items-start justify-between mb-4">
        <div class="flex items-center gap-3">
          <div v-if="errorType === 'auth'" class="text-4xl">🔐</div>
          <div v-else-if="errorType === 'permission'" class="text-4xl">🚫</div>
          <div v-else-if="errorType === 'network'" class="text-4xl">🌐</div>
          <div v-else class="text-4xl">⚠️</div>
          <div>
            <h3 class="text-lg font-semibold text-gray-900">{{ title }}</h3>
            <p class="text-sm text-gray-500 mt-1">{{ subtitle }}</p>
          </div>
        </div>
        <button @click="closeDialog" class="text-gray-400 hover:text-gray-600 transition-colors">
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      <!-- 错误消息 -->
      <div class="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
        <p class="text-sm text-red-800">{{ errorMessage }}</p>
      </div>

      <!-- SSO/Okta 登录指引 -->
      <div v-if="errorType === 'auth' && requiresSSOLogin" class="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
        <h4 class="font-semibold text-blue-900 mb-2">{{ t('jiraAuthRequired') }}</h4>
        <p class="text-sm text-blue-800 mb-3">{{ t('jiraAuthRequiredDesc') }}</p>
        <ol class="text-sm text-blue-800 space-y-2 mb-3">
          <li>{{ t('jiraAuthStep1') }}</li>
          <li>{{ t('jiraAuthStep2') }}</li>
          <li>{{ t('jiraAuthStep3') }}</li>
        </ol>
        <button 
          @click="openJiraInBrowser" 
          class="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors font-medium"
        >
          {{ t('openJira') }} →
        </button>
      </div>

      <!-- 建议操作 -->
      <div v-if="suggestions.length > 0" class="bg-gray-50 rounded-lg p-4 mb-4">
        <h4 class="font-semibold text-gray-900 mb-2">💡 {{ t('suggestions') || 'Suggestions' }}:</h4>
        <ul class="text-sm text-gray-700 space-y-1">
          <li v-for="(suggestion, index) in suggestions" :key="index" class="flex items-start gap-2">
            <span class="text-blue-600">•</span>
            <span>{{ suggestion }}</span>
          </li>
        </ul>
      </div>

      <!-- 技术详情（可折叠） -->
      <details v-if="technicalDetails" class="mb-4">
        <summary class="cursor-pointer text-sm text-gray-600 hover:text-gray-800 font-medium">
          🔧 {{ t('technicalDetails') || 'Technical Details' }}
        </summary>
        <div class="mt-2 bg-gray-100 rounded p-3 text-xs font-mono text-gray-700 overflow-auto max-h-32">
          {{ technicalDetails }}
        </div>
      </details>

      <!-- 操作按钮 -->
      <div class="flex gap-3">
        <button 
          @click="retryAction" 
          v-if="showRetry"
          class="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-lg hover:bg-indigo-700 transition-colors font-medium"
        >
          {{ t('retry') || 'Retry' }}
        </button>
        <button 
          @click="closeDialog" 
          class="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-lg hover:bg-gray-300 transition-colors font-medium"
        >
          {{ t('close') || 'Close' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps<{
  show: boolean
  errorType?: 'auth' | 'permission' | 'notfound' | 'ratelimit' | 'server' | 'network' | 'unknown'
  errorMessage?: string
  statusCode?: number
  jiraUrl?: string
  technicalDetails?: string
  showRetry?: boolean
}>()

const emit = defineEmits<{
  close: []
  retry: []
}>()

// 标题和副标题
const title = computed(() => {
  switch (props.errorType) {
    case 'auth':
      return t('jiraAuthRequired')
    case 'permission':
      return t('jiraErrorPermission')
    case 'notfound':
      return t('jiraErrorNotFound')
    case 'ratelimit':
      return t('jiraErrorRateLimit')
    case 'server':
      return t('jiraErrorServer')
    case 'network':
      return t('jiraErrorNetwork')
    default:
      return t('jiraErrorUnknown')
  }
})

const subtitle = computed(() => {
  if (props.statusCode) {
    return `HTTP ${props.statusCode}`
  }
  return props.errorType || 'Error'
})

// 是否需要 SSO 登录
const requiresSSOLogin = computed(() => {
  if (props.errorType !== 'auth') return false
  const msg = props.errorMessage?.toLowerCase() || ''
  return msg.includes('sso') || msg.includes('okta') || msg.includes('saml')
})

// 建议操作
const suggestions = computed(() => {
  const tips: string[] = []
  switch (props.errorType) {
    case 'auth':
      if (requiresSSOLogin.value) {
        tips.push('Login to Jira through your SSO provider first')
        tips.push('Make sure you have an active Jira session in your browser')
      } else {
        tips.push('Check your Jira email and API token in settings')
        tips.push('Ensure your API token has not expired')
        tips.push('Try generating a new API token')
      }
      break
    case 'permission':
      tips.push('Verify your API token has the required permissions')
      tips.push('Check if your Jira account has access to the project')
      tips.push('Contact your Jira administrator for help')
      break
    case 'notfound':
      tips.push('Verify your Jira domain in settings (e.g., yourcompany.atlassian.net)')
      tips.push('Check if the Jira URL is correct')
      break
    case 'ratelimit':
      tips.push('Wait a few minutes before trying again')
      tips.push('Reduce the frequency of requests')
      break
    case 'network':
      tips.push('Check your internet connection')
      tips.push('Try disabling VPN if you are using one')
      tips.push('Check if Jira is accessible in your browser')
      break
  }
  return tips
})

// 打开 Jira
const openJiraInBrowser = () => {
  if (props.jiraUrl) {
    chrome.tabs.create({ url: props.jiraUrl })
  }
}

// 关闭对话框
const closeDialog = () => {
  emit('close')
}

// 重试
const retryAction = () => {
  emit('retry')
}
</script>

<style scoped>
@keyframes scale-in {
  from {
    transform: scale(0.9);
    opacity: 0;
  }
  to {
    transform: scale(1);
    opacity: 1;
  }
}

.animate-scale-in {
  animation: scale-in 0.2s ease-out;
}
</style>
