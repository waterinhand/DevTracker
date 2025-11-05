<template>
  <div class="popup">
    <header class="header" style="position: relative;">
      <h1 class="title">{{ $t('popup.title') }}</h1>
      <p class="subtitle">{{ $t('popup.subtitle') }}</p>
      <div class="lang-toggle" style="position: absolute; top: 16px; right: 16px;">
        <button class="lang-icon-btn" @click="toggleLocale" :title="currentLocale === 'en' ? '切换到中文' : 'Switch to English'">
          <span style="font-size:15px;vertical-align:middle;">🌐</span>
          <span style="margin-left:4px;font-size:14px;vertical-align:middle;">
            {{ currentLocale === 'en' ? 'EN' : '中文' }}
          </span>
        </button>
      </div>
    </header>

    <!-- 视图切换 -->
    <div class="view-toggle-section">
      <div class="view-toggle-label">{{ $t('popup.viewMode') || '视图模式' }}</div>
      <div class="view-toggle-buttons">
        <button 
          class="view-toggle-btn" 
          :class="{ 'active': viewMode === 'developer' }"
          @click="switchViewMode('developer')"
        >
          👨‍💻 {{ $t('popup.developer') || 'Developer' }}
        </button>
        <button 
          class="view-toggle-btn" 
          :class="{ 'active': viewMode === 'product' }"
          @click="switchViewMode('product')"
        >
          <img :src="projectIconUrl" class="view-icon" alt="" />
          {{ $t('popup.project') || 'Project' }}
        </button>
      </div>
    </div>

    <div class="status-section">
      <div class="status-item" :class="{ 'connected': githubConnected }">
        <div class="status-icon">
          {{ githubConnected ? '✅' : '❌' }}
        </div>
        <div class="status-info">
          <span class="status-label">{{ $t('popup.github') }}</span>
          <span class="status-text">{{ githubConnected ? $t('popup.connected') : $t('popup.notConfigured') }}</span>
        </div>
      </div>
      <div class="status-item" :class="{ 'connected': jiraConnected }">
        <div class="status-icon">
          {{ jiraConnected ? '✅' : '❌' }}
        </div>
        <div class="status-info">
          <span class="status-label">{{ $t('popup.jira') }}</span>
          <span class="status-text">{{ jiraConnected ? $t('popup.connected') : $t('popup.notConfigured') }}</span>
        </div>
      </div>
      <div class="status-item time-range">
        <div class="status-icon">
          ⏰
        </div>
        <div class="status-info">
          <span class="status-label">{{ $t('popup.reportTimeRange') }}</span>
          <span class="status-text">{{ dateRangeText }}</span>
        </div>
      </div>
    </div>

    <div class="actions-section">
      <button class="action-btn primary" @click="openOptions">
        ⚙️ {{ $t('popup.settings') }}
      </button>
      <button class="action-btn success" @click="generateReport" :disabled="!canGenerate">
        📊 {{ $t('popup.viewProgress') }}
      </button>
    </div>

    <div class="info-section" v-if="!githubConnected || !jiraConnected">
      <p class="info-text">
        <span v-if="!githubConnected && !jiraConnected">
          {{ $t('popup.needConfigBoth') }}
        </span>
        <span v-else-if="!githubConnected">
          {{ $t('popup.needConfigGithub') }}
        </span>
        <span v-else-if="!jiraConnected">
          {{ $t('popup.needConfigJira') }}
        </span>
      </p>
    </div>

    <div v-if="message" class="message" :class="messageType">
      {{ message }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()
const currentLocale = ref(locale.value)

// 图标 URL（使用 chrome.runtime.getURL 获取扩展内的资源）
const projectIconUrl = chrome.runtime.getURL('icons/project.svg')

// 初始化时读取 storage 里的 locale
onMounted(() => {
  chrome.storage.local.get(['locale'], (result) => {
    if (result.locale && (result.locale === 'en' || result.locale === 'zh')) {
      currentLocale.value = result.locale
      locale.value = result.locale
    }
  })
  checkTokenStatus()
})

// 监听 storage 变化，实现多页面同步
chrome.storage.onChanged.addListener((changes) => {
  if (changes.locale && changes.locale.newValue) {
    currentLocale.value = changes.locale.newValue
    locale.value = changes.locale.newValue
  }
  if (changes.githubUrl || changes.githubToken || changes.jiraUrl || changes.jiraEmail || changes.jiraToken ||
      changes.dateMode || changes.quickDays || changes.customStartDate || changes.customEndDate ||
      changes.repositories || changes.selectedRepo) {
    checkTokenStatus()
  }
})

function toggleLocale() {
  const nextLocale = currentLocale.value === 'en' ? 'zh' : 'en'
  currentLocale.value = nextLocale
  locale.value = nextLocale
  // 写入 storage，所有页面都能同步
  chrome.storage.local.set({ locale: nextLocale })
}
const githubConnected = ref(false)
const jiraConnected = ref(false)
const message = ref('')
const messageType = ref<'success' | 'error' | 'info'>('info')

// 视图模式: developer | product
const viewMode = ref<'developer' | 'product'>('developer')

// 时间范围设置
const dateMode = ref<'quick' | 'custom'>('quick')
const quickDays = ref(7)
const customStartDate = ref('')
const customEndDate = ref('')

const canGenerate = computed(() => githubConnected.value || jiraConnected.value)

// 计算显示的时间范围文本
const dateRangeText = computed(() => {
  if (dateMode.value === 'quick') {
    const endDate = new Date()
    const startDate = new Date()
    startDate.setDate(startDate.getDate() - quickDays.value + 1)
    const formatDate = (date: Date) => {
      const month = (date.getMonth() + 1).toString().padStart(2, '0')
      const day = date.getDate().toString().padStart(2, '0')
      return `${month}-${day}`
    }
  return t('popup.quickDays') + quickDays.value + t('popup.quickDaysMiddle') + formatDate(startDate) + t('popup.quickDaysEnd') + formatDate(endDate) + t('popup.quickDaysEnd2')
  } else {
    if (customStartDate.value && customEndDate.value) {
      const start = new Date(customStartDate.value)
      const end = new Date(customEndDate.value)
      const diffTime = Math.abs(end.getTime() - start.getTime())
      const daysDiff = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
      const formatCustomDate = (dateStr: string) => {
        const date = new Date(dateStr)
        const month = (date.getMonth() + 1).toString().padStart(2, '0')
        const day = date.getDate().toString().padStart(2, '0')
        return `${month}-${day}`
      }
  return t('popup.customDays') + daysDiff + t('popup.customDaysMiddle') + formatCustomDate(customStartDate.value) + t('popup.customDaysEnd') + formatCustomDate(customEndDate.value) + t('popup.customDaysEnd2')
    } else {
      return t('popup.customDateIncomplete')
    }
  }
})

onMounted(() => {
  checkTokenStatus()
})

function checkTokenStatus() {
  chrome.storage.local.get([
    'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken',
    'dateMode', 'quickDays', 'customStartDate', 'customEndDate', 'viewMode'
  ], (result) => {
    // GitHub 需要 URL 和 Token
    githubConnected.value = !!(result.githubUrl && result.githubUrl.trim() && 
                              result.githubToken && result.githubToken.trim())
    
    // Jira 需要 URL、Email 和 Token
    jiraConnected.value = !!(result.jiraUrl && result.jiraUrl.trim() && 
                            result.jiraEmail && result.jiraEmail.trim() &&
                            result.jiraToken && result.jiraToken.trim())
    
    // 加载视图模式
    if (result.viewMode) {
      viewMode.value = result.viewMode
    }
    
    // 加载时间范围设置
    if (result.dateMode) {
      dateMode.value = result.dateMode
    }
    if (result.quickDays !== undefined) {
      quickDays.value = result.quickDays
    }
    if (result.customStartDate) {
      customStartDate.value = result.customStartDate
    }
    if (result.customEndDate) {
      customEndDate.value = result.customEndDate
    }
  })
}

// 切换视图模式
function switchViewMode(mode: 'developer' | 'product') {
  viewMode.value = mode
  chrome.storage.local.set({ viewMode: mode })
  showMessage(
    mode === 'developer' 
      ? (t('popup.switchedToDeveloperView') || '已切换到开发视图')
      : (t('popup.switchedToProductView') || '已切换到产品视图'),
    'success'
  )
}

function showMessage(text: string, type: 'success' | 'error' | 'info' = 'info') {
  message.value = text
  messageType.value = type
  setTimeout(() => {
    message.value = ''
  }, 2000)
}

function openOptions() {
  try {
    const optionsUrl = chrome.runtime.getURL('options.html')
    chrome.tabs.create({ 
      url: optionsUrl
    }, (tab) => {
      if (chrome.runtime.lastError) {
  showMessage(t('popup.openOptionsFailed') + chrome.runtime.lastError.message, 'error')
      } else {
        showMessage(t('popup.openingOptions'), 'info')
      }
    })
  } catch (error) {
  showMessage(t('popup.openOptionsFailed') + error, 'error')
  }
}

function generateReport() {
  if (!canGenerate.value) {
    showMessage(t('popup.needConfigAny'), 'error')
    return
  }
  
  // 根据视图模式跳转到不同的报告页面
  const reportUrl = viewMode.value === 'developer' 
    ? chrome.runtime.getURL('report.html')
    : chrome.runtime.getURL('product-report.html')
  
  chrome.tabs.create({ url: reportUrl })
  showMessage(t('popup.openingReport'), 'success')
  window.close()
}

chrome.storage.onChanged.addListener((changes) => {
  if (changes.githubUrl || changes.githubToken || changes.jiraUrl || changes.jiraEmail || changes.jiraToken ||
      changes.dateMode || changes.quickDays || changes.customStartDate || changes.customEndDate ||
      changes.repositories || changes.selectedRepo) {
    checkTokenStatus()
  }
})
</script>

<style scoped>
.popup {
  width: 320px;
  padding: 0;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  background: #ffffff;
  border-radius: 12px;
  overflow: hidden;
}

.view-toggle-section {
  padding: 16px;
  background: #f8f9fa;
  border-bottom: 1px solid #e9ecef;
}

.view-toggle-label {
  font-size: 12px;
  font-weight: 600;
  color: #6c757d;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.view-toggle-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.view-toggle-btn {
  padding: 10px 12px;
  border: 2px solid #e9ecef;
  background: white;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: #6c757d;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.view-icon {
  width: 16px;
  height: 16px;
  opacity: 0.6;
  transition: opacity 0.2s ease;
}

.view-toggle-btn:hover {
  border-color: #667eea;
  color: #667eea;
  background: #f0f4ff;
}

.view-toggle-btn:hover .view-icon {
  opacity: 0.8;
}

.view-toggle-btn.active {
  border-color: #667eea;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);
}

.view-toggle-btn.active .view-icon {
  opacity: 1;
  filter: brightness(0) invert(1);
}

.header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  text-align: center;
  padding: 20px 16px;
  position: relative;
}

.lang-toggle {
  position: absolute;
  top: 16px;
  right: 16px;
}
.lang-icon-btn {
  background: transparent;
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  font-size: 15px;
  padding: 2px 8px;
  border-radius: 6px;
  transition: background 0.2s;
}
.lang-icon-btn:hover {
  background: #e2e8f0;
}

.title {
  font-size: 20px;
  font-weight: 700;
  margin: 0 0 4px 0;
}

.subtitle {
  font-size: 14px;
  opacity: 0.9;
  margin: 0;
  font-weight: 400;
}

.status-section {
  padding: 20px 16px 16px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
}

.status-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 8px;
  margin-bottom: 8px;
  background: white;
  border: 1px solid #e2e8f0;
  transition: all 0.2s ease;
}

.status-item:last-child {
  margin-bottom: 0;
}

.status-item.connected {
  border-color: #10b981;
  background: #f0fdf4;
}

.status-icon {
  font-size: 16px;
  width: 20px;
  text-align: center;
}

.status-info {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.status-label {
  font-weight: 600;
  color: #374151;
  font-size: 14px;
}

.status-text {
  font-size: 12px;
  color: #6b7280;
}

.connected .status-text {
  color: #059669;
}

.status-item.time-range {
  background: #fef3c7;
  border-color: #f59e0b;
}

.status-item.time-range .status-label {
  color: #92400e;
}

.status-item.time-range .status-text {
  color: #a16207;
  font-weight: 500;
}

.actions-section {
  padding: 16px;
  display: flex;
  gap: 12px;
}

.action-btn {
  flex: 1;
  padding: 12px 16px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.action-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
  transform: none !important;
}

.action-btn:not(:disabled):hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.action-btn:not(:disabled):active {
  transform: translateY(0);
}

.action-btn.primary {
  background: #3b82f6;
  color: white;
}

.action-btn.primary:not(:disabled):hover {
  background: #2563eb;
}

.action-btn.success {
  background: #10b981;
  color: white;
}

.action-btn.success:not(:disabled):hover {
  background: #059669;
}

.info-section {
  padding: 12px 16px;
  background: #fef3c7;
  border-top: 1px solid #f59e0b;
}

.info-text {
  font-size: 12px;
  color: #92400e;
  margin: 0;
  text-align: center;
  line-height: 1.4;
}

.message {
  padding: 12px 16px;
  text-align: center;
  font-weight: 600;
  font-size: 13px;
  border-top: 1px solid #e2e8f0;
}

.message.success {
  background: #f0fdf4;
  color: #166534;
}

.message.error {
  background: #fef2f2;
  color: #991b1b;
}

.message.info {
  background: #eff6ff;
  color: #1e40af;
}
</style>
