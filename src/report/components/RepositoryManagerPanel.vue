<template>
  <div class="bg-white rounded-lg border border-gray-200 shadow-sm">
    <div class="px-6 py-4 border-b border-gray-200 bg-gray-50">
      <div class="flex items-center gap-3">
        <div class="p-2 bg-gray-900 rounded-lg">
          <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 0C5.374 0 0 5.373 0 12 0 17.302 3.438 21.8 8.207 23.387c.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
          </svg>
        </div>
        <div>
          <h3 class="text-lg font-semibold text-gray-900">GitHub 仓库管理</h3>
          <p class="text-sm text-gray-600">管理项目仓库和生成发布说明</p>
        </div>
      </div>
    </div>
    <div class="p-6 space-y-6">
      <!-- 添加新仓库 -->
      <div>
        <div class="flex items-center gap-2 mb-4">
          <div class="w-5 h-5 bg-blue-600 rounded flex items-center justify-center">
            <svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
          </div>
          <h4 class="text-sm font-medium text-gray-900">添加新仓库</h4>
        </div>
        <div class="flex gap-3">
          <input
            v-model="repoUrlProxy"
            type="text"
            placeholder="owner/repo 或 https://github.com/owner/repo"
            class="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            @keyup.enter="addRepository"
          />
          <button
            @click="addRepository"
            :disabled="!repoUrlProxy.trim()"
            class="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors text-sm font-medium"
          >
            添加
          </button>
        </div>
      </div>
      <!-- 已选择的仓库 -->
      <div v-if="selectedRepos.length > 0" class="space-y-4">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <div class="w-5 h-5 bg-green-600 rounded flex items-center justify-center">
              <svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>
              </svg>
            </div>
            <h4 class="text-sm font-medium text-gray-900">已选择的仓库</h4>
          </div>
          <span class="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
            {{ selectedRepos.length }} 个
          </span>
        </div>
        <div class="space-y-2">
          <div
            v-for="(repo, index) in selectedRepos"
            :key="repo"
            class="flex items-center justify-between p-3 bg-gray-50 rounded-md border border-gray-200"
          >
            <div class="flex items-center gap-3">
              <span class="w-6 h-6 bg-blue-600 text-white rounded text-xs font-medium flex items-center justify-center">
                {{ index + 1 }}
              </span>
              <div class="flex items-center gap-2">
                <svg class="w-4 h-4 text-gray-600" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 0C5.374 0 0 5.373 0 12 0 17.302 3.438 21.8 8.207 23.387c.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.30A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/>
                </svg>
                <span class="text-sm font-medium text-gray-900">{{ repo }}</span>
              </div>
            </div>
            <button
              @click="removeRepository(repo)"
              class="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
              title="移除"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
            </button>
          </div>
        </div>
      </div>
      <!-- 空状态 -->
      <div v-else class="text-center py-8">
        <div class="w-12 h-12 mx-auto mb-3 bg-gray-100 rounded-lg flex items-center justify-center">
          <svg class="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
          </svg>
        </div>
        <h3 class="text-sm font-medium text-gray-900 mb-1">还没有选择仓库</h3>
        <p class="text-xs text-gray-500">
          请在上方添加 GitHub 仓库地址
        </p>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref, watch, defineProps, defineEmits, defineOptions } from 'vue'
defineOptions({ name: 'RepositoryManagerPanel' })
const props = defineProps<{
  selectedRepos: string[]
  newRepoUrl: string
}>()
const emit = defineEmits(['update:selectedRepos', 'update:newRepoUrl', 'add-repository', 'remove-repository'])

// v-model 代理
const repoUrlProxy = ref(props.newRepoUrl)
watch(() => props.newRepoUrl, v => repoUrlProxy.value = v)
watch(repoUrlProxy, v => emit('update:newRepoUrl', v))

function addRepository() {
  if (repoUrlProxy.value.trim()) {
    emit('add-repository')
  }
}
function removeRepository(repo: string) {
  emit('remove-repository', repo)
}
</script>
