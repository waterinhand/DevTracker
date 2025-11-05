<template>
  <div class="popup">
    <header class="header">
      <h1 class="title">{{ $t('popup.title') }}</h1>
      <p class="subtitle">{{ $t('popup.subtitle') }}</p>
    </header>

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

const { t } = useI18n()
const githubConnected = ref(false)
const jiraConnected = ref(false)
const message = ref('')
const messageType = ref<'success' | 'error' | 'info'>('info')

const canGenerate = computed(() => githubConnected.value || jiraConnected.value)

onMounted(() => {
  checkTokenStatus()
})

function checkTokenStatus() {
  chrome.storage.local.get(['githubToken', 'jiraToken'], (result) => {
    githubConnected.value = !!(result.githubToken && result.githubToken.trim())
    jiraConnected.value = !!(result.jiraToken && result.jiraToken.trim())
  })
}

function showMessage(text: string, type: 'success' | 'error' | 'info' = 'info') {
  message.value = text
  messageType.value = type
  setTimeout(() => {
    message.value = ''
  }, 2000)
}

function openOptions() {
  chrome.runtime.openOptionsPage()
}

function generateReport() {
  if (!canGenerate.value) {
    showMessage(t('popup.needConfigAny'), 'error')
    return
  }

  chrome.tabs.create({ url: chrome.runtime.getURL('report.html') })
  showMessage(t('popup.openingReport'), 'success')
  window.close()
}

chrome.storage.onChanged.addListener((changes) => {
  if (changes.githubToken || changes.jiraToken) {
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

.header {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  text-align: center;
  padding: 20px 16px;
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
