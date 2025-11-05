<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200">
    <div class="p-6 border-b border-gray-200">
      <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
        📁 {{ t('repoManagerTitle') }}
        <span class="text-sm font-normal text-gray-500">
          ({{ t('repoManagerSubtitle') }})
        </span>
      </h3>
    </div>

    <div class="p-6 space-y-4" style="display:flex;flex-direction:column;justify-content:stretch;">
      <!-- 状态消息（仅错误时显示，且高度固定） -->
      <div style="display:flex;align-items:center;">
        <div v-if="showMessage && messageType === 'error'"
          class="rounded-lg p-3 border text-sm bg-red-50 border-red-200 text-red-800 w-full flex items-center justify-between">
          <span>{{ message }}</span>
          <button @click="showMessage = false" class="text-gray-400 hover:text-gray-600">
            ×
          </button>
        </div>
      </div>


      <!-- 加载状态 -->
      <div v-if="isLoading" class="flex items-center justify-center py-4">
        <div class="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
        <span class="ml-2 text-gray-600">{{ t('loading') }}</span>
      </div>

      <!-- 添加新仓库 + 预设建议 -->
      <div class="flex flex-col gap-1 relative">
        <div class="flex gap-3">
          <input v-model="newRepoUrl" type="text" :placeholder="t('repoInputPlaceholder')"
            class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            @keyup.enter="handleAddRepository" :disabled="isLoading" list="preset-list" autocomplete="off" />
          <datalist id="preset-list">
            <option v-for="repo in presetRepos" :key="repo" :value="repo" />
          </datalist>
          <button @click="handleAddRepository" :disabled="isLoading || !newRepoUrl.trim()"
            class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            {{ isLoading ? t('adding') : t('add') }}
          </button>
        </div>
        <!-- datalist 自动补全，无需自定义下拉 -->
      </div>

      <!-- 预设仓库功能已移除，直接显示选中仓库或空提示 -->
      <div v-if="selectedRepos.length === 0" class="text-center py-4 text-gray-500 text-sm">
        {{ t('noRepos') }}
      </div>

      <!-- 选中的仓库 -->
      <div v-if="selectedRepos.length > 0" class="bg-green-50 rounded-lg p-3">
        <p class="text-sm font-medium text-green-800 mb-2">{{ t('selectedRepos') }}</p>
        <div class="flex flex-wrap gap-2">
          <span v-for="repo in selectedRepos" :key="repo"
            class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
            {{ repo }}
            <button @click="handleRemoveRepository(repo)" :disabled="isLoading"
              class="ml-1 text-green-600 hover:text-green-800 disabled:opacity-50 disabled:cursor-not-allowed"
              :title="t('removeRepo')">
              ×
            </button>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">

import { useI18n } from 'vue-i18n'
import { ref, computed, onMounted, watch } from 'vue'
import { useRepositoryStorage } from '../../composables/useRepositoryStorage'
const repoStorage = useRepositoryStorage()
const { t } = useI18n()

const {
  selectedRepos,
  isLoading,
  lastError,
  addRepository,
  toggleRepository,
  removeRepository,
  loadRepositoriesFromStorage,
  presetRepos,
  loadPresetRepositories
} = repoStorage

const newRepoUrl = ref('')
const showPresetSuggest = ref(false)
// datalist 自动补全无需下拉逻辑

const message = ref('')
const messageType = ref<'success' | 'error' | 'info'>('info')
const showMessage = ref(false)

// 只在 error 时显示消息，error 自动 3 秒后消失
let errorTimer: ReturnType<typeof setTimeout> | null = null
const setMessage = (msg: string, type: 'success' | 'error' | 'info') => {
  if (type === 'error') {
    message.value = msg
    messageType.value = type
    showMessage.value = true
    if (errorTimer) clearTimeout(errorTimer)
    errorTimer = setTimeout(() => {
      showMessage.value = false
    }, 3000)
  } else {
    showMessage.value = false
  }
}

// 处理添加仓库
const handleAddRepository = async () => {
  if (!newRepoUrl.value.trim()) {
    setMessage(t('pleaseInputRepoUrl'), 'error')
    return
  }

  const result = await addRepository(newRepoUrl.value)

  if (result.success) {
    newRepoUrl.value = ''
    if (typeof result.code === 'string') {
      setMessage(result.params && typeof result.params === 'object' ? t(result.code, result.params) : t(result.code), 'success')
    } else {
      setMessage('', 'success')
    }
    // 强制刷新 presetRepos，确保自动补全数据最新
    loadPresetRepositories()
  } else {
    if (typeof result.code === 'string') {
      setMessage(result.params && typeof result.params === 'object' ? t(result.code, result.params) : t(result.code), 'error')
    } else {
      setMessage('', 'error')
    }
  }
}

// 处理切换仓库选择
const handleToggleRepository = async (repo: string) => {
  const success = await toggleRepository(repo)
  if (!success && lastError.value) {
    setMessage(lastError.value, 'error')
  }
}

// 处理移除选中的仓库
const handleRemoveRepository = async (repo: string) => {
  const success = await removeRepository(repo)
  if (!success && lastError.value) {
    setMessage(lastError.value, 'error')
  }
}

// 监听错误变化并显示
watch(lastError, (error) => {
  if (error) {
    setMessage(error, 'error')
  }
})

// 初始化加载
onMounted(async () => {

  setMessage(t('loadingRepos'), 'info')
  loadPresetRepositories()
  const success = await loadRepositoriesFromStorage()

  // ...existing code...
  // datalist 模式无需 filteredPresetRepos
  // 只在错误时显示消息
  if (!success && lastError.value) {
    setMessage(lastError.value, 'error')
  }
})

// 导出选中的仓库供父组件使用
defineExpose({
  selectedRepos
})
</script>
