<template>
  <div class="options-container">
    <header class="header">
      <h1 class="title">⚙️ {{ $t('options.title') }}</h1>
      <p class="subtitle">{{ $t('options.subtitle') }}</p>
    </header>

    <main class="main-content">
      <!-- GitHub Settings -->
      <section class="section">
        <h2 class="section-title">{{ $t('options.githubSettings') }}</h2>
        <!-- GitHub URL -->
        <div class="form-group">
          <label for="github-url">{{ $t('options.githubUrl') }}</label>
          <input id="github-url" type="url" v-model="githubUrl" :placeholder="$t('options.githubUrlPlaceholder')"
            class="url-input" :class="{ 'error': fieldErrors.githubUrl }" @input="clearFieldError('githubUrl')" />
          <div class="hint">
            <span v-if="githubUrlAuthMsg" :class="['auth-msg', githubUrlAuthMsgType]" :style="{
              marginTop: '4px',
              display: 'block',
              fontWeight: 'bold',
              color: githubUrlAuthMsgType === 'error' ? '#c53030' : (githubUrlAuthMsgType === 'success' ? '#22543d' : '#2a4365'),
              background: githubUrlAuthMsgType === 'error' ? '#fff5f5' : (githubUrlAuthMsgType === 'success' ? '#f0fff4' : '#ebf8ff'),
              border: '1px solid',
              borderColor: githubUrlAuthMsgType === 'error' ? '#feb2b2' : (githubUrlAuthMsgType === 'success' ? '#9ae6b4' : '#90cdf4'),
              borderRadius: '6px',
              padding: '6px 10px',
            }">
              {{ githubUrlAuthMsg }}
            </span>
            <span class="hint-text">
              <!-- {{ $t('options.githubUrlHint1') }} <code>https://github.com</code> -->
              <button v-if="!hasGithubPermission && githubUrl" class="authorize-btn" @click="requestGithubPermission"
                type="button"
                >
                <span class="icon-no-underline">🔒</span>
                {{ $t('options.githubAuthorize') || 'Authorize access to this domain' }}
              </button>
            </span>
          </div>
        </div>
        <!-- GitHub Token -->
        <div class="form-group">
          <label for="github-token">{{ $t('options.githubToken') }}</label>
          <div class="input-wrapper">
            <input id="github-token" :type="showGithub ? 'text' : 'password'" v-model="githubToken"
              :placeholder="$t('options.githubTokenPlaceholder')" class="token-input"
              :class="{ 'error': fieldErrors.githubToken }" @input="clearFieldError('githubToken')" />
            <button class="toggle-btn" @click="showGithub = !showGithub" type="button">
              {{ showGithub ? '🙈' : '👁' }}
            </button>
          </div>
          <div class="hint">
            <span class="hint-text">
              {{ $t('options.githubTokenHint1') }} <code>repo</code> {{ $t('options.githubTokenHint2') }}
            </span>
            <div class="hint-actions">
              <a href="https://github.com/settings/tokens" target="_blank" rel="noopener noreferrer" class="link-btn">
                🔗 {{ $t('options.generateGithubToken') }}
              </a>
              <button class="clipboard-btn" @click="pasteFromClipboard('github')" type="button">
                📋 {{ $t('options.pasteFromClipboard') }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Jira Settings -->
      <section class="section">
        <h2 class="section-title">{{ $t('options.jiraSettings') }}</h2>
        <!-- Jira URL -->
        <div class="form-group">
          <label for="jira-url">{{ $t('options.jiraUrl') }}</label>
          <input id="jira-url" type="url" v-model="jiraUrl" :placeholder="$t('options.jiraUrlPlaceholder')"
            class="url-input"
            :class="{ 'error': fieldErrors.jiraUrl || jiraUrlAuthMsgType === 'error' && jiraUrlAuthMsg }"
            @input="clearFieldError('jiraUrl')" />
          <div class="hint">
            <span v-if="jiraUrlAuthMsg" :class="['auth-msg', jiraUrlAuthMsgType]" :style="{
              marginTop: '4px',
              display: 'block',
              fontWeight: 'bold',
              color: jiraUrlAuthMsgType === 'error' ? '#c53030' : (jiraUrlAuthMsgType === 'success' ? '#22543d' : '#2a4365'),
              background: jiraUrlAuthMsgType === 'error' ? '#fff5f5' : (jiraUrlAuthMsgType === 'success' ? '#f0fff4' : '#ebf8ff'),
              border: '1px solid',
              borderColor: jiraUrlAuthMsgType === 'error' ? '#feb2b2' : (jiraUrlAuthMsgType === 'success' ? '#9ae6b4' : '#90cdf4'),
              borderRadius: '6px',
              padding: '6px 10px',
            }">
              {{ jiraUrlAuthMsg }}
            </span>
            <span class="hint-text">
              <!-- {{ $t('options.jiraUrlHint') }} <code>https://company.atlassian.net</code> -->
              <button v-if="!hasJiraPermission && jiraUrl" class="authorize-btn" @click="requestJiraPermission"
                type="button">
                <span class="icon-no-underline">🔒</span>
                <span class="text-underline">{{ $t('options.jiraAuthorize') || '授权访问该域名' }}</span>
              </button>
            </span>
          </div>
        </div>
        <!-- Jira Email -->
        <div class="form-group">
          <label for="jira-email">{{ $t('options.jiraEmail') }}</label>
          <input id="jira-email" type="email" v-model="jiraEmail" :placeholder="$t('options.jiraEmailPlaceholder')"
            class="url-input" :class="{ 'error': fieldErrors.jiraEmail }" @input="clearFieldError('jiraEmail')" />
          <div class="hint">
            <span class="hint-text">
              {{ $t('options.jiraEmailHint') }}
            </span>
          </div>
        </div>
        <!-- Jira Token -->
        <div class="form-group">
          <label for="jira-token">{{ $t('options.jiraToken') }}</label>
          <div class="input-wrapper">
            <input id="jira-token" :type="showJira ? 'text' : 'password'" v-model="jiraToken"
              :placeholder="$t('options.jiraTokenPlaceholder')" class="token-input"
              :class="{ 'error': fieldErrors.jiraToken }" @input="clearFieldError('jiraToken')" />
            <button class="toggle-btn" @click="showJira = !showJira" type="button">
              {{ showJira ? '🙈' : '👁' }}
            </button>
          </div>
          <div class="hint">
            <span class="hint-text">
              {{ $t('options.jiraTokenHint') }}
            </span>
            <div class="hint-actions">
              <a href="https://id.atlassian.com/manage-profile/security/api-tokens" target="_blank"
                rel="noopener noreferrer" class="link-btn">
                🔗 {{ $t('options.generateJiraToken') }}
              </a>
              <button class="clipboard-btn" @click="pasteFromClipboard('jira')" type="button">
                📋 {{ $t('options.pasteFromClipboard') }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Time Range Settings -->
      <section class="section">
        <h2 class="section-title">⏰ {{ $t('options.reportTimeRange') }}</h2>
        <!-- Mode Switch -->
        <div class="form-group">
          <div class="toggle-group">
            <button class="toggle-option" :class="{ active: dateMode === 'quick' }" @click="dateMode = 'quick'"
              type="button">
              🚀 {{ $t('options.quickSelect') }}
            </button>
            <button class="toggle-option" :class="{ active: dateMode === 'custom' }" @click="dateMode = 'custom'"
              type="button">
              📅 {{ $t('options.customDate') }}
            </button>
          </div>
        </div>
        <!-- Quick Select Mode -->
        <div v-if="dateMode === 'quick'" class="form-group">
          <label>{{ $t('options.recent') }}: <span class="font-bold text-blue-600">{{ quickDays }}</span> {{
            $t('options.days') }}</label>
          <div class="slider-container">
            <input type="range" min="1" max="30" v-model.number="quickDays" class="day-slider" />
            <div class="slider-labels">
              <span>1{{ $t('options.day') }}</span>
              <span>30{{ $t('options.day') }}</span>
            </div>
          </div>
          <div class="preview-dates">
            <span class="preview-text">
              📊 {{ $t('options.trackingProgressFrom') }} <strong>{{ quickStartDate }}</strong> to <strong>{{
                quickEndDate }}</strong>
            </span>
          </div>
        </div>
        <!-- Custom Date Mode -->
        <div v-if="dateMode === 'custom'" class="date-range-container">
          <div class="date-input-group">
            <div class="form-group">
              <label for="start-date">{{ $t('options.startDate') }}</label>
              <input id="start-date" type="date" v-model="customStartDate" class="date-input"
                :max="customEndDate || today" />
            </div>
            <div class="form-group">
              <label for="end-date">{{ $t('options.endDate') }}</label>
              <input id="end-date" type="date" v-model="customEndDate" class="date-input" :min="customStartDate"
                :max="today" />
            </div>
          </div>
          <div v-if="customStartDate && customEndDate" class="preview-dates">
            <span class="preview-text">
              📊 {{ $t('options.trackingProgressOver') }} <strong>{{ customDaysDiff }}</strong> {{ $t('options.days') }}
            </span>
          </div>
        </div>
      </section>

      <!-- Action Buttons -->
      <section class="actions">
        <button class="save-btn" @click="save" type="button" :disabled="!hasChanges">
          💾 {{ $t('options.saveSettings') }}
        </button>
        <button class="test-btn" :class="{ 'testing': isTestingConnection }" @click="testTokens" type="button"
          :disabled="(!githubToken && !jiraToken) || isTestingConnection">
          <span v-if="isTestingConnection" class="loading-dots">
            <span></span><span></span><span></span>
          </span>
          <span v-else>🧪</span>
          {{ $t('options.testConnection') }}
        </button>
        <button class="clear-btn" @click="clear" type="button">
          🗑 {{ $t('options.clearAll') }}
        </button>
        <button class="view-btn" @click="viewProgress" type="button">
          📊 {{ $t('options.viewProgress') }}
        </button>
      </section>

      <!-- Status Message -->
      <div class="message-container">
        <transition name="message-fade">
          <div v-if="message" class="message" :class="messageType">
            {{ message }}
          </div>
        </transition>
      </div>
      <!-- Test Results -->
      <div ref="testResultsRef" class="test-results" :class="{ 'visible': testResults.length > 0 }">
        <transition name="fade-slide">
          <div v-if="testResults.length > 0" class="test-results-content">
            <h3>{{ $t('options.testResultsTitle') }}</h3>
            <ul>
              <li v-for="result in testResults" :key="result.service" :class="result.success ? 'success' : 'error'">
                {{ result.service }}: {{ result.message }}
              </li>
            </ul>
          </div>
        </transition>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useJira } from '../composables/useJira'

const hasGithubPermission = ref(false)

// 检查权限
function checkGithubPermission() {
  if (!githubUrl.value) {
    hasGithubPermission.value = false
    return
  }
  let url = githubUrl.value.trim().replace(/\/$/, '')
  if (!/^https?:\/\//.test(url)) {
    hasGithubPermission.value = false
    return
  }
  chrome.permissions.contains({ origins: [url + '/*'] }, (result) => {
    hasGithubPermission.value = !!result
  })
}

// 申请权限
function requestGithubPermission() {
  if (!githubUrl.value) {
    githubUrlAuthMsg.value = t('options.githubUrlRequired')
    githubUrlAuthMsgType.value = 'error'
    return
  }
  let url = githubUrl.value.trim().replace(/\/$/, '')
  if (!/^https?:\/\//.test(url)) {
    githubUrlAuthMsg.value = t('options.githubUrlFormatError')
    githubUrlAuthMsgType.value = 'error'
    return
  }
  chrome.permissions.request({ origins: [url + '/*'] }, (granted) => {
    if (granted) {
      githubUrlAuthMsg.value = t('options.githubAuthSuccess')
      githubUrlAuthMsgType.value = 'success'
      checkGithubPermission()
    } else {
      githubUrlAuthMsg.value = t('options.githubAuthDenied')
      githubUrlAuthMsgType.value = 'error'
    }
  })
}

// 检查 Jira 域名权限
const hasJiraPermission = ref(false)
function checkJiraPermission() {
  if (!jiraUrl.value) {
    hasJiraPermission.value = false
    return
  }
  let url = jiraUrl.value.trim().replace(/\/$/, '')
  if (!/^https?:\/\//.test(url)) {
    hasJiraPermission.value = false
    return
  }
  chrome.permissions.contains({ origins: [url + '/*'] }, (result) => {
    hasJiraPermission.value = !!result
  })
}

function requestJiraPermission() {
  ('requestJiraPermission !!!')
  if (!jiraUrl.value) {
    jiraUrlAuthMsg.value = t('options.jiraUrlRequired')
    jiraUrlAuthMsgType.value = 'error'
    return
  }
  let url = jiraUrl.value.trim().replace(/\/$/, '')
  if (!/^https?:\/\//.test(url)) {
    jiraUrlAuthMsg.value = t('options.jiraUrlFormatError')
    jiraUrlAuthMsgType.value = 'error'
    return
  }
  chrome.permissions.request({ origins: [url + '/*'] }, (granted) => {
    if (granted) {
      jiraUrlAuthMsg.value = t('options.jiraAuthSuccess')
      jiraUrlAuthMsgType.value = 'success'
      checkJiraPermission()
    } else {
      jiraUrlAuthMsg.value = t('options.jiraAuthDenied')
      jiraUrlAuthMsgType.value = 'error'
    }
  })
}

const { t, locale } = useI18n()
const currentLocale = ref(locale.value)

// 初始化时读取 storage 里的 locale
onMounted(() => {
  checkGithubPermission()
  checkJiraPermission()
  chrome.storage.local.get(['locale',
    'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken',
    'dateMode', 'quickDays', 'customStartDate', 'customEndDate'
  ], (result) => {
    // 语言
    if (result.locale && (result.locale === 'en' || result.locale === 'zh')) {
      currentLocale.value = result.locale
      locale.value = result.locale
    }
    // GitHub 配置
    if (result.githubUrl) {
      githubUrl.value = result.githubUrl
      initialGithubUrl.value = result.githubUrl
    }
    if (result.githubToken) {
      githubToken.value = result.githubToken
      initialGithubToken.value = result.githubToken
    }
    // Jira 配置
    if (result.jiraUrl) {
      jiraUrl.value = result.jiraUrl
      initialJiraUrl.value = result.jiraUrl
    }
    if (result.jiraEmail) {
      jiraEmail.value = result.jiraEmail
      initialJiraEmail.value = result.jiraEmail
    }
    if (result.jiraToken) {
      jiraToken.value = result.jiraToken
      initialJiraToken.value = result.jiraToken
    }
    // 时间范围配置
    if (result.dateMode) {
      dateMode.value = result.dateMode
      initialDateMode.value = result.dateMode
    }
    if (result.quickDays !== undefined) {
      quickDays.value = result.quickDays
      initialQuickDays.value = result.quickDays
    }
    if (result.customStartDate) {
      customStartDate.value = result.customStartDate
      initialCustomStartDate.value = result.customStartDate
    }
    if (result.customEndDate) {
      customEndDate.value = result.customEndDate
      initialCustomEndDate.value = result.customEndDate
    }
  })
})

// 监听 storage 变化，实现多页面同步
chrome.storage.onChanged.addListener((changes) => {
  if (changes.locale && changes.locale.newValue) {
    currentLocale.value = changes.locale.newValue
    locale.value = changes.locale.newValue
  }
})
function viewProgress() {
  try {
    const reportUrl = chrome.runtime.getURL('report.html')
    chrome.tabs.create({ url: reportUrl })
  } catch (error) {
    showMessage(t('options.openReportFailed') + (error instanceof Error ? error.message : ''), 'error')
  }
}
const githubUrl = ref('https://github.com')
const githubToken = ref('')
const jiraUrl = ref('')
const jiraEmail = ref('')
const jiraToken = ref('')
const jiraFilterField = ref('fixVersions') // 默认使用 fixVersions
const availableJiraFields = ref<Array<{ id: string; name: string }>>([
  { id: 'fixVersions', name: 'Fix Version (Enterprise Only)' },
  { id: 'labels', name: 'Labels' },
  { id: 'priority', name: 'Priority' },
  { id: 'status', name: 'Status' },
  { id: 'components', name: 'Components' }
])
const isLoadingFields = ref(false)
const showGithub = ref(false)
const showJira = ref(false)
const message = ref('')
const messageType = ref<'success' | 'error' | 'info'>('info')
const testResults = ref<Array<{ service: string; success: boolean; message: string }>>([])
const isTestingConnection = ref(false)
const testResultsRef = ref<HTMLElement>()

// 时间范围设置
const dateMode = ref<'quick' | 'custom'>('quick')
const quickDays = ref(7)
const customStartDate = ref('')
const customEndDate = ref('')

// 字段验证状态
const fieldErrors = ref({
  githubUrl: false,
  githubToken: false,
  jiraUrl: false,
  jiraEmail: false,
  jiraToken: false
})

// 初始值，用于检测是否有变化
const initialGithubUrl = ref('https://github.com')
const initialGithubToken = ref('')
const initialJiraUrl = ref('')
const initialJiraEmail = ref('')
const initialJiraToken = ref('')

// 时间范围初始值
const initialDateMode = ref<'quick' | 'custom'>('quick')
const initialQuickDays = ref(7)
const initialCustomStartDate = ref('')
const initialCustomEndDate = ref('')

// 计算是否有变化
const hasChanges = computed(() => {
  return githubUrl.value !== initialGithubUrl.value ||
    githubToken.value !== initialGithubToken.value ||
    jiraUrl.value !== initialJiraUrl.value ||
    jiraEmail.value !== initialJiraEmail.value ||
    jiraToken.value !== initialJiraToken.value ||
    dateMode.value !== initialDateMode.value ||
    quickDays.value !== initialQuickDays.value ||
    customStartDate.value !== initialCustomStartDate.value ||
    customEndDate.value !== initialCustomEndDate.value
})

// const recentDaysText = computed(() => t('options.recentDays', { pickDays: 7 }))
// ("recentDaysText ====> " + recentDaysText.value)
// 计算属性
const today = computed(() => {
  return new Date().toISOString().split('T')[0]
})

const quickStartDate = computed(() => {
  const date = new Date()
  date.setDate(date.getDate() - quickDays.value + 1)
  return date.toLocaleDateString('zh-CN')
})

const quickEndDate = computed(() => {
  return new Date().toLocaleDateString('zh-CN')
})

const customDaysDiff = computed(() => {
  if (!customStartDate.value || !customEndDate.value) return 0
  const start = new Date(customStartDate.value)
  const end = new Date(customEndDate.value)
  const diffTime = Math.abs(end.getTime() - start.getTime())
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1
})

// Github URL 授权局部提示
const githubUrlAuthMsg = ref('')
const githubUrlAuthMsgType = ref<'success' | 'error' | 'info'>('info')
// 监听 githubUrl 变化自动检测权限
watch(githubUrl, () => {
  githubUrlAuthMsg.value = ''
  checkGithubPermission()
})


// Jira URL 授权局部提示
const jiraUrlAuthMsg = ref('')
const jiraUrlAuthMsgType = ref<'success' | 'error' | 'info'>('info')


watch(jiraUrl, () => { jiraUrlAuthMsg.value = '' })

// 自动读取已保存的配置
onMounted(() => {
  chrome.storage.local.get([
    'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken', 'jiraFilterField',
    'dateMode', 'quickDays', 'customStartDate', 'customEndDate'
  ], (result) => {
    // GitHub 配置
    if (result.githubUrl) {
      githubUrl.value = result.githubUrl
      initialGithubUrl.value = result.githubUrl
    }
    if (result.githubToken) {
      githubToken.value = result.githubToken
      initialGithubToken.value = result.githubToken
    }

    // Jira 配置
    if (result.jiraUrl) {
      jiraUrl.value = result.jiraUrl
      initialJiraUrl.value = result.jiraUrl
      checkJiraPermission()
    }
    // 监听 jiraUrl 变化，自动检测权限
    watch(jiraUrl, () => {
      checkJiraPermission()
    })
    if (result.jiraEmail) {
      jiraEmail.value = result.jiraEmail
      initialJiraEmail.value = result.jiraEmail
    }
    if (result.jiraToken) {
      jiraToken.value = result.jiraToken
      initialJiraToken.value = result.jiraToken
    }
    if (result.jiraFilterField) {
      jiraFilterField.value = result.jiraFilterField
    }
    
    // 如果 Jira 配置完整，尝试加载字段列表
    if (result.jiraUrl && result.jiraEmail && result.jiraToken) {
      loadJiraFields()
    }

    // 时间范围配置
    if (result.dateMode) {
      dateMode.value = result.dateMode
      initialDateMode.value = result.dateMode
    }
    if (result.quickDays !== undefined) {
      quickDays.value = result.quickDays
      initialQuickDays.value = result.quickDays
    }
    if (result.customStartDate) {
      customStartDate.value = result.customStartDate
      initialCustomStartDate.value = result.customStartDate
    }
    if (result.customEndDate) {
      customEndDate.value = result.customEndDate
      initialCustomEndDate.value = result.customEndDate
    }
  })
})

// 显示消息
function showMessage(text: string, type: 'success' | 'error' | 'info' = 'info') {
  message.value = text
  messageType.value = type
  setTimeout(() => {
    message.value = ''
  }, 3000)
}

// 清除特定字段的错误状态
function clearFieldError(field: keyof typeof fieldErrors.value) {
  fieldErrors.value[field] = false
}

// 保存 token
function save() {
  chrome.storage.local.set(
    {
      githubUrl: githubUrl.value,
      githubToken: githubToken.value,
      jiraUrl: jiraUrl.value,
      jiraEmail: jiraEmail.value,
      jiraToken: jiraToken.value,
      jiraFilterField: jiraFilterField.value,
      dateMode: dateMode.value,
      quickDays: quickDays.value,
      customStartDate: customStartDate.value,
      customEndDate: customEndDate.value,
    },
    () => {
      // 更新初始值
      initialGithubUrl.value = githubUrl.value
      initialGithubToken.value = githubToken.value
      initialJiraUrl.value = jiraUrl.value
      initialJiraEmail.value = jiraEmail.value
      initialJiraToken.value = jiraToken.value
      initialDateMode.value = dateMode.value
      initialQuickDays.value = quickDays.value
      initialCustomStartDate.value = customStartDate.value
      initialCustomEndDate.value = customEndDate.value
      showMessage("✅ " + t("options.saveSettingsSuccess"), 'success')
    }
  )
}

// 清除 token
function clear() {
  if (confirm(t("options.confirmClearAll"))) {
    chrome.storage.local.remove([
      'githubUrl', 'githubToken', 'jiraUrl', 'jiraEmail', 'jiraToken', 'jiraFilterField',
      'dateMode', 'quickDays', 'customStartDate', 'customEndDate'
    ], () => {
      // 重置为默认值
      githubUrl.value = 'https://github.com'
      githubToken.value = ''
      jiraUrl.value = ''
      jiraEmail.value = ''
      jiraToken.value = ''
      jiraFilterField.value = 'fixVersions'

      // 重置时间范围设置
      dateMode.value = 'quick'
      quickDays.value = 7
      customStartDate.value = ''
      customEndDate.value = ''

      initialGithubUrl.value = 'https://github.com'
      initialGithubToken.value = ''
      initialJiraUrl.value = ''
      initialJiraEmail.value = ''
      initialJiraToken.value = ''
      initialDateMode.value = 'quick'
      initialQuickDays.value = 7
      initialCustomStartDate.value = ''
      initialCustomEndDate.value = ''

      testResults.value = []
      showMessage('🗑 ' + t('options.clearAllSuccess'), 'info')
    })
  }
}

// 加载 Jira 可用字段
async function loadJiraFields() {
  const { getJiraFields, jiraConfig } = useJira()
  
  // 检查配置是否完整
  if (!jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
    return
  }
  
  isLoadingFields.value = true
  try {
    const fields = await getJiraFields()
    if (fields && fields.length > 0) {
      // 构建字段列表
      availableJiraFields.value = fields.map(field => ({
        id: field.id,
        name: field.name
      }))
    }
  } catch (error) {
    console.error('[Options] 加载 Jira 字段失败:', error)
  } finally {
    isLoadingFields.value = false
  }
}

// 粘贴 token
async function pasteFromClipboard(type: 'github' | 'jira') {
  try {
    const text = await navigator.clipboard.readText()
    if (text) {
      if (type === 'github') {
        githubToken.value = text
        showMessage('📋 ' + t('options.pasteGithubTokenSuccess'), 'success')
      } else {
        jiraToken.value = text
        showMessage('📋 ' + t('options.pasteJiraTokenSuccess'), 'success')
      }
    } else {
      showMessage('❌ ' + t('options.clipboardEmpty'), 'error')
    }
  } catch (e) {
    showMessage('❌ ' + t('options.clipboardReadError'), 'error')
  }
}

// 测试 token 连接
async function testTokens() {
  if (isTestingConnection.value) return // 防止重复点击

  isTestingConnection.value = true
  testResults.value = []
  showMessage('🧪 ' + t('options.testConnection') + '...', 'info')

  // 重置所有错误状态
  fieldErrors.value = {
    githubUrl: false,
    githubToken: false,
    jiraUrl: false,
    jiraEmail: false,
    jiraToken: false
  }

  const results: Array<{ service: string; success: boolean; message: string }> = []

  // 测试 GitHub token
  if (githubToken.value && githubUrl.value) {
    try {
      // 构建API URL - 对于 GitHub Enterprise，API通常在 /api/v3 路径下
      let apiUrl = githubUrl.value.trim()
      if (apiUrl.endsWith('/')) {
        apiUrl = apiUrl.slice(0, -1)
      }

      // GitHub.com 使用 api.github.com，企业版使用 yourserver.com/api/v3
      if (apiUrl === 'https://github.com') {
        apiUrl = 'https://api.github.com'
      } else {
        apiUrl = `${apiUrl}/api/v3`
      }

      const response = await fetch(`${apiUrl}/user`, {
        headers: {
          'Authorization': `token ${githubToken.value}`,
          'User-Agent': 'DevTracker-Extension'
        }
      })

      if (response.ok) {
        const user = await response.json()
        results.push({
          service: 'GitHub',
          success: true,
          message: `${t("options.connectionSuccess")}! ${t("options.user")}: ${user.name}`
        })
      } else {
        // 设置错误字段高亮
        if (response.status === 401) {
          fieldErrors.value.githubToken = true
        } else if (response.status === 404) {
          fieldErrors.value.githubUrl = true
        } else {
          fieldErrors.value.githubToken = true
          fieldErrors.value.githubUrl = true
        }

        results.push({
          service: 'GitHub',
          success: false,
          message: `${t("options.connectionFailed")}: ${response.status} ${response.statusText}`
          // message: `连接失败: ${response.status} ${response.statusText}`
        })
      }
    } catch (error) {
      // 网络错误通常是URL问题
      fieldErrors.value.githubUrl = true
      results.push({
        service: 'GitHub',
        success: false,
        message: `${t("options.connectionError")}: ${error instanceof Error ? error.message : t("options.connectionErrorUnknown")}`
        // message: `连接错误: ${error instanceof Error ? error.message : '未知错误'}`
      })
    }
  } else if (githubToken.value || githubUrl.value) {
    // 部分字段缺失
    if (!githubUrl.value) fieldErrors.value.githubUrl = true
    if (!githubToken.value) fieldErrors.value.githubToken = true
    results.push({
      service: 'GitHub',
      success: false,
      message: t('options.githubFieldsIncomplete')
    })
  }

  // 测试 Jira token
  if (jiraToken.value && jiraUrl.value && jiraEmail.value) {
    try {
      let apiUrl = jiraUrl.value.trim()
      if (apiUrl.endsWith('/')) {
        apiUrl = apiUrl.slice(0, -1)
      }

      // 基本认证：email:token 进行 base64 编码
      const auth = btoa(`${jiraEmail.value}:${jiraToken.value}`)

      // 通过 background.js 代理 fetch，解决 CORS
      const jiraFetchRes: any = await new Promise(resolve => {
        chrome.runtime.sendMessage({
          type: 'jira-fetch',
          url: `${apiUrl}/rest/api/3/myself`,
          method: 'GET',
          headers: {
            'Authorization': `Basic ${auth}`,
            'Accept': 'application/json',
            'Content-Type': 'application/json'
          }
        }, resolve)
      })
      if (jiraFetchRes && jiraFetchRes.success) {
        const user = jiraFetchRes.data
        results.push({
          service: 'Jira',
          success: true,
          message: `${t("options.connectionSuccess")}！${t("options.user")}: ${user.displayName || user.emailAddress} (${apiUrl})`
        })
      } else {
        // 使用 background.js 返回的详细错误信息
        const errorMsg = jiraFetchRes?.errorMessage || 
          `${t("options.connectionFailed")}: ${jiraFetchRes?.status || ''} ${jiraFetchRes?.data || jiraFetchRes?.error || ''}`
        
        // 设置错误字段高亮
        if (jiraFetchRes && jiraFetchRes.status === 401) {
          fieldErrors.value.jiraEmail = true
          fieldErrors.value.jiraToken = true
        } else if (jiraFetchRes && jiraFetchRes.status === 404) {
          fieldErrors.value.jiraUrl = true
        } else {
          fieldErrors.value.jiraUrl = true
          fieldErrors.value.jiraEmail = true
          fieldErrors.value.jiraToken = true
        }
        
        results.push({
          service: 'Jira',
          success: false,
          message: errorMsg
        })
      }
    } catch (error) {
      // 网络错误通常是URL问题
      fieldErrors.value.jiraUrl = true
      results.push({
        service: 'Jira',
        success: false,
        message: `${t("options.connectionError")}: ${error instanceof Error ? error.message : t("options.connectionErrorUnknown")}`
        // message: `连接错误: ${error instanceof Error ? error.message : '未知错误'}`
      })
    }
  } else if (jiraToken.value || jiraUrl.value || jiraEmail.value) {
    // 部分字段缺失，高亮未填写的字段
    if (!jiraUrl.value) fieldErrors.value.jiraUrl = true
    if (!jiraEmail.value) fieldErrors.value.jiraEmail = true
    if (!jiraToken.value) fieldErrors.value.jiraToken = true
    results.push({
      service: 'Jira',
      success: false,
      message: t("options.connectionFieldsIncomplete4JIRA")
    })
  }

  testResults.value = results

  const allSuccess = results.every(r => r.success)
  if (allSuccess && results.length > 0) {
    showMessage('🎉 ' + t('options.allConnectionsSuccess'), 'success')
  } else if (results.length > 0) {
    showMessage('⚠️ ' + t('options.someConnectionsFailed'), 'error')
  } else {
    showMessage('ℹ️ ' + t('options.pleaseConfigTokenFirst'), 'info')
  }

  // 重置加载状态
  isTestingConnection.value = false

  // 滚动到测试结果
  if (results.length > 0) {
    scrollToResults()
  }
}

// 滚动到测试结果区域
function scrollToResults() {
  setTimeout(() => {
    if (testResultsRef.value) {
      testResultsRef.value.scrollIntoView({
        behavior: 'smooth',
        block: 'center', // 居中显示，而不是顶部对齐
        inline: 'nearest'
      })
    }
  }, 300) // 增加延迟，让动画完成后再滚动
}
</script>

<style scoped>
.icon-no-underline {
  text-decoration: none !important;
  margin-right: 2px;
}

.text-underline {
  text-decoration: underline;
}

.authorize-btn {
  background: none;
  color: #4299e1;
  border: none;
  padding: 0 2px;
  font-size: 13px;
  cursor: pointer;
  margin-left: 0px;
  transition: color 0.2s;
}

.authorize-btn:hover,
.authorize-btn:focus {
  color: #2563eb;
}

.options-container {
  max-width: 800px;
  width: 100%;
  margin: 0 auto;
  padding: 24px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  background: #fafbfc;
  min-height: 100vh;
  box-sizing: border-box;
}

.header {
  text-align: center;
  margin-bottom: 32px;
  padding: 24px 0;
  border-bottom: 2px solid #e1e8ed;
}

.title {
  font-size: 28px;
  font-weight: 700;
  color: #1a202c;
  margin: 0 0 8px 0;
}

.subtitle {
  font-size: 16px;
  color: #718096;
  margin: 0;
}

.main-content {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.section {
  background: white;
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 1px solid #e2e8f0;
}

.section-title {
  font-size: 20px;
  font-weight: 600;
  color: #2d3748;
  margin: 0 0 16px 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
}

.form-group:last-child {
  margin-bottom: 0;
}

label {
  font-weight: 600;
  color: #4a5568;
  font-size: 14px;
}

.input-wrapper {
  position: relative;
  display: flex;
}

.url-input {
  width: 100%;
  max-width: 100%;
  padding: 12px 16px;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  font-size: 14px;
  background: #f7fafc;
  transition: all 0.2s;
  box-sizing: border-box;
}

.url-input:focus {
  outline: none;
  border-color: #4299e1;
  background: white;
  box-shadow: 0 0 0 3px rgba(66, 153, 225, 0.1);
}

.url-input.error {
  border-color: #f56565;
  background: #fef5e7;
  box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.1);
}

.url-input.error:focus {
  border-color: #f56565;
  box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.2);
}

.token-input {
  flex: 1;
  width: 100%;
  max-width: 100%;
  padding: 12px 16px;
  padding-right: 48px;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  font-size: 14px;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  background: #f7fafc;
  transition: all 0.2s;
  box-sizing: border-box;
}

.token-input:focus {
  outline: none;
  border-color: #4299e1;
  background: white;
  box-shadow: 0 0 0 3px rgba(66, 153, 225, 0.1);
}

.token-input.error {
  border-color: #f56565;
  background: #fef5e7;
  box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.1);
}

.token-input.error:focus {
  border-color: #f56565;
  box-shadow: 0 0 0 3px rgba(245, 101, 101, 0.2);
}

.toggle-btn {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  width: 32px;
  height: 32px;
  border: none;
  background: #edf2f7;
  border-radius: 6px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  transition: background 0.2s;
}

.toggle-btn:hover {
  background: #e2e8f0;
}

.hint {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 13px;
  color: #718096;
}

.hint-text code {
  background: #edf2f7;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 12px;
}

.hint-actions {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.link-btn,
.clipboard-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 6px;
  text-decoration: none;
  font-size: 12px;
  font-weight: 500;
  transition: all 0.2s;
  cursor: pointer;
}

.link-btn {
  background: #4299e1;
  color: white;
  border: none;
}

.link-btn:hover {
  background: #3182ce;
  transform: translateY(-1px);
}

.clipboard-btn {
  background: #edf2f7;
  color: #4a5568;
  border: 1px solid #e2e8f0;
}

.clipboard-btn:hover {
  background: #e2e8f0;
}


.actions {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  justify-content: center;
  padding: 24px;
  background: white;
  border-radius: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.save-btn,
.test-btn,
.clear-btn {
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
  overflow: hidden;
}

.save-btn:active:not(:disabled),
.test-btn:active:not(:disabled),
.clear-btn:active {
  transform: scale(0.95);
}

.save-btn {
  background: #48bb78;
  color: white;
}

.save-btn:hover:not(:disabled) {
  background: #38a169;
  transform: translateY(-1px);
}

.save-btn:disabled {
  background: #cbd5e0;
  cursor: not-allowed;
}

.test-btn {
  background: #4299e1;
  color: white;
}

.test-btn:hover:not(:disabled) {
  background: #3182ce;
  transform: translateY(-1px);
}

.test-btn:disabled {
  background: #cbd5e0;
  cursor: not-allowed;
}

.test-btn:disabled.testing {
  background: #3182ce;
  color: white;
  cursor: wait;
}

.clear-btn {
  background: #fed7d7;
  color: #c53030;
}

.view-btn {
  background: #4299e1;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 12px 24px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  display: flex;
  align-items: center;
  gap: 8px;
}

.view-btn:hover:not(:disabled) {
  background: #2563eb;
  transform: translateY(-1px);
}

.view-btn:active {
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.2);
}

.clear-btn:hover {
  background: #feb2b2;
  transform: translateY(-1px);
}

.message-container {
  min-height: 54px;
  /* 预留消息空间，避免跳动 */
  display: flex;
  align-items: center;
  justify-content: center;
}

.message {
  padding: 16px;
  border-radius: 8px;
  text-align: center;
  font-weight: 600;
  font-size: 14px;
  width: 100%;
}

/* 消息淡入淡出动画 */
.message-fade-enter-active,
.message-fade-leave-active {
  transition: all 0.25s ease;
}

.message-fade-enter-from,
.message-fade-leave-to {
  opacity: 0;
  transform: translateY(-5px);
}

.message.success {
  background: #f0fff4;
  color: #22543d;
  border: 1px solid #9ae6b4;
}

.message.error {
  background: #fff5f5;
  color: #742a2a;
  border: 1px solid #feb2b2;
}

.message.info {
  background: #ebf8ff;
  color: #2a4365;
  border: 1px solid #90cdf4;
}

.test-results {
  min-height: 20px;
  border-radius: 12px;
  transition: all 0.3s ease;
  overflow: hidden;
}

.test-results:not(.visible) {
  background: transparent;
  box-shadow: none;
  border: none;
}

.test-results.visible {
  background: white;
  padding: 24px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  border: 2px solid #e2e8f0;
  animation: highlightResult 0.5s ease-out;
}

.test-results-content {
  width: 100%;
}

@keyframes highlightResult {
  0% {
    border-color: #4299e1;
    box-shadow: 0 0 0 3px rgba(66, 153, 225, 0.2);
  }

  100% {
    border-color: #e2e8f0;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
  }
}

/* 淡入滑动动画 */
.fade-slide-enter-active,
.fade-slide-leave-active {
  transition: all 0.3s ease;
}

.fade-slide-enter-from {
  opacity: 0;
  transform: translateY(-10px);
}

.fade-slide-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}

.test-results h3 {
  margin: 0 0 16px 0;
  color: #2d3748;
  font-size: 16px;
}

.test-results ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.test-results li {
  padding: 8px 12px;
  border-radius: 6px;
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 500;
}

.test-results li.success {
  background: #f0fff4;
  color: #22543d;
  border-left: 4px solid #48bb78;
}

.test-results li.error {
  background: #fff5f5;
  color: #742a2a;
  border-left: 4px solid #f56565;
}

/* 时间范围设置样式 */
.toggle-group {
  display: flex;
  background: #f7fafc;
  border-radius: 8px;
  padding: 4px;
  gap: 4px;
}

.toggle-option {
  flex: 1;
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: #718096;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}

.toggle-option.active {
  background: white;
  color: #4299e1;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}

.slider-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 8px 0;
}

.day-slider {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: #e2e8f0;
  outline: none;
  cursor: pointer;
}

.day-slider::-webkit-slider-thumb {
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #4299e1;
  cursor: pointer;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.day-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #4299e1;
  cursor: pointer;
  border: none;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2);
}

.slider-labels {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #a0aec0;
  padding: 0 4px;
}

.date-range-container {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.date-input-group {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}

.date-input {
  width: 100%;
  max-width: 100%;
  padding: 12px 16px;
  border: 2px solid #e2e8f0;
  border-radius: 8px;
  font-size: 14px;
  background: #f7fafc;
  transition: all 0.2s;
  box-sizing: border-box;
}

.date-input:focus {
  outline: none;
  border-color: #4299e1;
  background: white;
  box-shadow: 0 0 0 3px rgba(66, 153, 225, 0.1);
}

.preview-dates {
  background: #ebf8ff;
  border: 1px solid #90cdf4;
  border-radius: 6px;
  padding: 12px;
  text-align: center;
}

.preview-text {
  color: #2a69ac;
  font-size: 14px;
  font-weight: 500;
}

/* 加载动画 - 三个点跳动效果 */
.loading-dots {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.loading-dots span {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: currentColor;
  animation: dotBounce 1.4s ease-in-out infinite both;
}

.loading-dots span:nth-child(1) {
  animation-delay: -0.32s;
}

.loading-dots span:nth-child(2) {
  animation-delay: -0.16s;
}

.loading-dots span:nth-child(3) {
  animation-delay: 0s;
}

@keyframes dotBounce {

  0%,
  80%,
  100% {
    transform: scale(0.8);
    opacity: 0.5;
  }

  40% {
    transform: scale(1.2);
    opacity: 1;
  }
}

.test-btn.testing {
  background: #2563eb !important;
  color: white !important;
  cursor: wait !important;
  pointer-events: none;
}

/* 按钮点击反馈 */
.save-btn:active:not(:disabled),
.test-btn:active:not(:disabled),
.clear-btn:active {
  box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.2);
}

@media (max-width: 768px) {
  .options-container {
    padding: 16px;
  }

  .actions {
    flex-direction: column;
  }

  .hint-actions {
    flex-direction: column;
  }

  .date-input-group {
    grid-template-columns: 1fr;
  }
}
</style>
