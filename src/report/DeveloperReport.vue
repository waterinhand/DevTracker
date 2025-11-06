// 是否允许生成报告（至少选中一个仓库）
const canGenerate = computed(() => Array.isArray(selectedRepos.value) && selectedRepos.value.length > 0)
<template>
  <div class="min-h-screen bg-gray-50">
    <!-- 页面标题 -->
    <header class="bg-white shadow-sm border-b border-gray-200">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div class="flex items-center justify-between">
          <div>
            <h1 class="text-3xl font-bold text-gray-900 flex items-center gap-3">
              👨‍💻 {{ t('devTrackerTitle') }}
            </h1>
            <p class="mt-2 text-gray-600">{{ t('devTrackerDesc') }}</p>
          </div>
          <div class="flex items-center gap-3">
            <!-- 视图切换按钮 -->
            <div class="flex bg-gray-100 rounded-lg p-1">
              <button 
                class="px-4 py-2 rounded-md text-sm font-medium transition-colors bg-white text-gray-900 shadow-sm"
                disabled
              >
                👨‍💻 {{ t('popup.developer') || 'Developer' }}
              </button>
              <button 
                @click="switchToView('product')"
                class="px-4 py-2 rounded-md text-sm font-medium transition-colors text-gray-600 hover:text-gray-900 hover:bg-white flex items-center gap-2"
              >
                <img :src="projectIconUrl" class="w-4 h-4" alt="Project" />
                {{ t('popup.project') || 'Project' }}
              </button>
            </div>
            <!-- 生成状态 -->
            <span v-if="isGenerating || isGeneratingProgress || isGeneratingTrend"
              class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
              <svg class="animate-spin -ml-1 mr-2 h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24">
                <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                <path class="opacity-75" fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              {{ t('generating') }}
            </span>
          </div>
        </div>
      </div>
    </header>

    <main class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div class="space-y-8">
        <!-- 配置面板 -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <!-- 时间范围配置 -->
          <div class="lg:col-span-1">
            <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 class="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                <svg class="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
                </svg>
                {{ t('timeRangeSetting') }}
              </h3>

              <div class="space-y-4">
                <!-- 模式切换 -->
                <div class="flex bg-gray-100 rounded-lg p-1">
                  <button @click="timeMode = 'quick'" :class="[
                    'flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors',
                    timeMode === 'quick'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  ]">
                    🚀 {{ t('options.quickSelect') }}
                  </button>
                  <button @click="timeMode = 'custom'" :class="[
                    'flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors',
                    timeMode === 'custom'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  ]">
                    📅 {{ t('options.customDate') }}
                  </button>
                </div>

                <!-- 快速选择 -->
                <div v-if="timeMode === 'quick'" class="space-y-3">
                  <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">{{ $t('options.recent') }}: <span
                        class="font-bold text-blue-600">{{ quickDays }}</span> {{
                          $t('options.days') }}</label>
                    <div class="slider-container">
                      <input type="range" min="1" max="30" v-model.number="quickDays"
                        class="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider" />
                      <div class="flex justify-between text-xs text-gray-500 mt-1">
                        <span>1{{ $t('options.day') }}</span>
                        <span>30{{ $t('options.day') }}</span>
                      </div>
                    </div>
                  </div>
                  <div class="bg-blue-50 rounded-lg p-3">
                    <p class="text-sm text-blue-700">
                      📅 {{ formatDateRange(quickDays) }}
                    </p>
                  </div>
                </div>

                <!-- 自定义日期 -->
                <div v-else class="space-y-3">
                  <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">{{ t('options.startDate') }}</label>
                    <input type="date" v-model="customStartDate"
                      class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                  </div>
                  <div>
                    <label class="block text-sm font-medium text-gray-700 mb-1">{{ t('options.endDate') }}</label>
                    <input type="date" v-model="customEndDate"
                      class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- GitHub 仓库配置 -->
          <div class="lg:col-span-2">
            <!-- 仓库管理组件内联 -->
            <RepositoryManager />
          </div>
        </div>

        <!-- 生成报告按钮 -->
        <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div class="flex flex-col items-center gap-2">
            <div class="flex flex-row gap-3">
              <button @click="onViewProgress" :disabled="isGeneratingProgress || !selectedRepos.length"
                class="inline-flex items-center px-6 py-3 text-base font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors">
                <svg v-if="isGeneratingProgress" class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none"
                  viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                  <path class="opacity-75" fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <svg v-else class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                {{ isGeneratingProgress ? t('loading') : t('viewProgress') }}
              </button>
              <button @click="onViewTrend" :disabled="isGeneratingTrend || !selectedRepos.length"
                class="inline-flex items-center px-6 py-3 text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-md transition-colors">
                <svg v-if="isGeneratingTrend" class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none"
                  viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                  <path class="opacity-75" fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <svg v-else class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
                    d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
                </svg>
                {{ isGeneratingTrend ? t('loading') : t('viewTrend') }}
              </button>
              <!-- AI Summary 按钮 - 暂时隐藏，等 LLM 集成完成后再启用 -->
              <!-- 
              <button @click="onViewAISummary" :disabled="isGeneratingAISummary || !selectedRepos.length"
                :class="[
                  'inline-flex items-center px-6 py-3 text-base font-medium rounded-md transition-colors relative',
                  isGeneratingAISummary || !selectedRepos.length
                    ? 'opacity-50 cursor-not-allowed bg-purple-600 text-white'
                    : hasSubscription 
                      ? 'text-white bg-purple-600 hover:bg-purple-700'
                      : 'text-purple-600 bg-purple-50 hover:bg-purple-100 border-2 border-purple-300'
                ]">
                <svg v-if="isGeneratingAISummary" class="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none"
                  viewBox="0 0 24 24">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
                  <path class="opacity-75" fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <svg v-else class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
                    d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
                <span>{{ isGeneratingAISummary ? t('generating') : t('aiSummary') }}</span>
                <span v-if="!hasSubscription" class="ml-2 text-sm font-semibold">🔒 Premium</span>
              </button>
              -->
            </div>
            <p v-if="hasSearchConditionsChanged" class="text-sm text-orange-600 mt-2">
              ⚠️ {{ t('searchConditionsChanged') }}
            </p>
            <p v-if="!selectedRepos.length" class="mt-2 text-sm text-gray-500">
              {{ t('selectAtLeastOneRepo') }}
            </p>
          </div>
        </div>

        <!-- 报告结果展示 -->
        <div v-if="reportData" class="space-y-6" ref="reportSection">
          <div v-if="message" :class="[
            'rounded-lg p-4 border',
            messageType === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
              messageType === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
                'bg-gray-50 border-gray-200 text-gray-800'
          ]">
            {{ message }}
          </div>
          <TechnicalReportPreview 
            v-if="showTechnicalPreview" 
            :jiraIssues="reportData.jiraIssues" 
            :commits="reportData.commits"
            :timeRange="reportData.timeRange" 
            :default-expanded="true"
            :isRefreshing="isGeneratingProgress"
            @refresh="forceRefreshProgress"
          />
          <TrendPreview v-if="showTrendPreview"
            :jiraIssues="reportData.jiraIssues"
            :commits="reportData.commits"
            :timeRange="reportData.timeRange"
            :isRefreshing="isGeneratingTrend"
            @refresh="forceRefreshTrend"
          />
          <!-- AI Summary Preview - 等 LLM 集成完成后取消注释 -->
          <!-- <div v-if="showAISummaryPreview" class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 class="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <svg class="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
                  d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              {{ t('aiSummary') }}
            </h3>
            <div class="prose max-w-none" v-html="aiSummaryContent"></div>
          </div> -->
          <!-- 统计概览 -->
          <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 class="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              📊 {{ t('statsOverview') }}
            </h3>

            <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
              <button v-if="getUnmatchedCommitsCount() > 0" @click="toggleSection('unmatched')" :class="[
                'bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 text-center transition-all hover:shadow-md',
                expandedSections.unmatched ? 'ring-2 ring-blue-300' : ''
              ]">
                <div class="text-2xl font-bold text-blue-600">{{ getUnmatchedCommitsCount() }}</div>
                <div class="text-sm text-blue-700">{{ t('unmatchedCommits') }}</div>
              </button>
              <div v-else class="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-4 text-center">
                <div class="text-2xl font-bold text-blue-600">{{ getUnmatchedCommitsCount() }}</div>
                <div class="text-sm text-blue-700">{{ t('unmatchedCommits') }}</div>
              </div>
              <button v-if="(reportData.jiraIssues?.length || 0) > 0" @click="toggleSection('jiraIssues')" :class="[
                'bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 text-center transition-all hover:shadow-md',
                expandedSections.jiraIssues ? 'ring-2 ring-green-300' : ''
              ]">
                <div class="text-2xl font-bold text-green-600">{{ reportData.jiraIssues?.length || 0 }}</div>
                <div class="text-sm text-green-700">{{ t('relatedJiraIssues') }}</div>
              </button>
              <div v-else class="bg-gradient-to-r from-green-50 to-green-100 rounded-lg p-4 text-center">
                <div class="text-2xl font-bold text-green-600">{{ reportData.jiraIssues?.length || 0 }}</div>
                <div class="text-sm text-green-700">{{ t('relatedJiraIssues') }}</div>
              </div>
              <button v-if="getMatchedCommitsCount() > 0" @click="toggleSection('matching')" :class="[
                'bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg p-4 text-center transition-all hover:shadow-md',
                expandedSections.matching ? 'ring-2 ring-purple-300' : ''
              ]">
                <div class="text-2xl font-bold text-purple-600">{{ getMatchedCommitsCount() }}</div>
                <div class="text-sm text-purple-700">{{ t('matchedCommits') }}</div>
              </button>
              <div v-else class="bg-gradient-to-r from-purple-50 to-purple-100 rounded-lg p-4 text-center">
                <div class="text-2xl font-bold text-purple-600">{{ getMatchedCommitsCount() }}</div>
                <div class="text-sm text-purple-700">{{ t('matchedCommits') }}</div>
              </div>
              <div class="bg-gradient-to-r from-orange-50 to-orange-100 rounded-lg p-4 text-center">
                <div class="text-2xl font-bold text-orange-600">{{ getMatchSuccessRate() }}%</div>
                <div class="text-sm text-orange-700">{{ t('matchRate') }}</div>
              </div>
            </div>

            <div class="mt-4 p-3 bg-gray-50 rounded-lg">
              <p class="text-sm text-gray-600">
                <strong>{{ t('reportTimeRange') }}：</strong>{{ formatReportTimeRange() }} |
                <strong>{{ t('repositoriesLabel') }}</strong>{{ reportData?.repositories && Array.isArray(reportData.repositories) ? reportData.repositories.join(', ') : '' }}
              </p>
            </div>
          </div>

          <!-- 未匹配提交列表 -->
          <div v-if="getUnmatchedCommits().length > 0 && expandedSections.unmatched"
            class="bg-white rounded-lg shadow-sm border border-gray-200" ref="unmatchedSection">
            <div class="p-6 border-b border-gray-200">
              <button @click="toggleSection('unmatched')" class="w-full flex items-center justify-between text-left">
                <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  📝 {{ t('unmatchedCommitsTitle') }} ({{ getUnmatchedCommitsCount() }})
                </h3>
                <svg :class="['w-5 h-5 transition-transform', expandedSections.unmatched ? 'rotate-180' : '']"
                  fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
                </svg>
              </button>
            </div>

            <div v-if="expandedSections.unmatched" class="p-6">
              <!-- 未匹配提交列表 -->
              <div class="space-y-3">
                <div v-for="commit in getUnmatchedCommits().slice(0, 20)" :key="commit.sha"
                  class="p-4 border border-gray-200 rounded-lg">
                  <div class="flex items-start gap-3">
                    <div class="flex-shrink-0">
                      <span
                        class="inline-flex items-center px-2 py-1 rounded text-xs font-mono bg-gray-100 text-gray-800">
                        {{ commit.sha.substring(0, 7) }}
                      </span>
                    </div>
                    <div class="flex-1 min-w-0">
                      <p class="text-sm font-medium text-gray-900">{{ commit.message.split('\n')[0] }}</p>
                      <div class="mt-1 flex items-center gap-4 text-sm text-gray-600">
                        <span>👤 {{ commit.author.name }}</span>
                        <span>📅 {{ new Date(commit.author.date).toLocaleDateString('zh-CN') }}</span>
                        <span v-if="getCommitRepository(commit)">📁 {{ getCommitRepository(commit) }}</span>
                      </div>
                    </div>
                    <a :href="commit.url" target="_blank" class="flex-shrink-0 text-gray-400 hover:text-gray-600">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                      </svg>
                    </a>
                  </div>
                </div>
                <div v-if="getUnmatchedCommits().length > 20" class="text-center py-4">
                  <p class="text-sm text-gray-500">{{ t('moreUnmatchedCommits') }} {{ getUnmatchedCommits().length - 20
                    }}
                    个未匹配提交</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Jira 工单列表 -->
          <div v-if="reportData.jiraIssues && reportData.jiraIssues.length > 0 && expandedSections.jiraIssues"
            class="bg-white rounded-lg shadow-sm border border-gray-200" ref="jiraSection">
            <div class="p-6 border-b border-gray-200">
              <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
                🎫 {{ t('relatedJiraIssuesTitle') }} ({{ reportData.jiraIssues.length }})
              </h3>
            </div>

            <div class="p-6">
              <!-- Jira 工单列表 -->
              <div class="space-y-3">
                <div v-for="issue in reportData.jiraIssues" :key="issue.key"
                  class="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 cursor-pointer"
                  @click="openJiraIssue(issue.key)">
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
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 匹配提交记录列表 -->
          <div v-if="getMatchedCommitsCount() > 0 && expandedSections.matching"
            class="bg-white rounded-lg shadow-sm border border-gray-200" ref="matchingSection">
            <div class="p-6 border-b border-gray-200">
              <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
                🔗 {{ t('matchedCommitsTitle') }} ({{ getMatchedCommitsCount() }})
              </h3>
            </div>

            <div class="p-6">
              <!-- 匹配的提交记录列表 -->
              <div class="space-y-3">
                <div
                  v-for="commit in reportData.commits.filter(c => c.relatedIssues && c.relatedIssues.length > 0).slice(0, 20)"
                  :key="commit.sha" class="p-4 border border-gray-200 rounded-lg">
                  <div class="flex items-start gap-3">
                    <div class="flex-shrink-0">
                      <span
                        class="inline-flex items-center px-2 py-1 rounded text-xs font-mono bg-gray-100 text-gray-800">
                        {{ commit.sha.substring(0, 7) }}
                      </span>
                    </div>
                    <div class="flex-1 min-w-0">
                      <p class="text-sm font-medium text-gray-900">{{ commit.message.split('\n')[0] }}</p>
                      <div class="mt-1 flex items-center gap-4 text-sm text-gray-600">
                        <span>👤 {{ commit.author.name }}</span>
                        <span>📅 {{ new Date(commit.author.date).toLocaleDateString('zh-CN') }}</span>
                        <span v-if="getCommitRepository(commit)">📁 {{ getCommitRepository(commit) }}</span>
                      </div>
                      <div v-if="commit.relatedIssues && commit.relatedIssues.length > 0" class="mt-2">
                        <div class="flex flex-wrap gap-2">
                          <span v-for="issue in commit.relatedIssues" :key="issue.key"
                            class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            🎫 {{ issue.key }}
                          </span>
                        </div>
                      </div>
                    </div>
                    <a :href="commit.url" target="_blank" class="flex-shrink-0 text-gray-400 hover:text-gray-600">
                      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                      </svg>
                    </a>
                  </div>
                </div>
                <div v-if="getMatchedCommitsCount() > 20" class="text-center py-4">
                  <p class="text-sm text-gray-500">{{ t('moreMatchedCommits') }} {{ getMatchedCommitsCount() - 20 }}
                    个匹配提交
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 成功/错误消息 -->
        <!-- <div
          v-if="message"
          :class="[
            'rounded-lg p-4 border',
            messageType === 'success' ? 'bg-green-50 border-green-200 text-green-800' :
            messageType === 'error' ? 'bg-red-50 border-red-200 text-red-800' :
            'bg-gray-50 border-gray-200 text-gray-800'
          ]"
        >
          {{ message }}
        </div> -->
      </div>
    </main>
    
    <!-- 升级提示弹窗 - 暂时隐藏，等订阅功能实现后启用
    <div v-if="showUpgradeDialog" class="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" @click="showUpgradeDialog = false">
      <div class="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6" @click.stop>
        <div class="text-center">
          图标
          <div class="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-purple-100 mb-4">
            <svg class="h-6 w-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" 
                d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </div>
          
          标题
          <h3 class="text-lg font-semibold text-gray-900 mb-2">{{ t('upgradeToPremium') }}</h3>
          
          描述
          <p class="text-sm text-gray-600 mb-6">{{ t('aiSummaryDescription') }}</p>
          
          功能列表
          <div class="bg-purple-50 rounded-lg p-4 mb-6 text-left">
            <p class="text-sm font-semibold text-purple-900 mb-3">{{ t('premiumFeatures') }}</p>
            <ul class="space-y-2 text-sm text-purple-800">
              <li class="flex items-start">
                <svg class="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
                <span>{{ t('aiSummaryFeature1') }}</span>
              </li>
              <li class="flex items-start">
                <svg class="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
                <span>{{ t('aiSummaryFeature2') }}</span>
              </li>
              <li class="flex items-start">
                <svg class="w-5 h-5 mr-2 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
                </svg>
                <span>{{ t('aiSummaryFeature3') }}</span>
              </li>
            </ul>
          </div>
          
          按钮
          <div class="flex gap-3">
            <button @click="showUpgradeDialog = false" 
              class="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors">
              {{ t('maybeLater') }}
            </button>
            <button @click="upgradeToSubscription" 
              class="flex-1 px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors font-semibold">
              {{ t('upgradeNow') }}
            </button>
          </div>
        </div>
      </div>
    </div>
    -->
  </div>
</template>


<script setup lang="ts">
import { nextTick, onMounted, ref, watch, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import RepositoryManager from '../components/report/RepositoryManager.vue'
import TechnicalReportPreview from '../components/report/TechnicalReportPreview.vue'
import UserActivityReportPreview from '../components/report/UserActivityReportPreview.vue'
import TrendPreview from '../components/report/TrendPreview.vue'
import { useGitHub } from '../composables/useGitHub'
import { useJira } from '../composables/useJira'
import { useMatching } from '../composables/useMatching'
import { useRepositoryStorage } from '../composables/useRepositoryStorage'
import type { ErrorLog, ReportData } from '../types/report'
const { t, locale } = useI18n()
// 独立缓存相关变量声明
const filterMode = ref<'time' | 'version'>('time')
const fixVersion = ref('')
// 监听 chrome.storage.local 的 locale 变化，实现多页面语言同步
if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
  chrome.storage.local.get(['locale'], (result) => {
    if (result.locale && (result.locale === 'en' || result.locale === 'zh')) {
      locale.value = result.locale
    }
  })
  chrome.storage.onChanged?.addListener(async (changes) => {
    if (changes.locale && changes.locale.newValue) {
      locale.value = changes.locale.newValue
    }
    // 监听 GitHub 和 Jira 配置变化
    if (changes.githubToken || changes.githubUrl || changes.githubOwner || changes.githubRepo) {
      await loadGitHubConfig()
    }
    if (changes.jiraToken || changes.jiraUrl || changes.jiraEmail) {
      await loadJiraConfig()
    }
  })
}
// 获取时间范围（quick/custom）
const getDateRange = () => {
  if (timeMode.value === 'quick') {
    const endDate = new Date()
    const startDate = new Date()
    startDate.setDate(endDate.getDate() - quickDays.value + 1)
    return { startDate, endDate }
  } else {
    const startDate = customStartDate.value ? new Date(customStartDate.value) : new Date()
    const endDate = customEndDate.value ? new Date(customEndDate.value) : new Date()
    return { startDate, endDate }
  }
}

// 格式化时间区间（quick模式下显示最近N天日期范围，custom模式下显示自定义日期）
const formatDateRange = (days?: number) => {
  if (timeMode.value === 'quick') {
    const { startDate, endDate } = getDateRange()
    return `${startDate.toLocaleDateString()} ~ ${endDate.toLocaleDateString()}`
  } else {
    if (customStartDate.value && customEndDate.value) {
      return `${customStartDate.value} ~ ${customEndDate.value}`
    } else {
      return '未设置'
    }
  }
}
// 报告区ref
const reportSection = ref<HTMLElement | null>(null)
const unmatchedSection = ref<HTMLElement | null>(null)
const jiraSection = ref<HTMLElement | null>(null)
const matchingSection = ref<HTMLElement | null>(null)
// 尝试导入真正的Atlaskit渲染器
let ReactDOMRenderer: any = null
let Renderer: any = null

// 时间配置
const timeMode = ref<'quick' | 'custom'>('quick')
const quickDays = ref(7)
const customStartDate = ref('')
const customEndDate = ref('')

// 报告数据
const reportData = ref<ReportData | null>(null)
const isGenerating = ref(false)
const projectIconUrl = chrome.runtime.getURL('icons/project.svg')
const message = ref('')
const messageType = ref<'success' | 'error' | 'info'>('info')

// 搜索条件追踪
interface SearchConditions {
  timeRange: { start: string; end: string }
  repositories: string[]
}
const lastSearchConditions = ref<SearchConditions | null>(null)

// 检查搜索条件是否变化
const hasSearchConditionsChanged = computed(() => {
  // 如果还没有生成过报告或没有记录上次的搜索条件，则不显示变化提示
  if (!lastSearchConditions.value || !reportData.value) return false
  
  const { startDate, endDate } = getDateRange()
  // 只比较日期部分，忽略时间
  const currentStart = startDate.toDateString()
  const currentEnd = endDate.toDateString()
  const currentRepos = [...selectedRepos.value].sort()
  const lastRepos = [...lastSearchConditions.value.repositories].sort()
  
  const timeChanged = 
    currentStart !== lastSearchConditions.value.timeRange.start ||
    currentEnd !== lastSearchConditions.value.timeRange.end
  
  const reposChanged = 
    currentRepos.length !== lastRepos.length ||
    currentRepos.some((repo, idx) => repo !== lastRepos[idx])
  
  return timeChanged || reposChanged
})

// 更新最后搜索条件
const updateLastSearchConditions = () => {
  const { startDate, endDate } = getDateRange()
  lastSearchConditions.value = {
    timeRange: {
      start: startDate.toDateString(),
      end: endDate.toDateString()
    },
    repositories: [...selectedRepos.value]
  }
}

// 错误日志
const errorLogs = ref<ErrorLog[]>([])

// UI 状态
const showMatchedCommits = ref(false)
const showRelatedIssues = ref(false)
const showConnectionTest = ref(false)

// 折叠状态
const expandedSections = ref({
  overview: false,
  unmatched: false,
  matching: false,
  jiraIssues: false  // 默认全部收起
})

// 预览格式
const selectedPreviewFormat = ref('jira')
const previewFormats = [
  { key: 'jira', label: 'Jira' },
  { key: 'html', label: 'HTML' },
  { key: 'simple', label: '简洁格式' },
  { key: 'markdown', label: 'Markdown' },
  { key: 'json', label: 'JSON' }
]

// 独立的进度/报告加载状态
const isGeneratingProgress = ref(false)
const isGeneratingReport = ref(false)
const isGeneratingTrend = ref(false)
const isGeneratingAISummary = ref(false)

// 订阅状态
const hasSubscription = ref(false)
const showUpgradeDialog = ref(false)

// AI Summary 相关
const aiSummaryContent = ref('')
const showAISummaryPreview = ref(false)

// 进度数据（如有）
const progressData = ref(null)


// GitHub 相关
const {
  commits,
  isTestingGitHub,
  githubTestResult,
  githubConfig,
  loadGitHubConfig,
  saveGitHubConfig,
  testGitHubConnection,
  fetchCommits
} = useGitHub()

// Jira 相关
const {
  jiraIssues,
  isTestingJira,
  jiraTestResult,
  jiraConfig,
  loadJiraConfig,
  testJiraConnection,
  searchJiraIssues,
  getJiraIssueUrl
} = useJira()

// 智能匹配
const {
  performSmartMatching
} = useMatching()

// 仓库存储相关
const {
  selectedRepos,
  isLoading: repoIsLoading,
  lastError: repoError,
  addRepository,
  toggleRepository,
  removeRepository,
  loadRepositoriesFromStorage
} = useRepositoryStorage()

// 新增仓库输入
const newRepoUrl = ref('')

// 仓库操作消息
const repoMessage = ref('')
const repoMessageType = ref<'success' | 'error' | 'info'>('info')
const showRepoMessage = ref(false)

// 控制预览组件显示
const showTechnicalPreview = ref(true)
const showReleaseNotePreview = ref(false)
const showTrendPreview = ref(false)

// 持久化所有预览状态
watch([showTechnicalPreview, showReleaseNotePreview, showTrendPreview], ([tech, release, trend]) => {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({
      developerShowTechnicalPreview: tech,
      developerShowReleaseNotePreview: release,
      developerShowTrendPreview: trend
    })
  }
})

// 显示仓库操作消息
const setRepoMessage = (msg: string, type: 'success' | 'error' | 'info') => {
  repoMessage.value = msg
  repoMessageType.value = type
  showRepoMessage.value = true

  // 自动清除成功和信息消息
  if (type === 'success' || type === 'info') {
    setTimeout(() => {
      showRepoMessage.value = false
    }, 3000)
  }
}

// 处理添加仓库
const handleAddRepository = async () => {
  if (!newRepoUrl.value.trim()) {
    setRepoMessage('请输入仓库URL', 'error')
    return
  }

  const result = await addRepository(newRepoUrl.value)

  if (result.success) {
    newRepoUrl.value = ''
    setRepoMessage(result.message ?? '', 'success')
  } else {
    setRepoMessage(result.message ?? '', 'error')
  }
}

// 处理切换仓库选择
const handleToggleRepository = async (repo: string) => {
  const success = await toggleRepository(repo)
  if (!success && repoError.value) {
    setRepoMessage(repoError.value, 'error')
  }
}

// 处理移除选中的仓库
const handleRemoveRepository = async (repo: string) => {
  const success = await removeRepository(repo)
  if (!success && repoError.value) {
    setRepoMessage(repoError.value, 'error')
  }
}

// 获取提交的仓库信息
const getCommitRepository = (commit: any) => {
  return commit.repository || null
}

// 测试连接
const handleTestGitHub = async () => {
  await testGitHubConnection()
}

const handleTestJira = async () => {
  await testJiraConnection()
}

// 生成报告
const generateProgress = async () => {
  if (!selectedRepos.value || selectedRepos.value.length === 0) {
    setMessage(t('selectAtLeastOneRepo'), 'error')
    return
  }
  errorLogs.value = []
  try {
    setMessage(t('fetchingCommits'), 'info')

    // 获取时间范围
    const { startDate, endDate } = getDateRange()

    // 清空之前的提交记录
    commits.value = []

    // 遍历所有选中的仓库，获取提交记录
    for (const repoUrl of selectedRepos.value) {
      try {
        // 解析仓库 owner/repo
        let owner = ''
        let repo = ''

        if (repoUrl.includes('/')) {
          // 格式: owner/repo 或 https://github.com/owner/repo
          const parts = repoUrl.split('/')
          
          if (repoUrl.startsWith('http')) {
            // URL格式: https://github.com/owner/repo
            owner = parts[parts.length - 2]
            repo = parts[parts.length - 1].replace(/\.git$/, '')
          } else {
            // 简单格式: owner/repo
            owner = parts[0]
            repo = parts[1]
          }
        } else {
          throw new Error(`无效的仓库格式: ${repoUrl}`)
        }

        setMessage(t('fetchingRepoCommits') + owner + '/' + repo + t('fetchingRepoCommitsEnd'), 'info')
        
        // 获取该仓库的提交记录
        const repoCommits = await fetchCommits(startDate, endDate, owner, repo)
        if (!repoCommits || repoCommits.length === 0) {
          setMessage(t('repoFetchFailedOrNoPermission') + owner + '/' + repo + t('repoFetchFailedOrNoPermissionEnd'), 'error')
          // 记录错误日志
          errorLogs.value.push({
            source: t('repoFetchFailedOrNoPermission') + repoUrl,
            message: t('repoFetchFailedOrNoPermission'),
            timestamp: new Date()
          })
          // 继续下一个仓库
          continue
        }


        // 添加仓库信息到每个提交
        const commitsWithRepo = repoCommits.map(commit => ({
          ...commit,
          repository: `${owner}/${repo}`
        }))

        // 合并到总的提交列表
        commits.value.push(...commitsWithRepo)

      } catch (repoError) {
        console.error(t('repoFetchFailed') + repoUrl + ':', repoError)
        const errorMessage = repoError instanceof Error ? repoError.message : t('unknownError')
        setMessage(t('repoFetchFailed') + repoUrl + t('repoFetchFailedMiddle') + errorMessage, 'error')
        errorLogs.value.push({
          source: t('repoFetchFailed') + repoUrl,
          message: errorMessage,
          timestamp: new Date()
        })
      }
    }

    if (commits.value.length === 0) {
      setMessage(t('noCommitsInRange'), 'error')
      return
    }


    setMessage(t('performingSmartMatching'), 'info')

    // 执行智能匹配
    try {
      const matchingResult = await performSmartMatching(commits.value, searchJiraIssues)

      // 更新全局提交记录（用于UI显示）
      commits.value = matchingResult.enhancedCommits

      // 更新全局Jira工单列表
      jiraIssues.value = matchingResult.allJiraIssues

      // 更新报告数据
      reportData.value = {
        commits: matchingResult.enhancedCommits,
        jiraIssues: jiraIssues.value,
        generatedAt: new Date(),
        timeRange: { startDate, endDate },
        repositories: selectedRepos.value
      }
      
      // 更新最后搜索条件
      updateLastSearchConditions()
      
      // 打印调试信息

      setMessage(
        t('viewGeneratedSuccess') + matchingResult.enhancedCommits.length + t('viewGeneratedSuccessMiddle') + jiraIssues.value.length + t('viewGeneratedSuccessEnd'),
        'success'
      )
    } catch (jiraError: any) {
      // Jira访问错误的专门处理
      console.error('Jira匹配失败:', jiraError)
      
      let userFriendlyMessage = ''
      if (jiraError.type === 'auth') {
        userFriendlyMessage = t('jiraAuthError')
      } else if (jiraError.type === 'permission') {
        userFriendlyMessage = t('jiraPermissionError')
      } else if (jiraError.type === 'not_found') {
        userFriendlyMessage = t('jiraNotFoundError')
      } else if (jiraError.type === 'server') {
        userFriendlyMessage = t('jiraServerError')
      } else {
        userFriendlyMessage = jiraError.message || t('jiraUnknownError')
      }
      
      setMessage(userFriendlyMessage, 'error')
      
      errorLogs.value.push({
        source: 'Jira' + t('matching'),
        message: userFriendlyMessage,
        timestamp: new Date()
      })
      
      // 即使Jira失败，我们仍然可以显示commit数据（只是没有关联的Jira工单）
      reportData.value = {
        commits: commits.value,
        jiraIssues: [],
        generatedAt: new Date(),
        timeRange: { startDate, endDate },
        repositories: selectedRepos.value
      }
      
      updateLastSearchConditions()
    }

  } catch (error) {
    console.error(t('viewGeneratedFailed'), error)
    const errorMessage = error instanceof Error ? error.message : t('unknownError')
    setMessage(t('viewGeneratedFailed') + errorMessage, 'error')

    errorLogs.value.push({
      source: t('viewGeneration'),
      message: errorMessage,
      timestamp: new Date()
    })
  } finally {
    // 生成后自动滚动到视图区
    await nextTick()
    if (reportSection.value) {
      reportSection.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

const onViewProgress = () => {
  updateLastSearchConditions()
  
  // 检查配置是否完整（仿照 ProductReport.vue）
  if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
    setMessage(t('configIncomplete'), 'error')
    return
  }
  // 检查缓存的数据是否匹配当前的所有搜索条件
  chrome.storage.local.get([
    'developerReportData',
    'developerCommits',
    'developerJiraIssues',
    'developerCachedTimeMode',
    'developerCachedQuickDays',
    'developerCachedCustomStartDate',
    'developerCachedCustomEndDate',
    'developerSelectedRepos'
  ], (result) => {
    // 统一缓存数据类型
    const cachedCommits = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {})
    const cachedJiraIssues = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {})
    // 统一搜索条件类型（日期转字符串）
    function toDateString(val: any) {
      if (typeof val === 'string') return val
      if (val && typeof val === 'object' && typeof val.toISOString === 'function') return val.toISOString()
      return ''
    }
    const cachedCustomStart = toDateString(result.developerCachedCustomStartDate)
    const cachedCustomEnd = toDateString(result.developerCachedCustomEndDate)
    const currentCustomStart = toDateString(customStartDate.value)
    const currentCustomEnd = toDateString(customEndDate.value)
    const hasData = result.developerReportData && cachedCommits.length > 0 && cachedJiraIssues.length > 0
    const isSameTimeMode = result.developerCachedTimeMode === timeMode.value
    const isSameQuickDays = result.developerCachedQuickDays === quickDays.value
    const isSameCustomStart = cachedCustomStart === currentCustomStart
    const isSameCustomEnd = cachedCustomEnd === currentCustomEnd
    const isSameRepos = Array.isArray(result.developerSelectedRepos) && JSON.stringify(result.developerSelectedRepos.sort()) === JSON.stringify([...selectedRepos.value].sort())
    const allConditionsSame = isSameTimeMode && isSameQuickDays && isSameCustomStart && isSameCustomEnd && isSameRepos
    // 如果有数据且所有条件相同，直接切换显示
    if (hasData && allConditionsSame) {
      // 恢复数据，但使用当前时间范围（而不是缓存中的旧时间范围）
      const currentTimeRange = getDateRange()
      const safeReportData = {
        ...result.developerReportData,
        commits: Array.isArray(result.developerReportData?.commits) ? result.developerReportData.commits : Object.values(result.developerReportData.commits || {}),
        jiraIssues: Array.isArray(result.developerReportData?.jiraIssues) ? result.developerReportData.jiraIssues : Object.values(result.developerReportData.jiraIssues || {}),
        timeRange: currentTimeRange  // 使用当前计算的时间范围
      }
      reportData.value = safeReportData
      commits.value = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {})
      jiraIssues.value = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {})
      
      // 更新缓存中的时间范围，确保下次读取时是最新的
      chrome.storage.local.set({
        developerReportData: safeReportData  // 使用更新后的数据（包含新的 timeRange）
      })
      
      showTechnicalPreview.value = true
      showReleaseNotePreview.value = false
      showTrendPreview.value = false
      isGeneratingProgress.value = false
      return
    }
    // 搜索条件改变或没有数据时，重新生成
    isGeneratingProgress.value = true
    const finish = () => {
      showTechnicalPreview.value = true
      showReleaseNotePreview.value = false
      showTrendPreview.value = false
      isGeneratingProgress.value = false
      // 保存到 storage
      chrome.storage.local.set({
        developerReportData: reportData.value,
        developerCommits: commits.value,
        developerJiraIssues: jiraIssues.value,
        developerCachedTimeMode: timeMode.value,
        developerCachedQuickDays: quickDays.value,
        developerCachedCustomStartDate: customStartDate.value,
        developerCachedCustomEndDate: customEndDate.value,
        developerSelectedRepos: [...selectedRepos.value]
      })
    }
    generateProgress().then(finish).catch(() => { isGeneratingProgress.value = false })
  })
}

// 强制刷新进度视图（从 TechnicalReportPreview 调用）
const forceRefreshProgress = async () => {
  // 检查配置是否完整
  if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
    setMessage(t('configIncomplete'), 'error')
    return
  }
  
  isGeneratingProgress.value = true
  
  try {
    await generateProgress()
    
    // 刷新成功后，切换视图并更新缓存
    showTechnicalPreview.value = true
    showReleaseNotePreview.value = false
    showTrendPreview.value = false
    
    // 保存到 storage
    chrome.storage.local.set({
      developerReportData: reportData.value,
      developerCommits: commits.value,
      developerJiraIssues: jiraIssues.value,
      developerCachedTimeMode: timeMode.value,
      developerCachedQuickDays: quickDays.value,
      developerCachedCustomStartDate: customStartDate.value,
      developerCachedCustomEndDate: customEndDate.value,
      developerSelectedRepos: [...selectedRepos.value]
    })
  } catch (error) {
    console.error('Force refresh progress failed:', error)
    // 即使出错，如果有部分数据也保存缓存
    if (reportData.value) {
      chrome.storage.local.set({
        developerReportData: reportData.value,
        developerCommits: commits.value,
        developerJiraIssues: jiraIssues.value,
        developerCachedTimeMode: timeMode.value,
        developerCachedQuickDays: quickDays.value,
        developerCachedCustomStartDate: customStartDate.value,
        developerCachedCustomEndDate: customEndDate.value,
        developerSelectedRepos: [...selectedRepos.value]
      })
    }
  } finally {
    isGeneratingProgress.value = false
  }
}

// 强制刷新趋势视图（从 TrendPreview 调用）
const forceRefreshTrend = async () => {
  // 检查配置是否完整
  if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
    setMessage(t('configIncomplete'), 'error')
    return
  }
  
  isGeneratingTrend.value = true
  
  try {
    await generateProgress()
    
    // 刷新成功后，切换视图并更新缓存
    showTechnicalPreview.value = false
    showReleaseNotePreview.value = false
    showTrendPreview.value = true
    
    // 保存到 storage
    chrome.storage.local.set({
      developerReportData: reportData.value,
      developerCommits: commits.value,
      developerJiraIssues: jiraIssues.value,
      developerCachedTimeMode: timeMode.value,
      developerCachedQuickDays: quickDays.value,
      developerCachedCustomStartDate: customStartDate.value,
      developerCachedCustomEndDate: customEndDate.value,
      developerSelectedRepos: [...selectedRepos.value]
    })
  } catch (error) {
    console.error('Force refresh trend failed:', error)
    // 即使出错，如果有部分数据也保存缓存
    if (reportData.value) {
      chrome.storage.local.set({
        developerReportData: reportData.value,
        developerCommits: commits.value,
        developerJiraIssues: jiraIssues.value,
        developerCachedTimeMode: timeMode.value,
        developerCachedQuickDays: quickDays.value,
        developerCachedCustomStartDate: customStartDate.value,
        developerCachedCustomEndDate: customEndDate.value,
        developerSelectedRepos: [...selectedRepos.value]
      })
    }
  } finally {
    isGeneratingTrend.value = false
  }
}

const onViewTrend = () => {
  updateLastSearchConditions()
  // 检查配置是否完整（仿照 ProductReport.vue）
  if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
    setMessage(t('configIncomplete'), 'error'
    )
    return
  }
  // 检查缓存的数据是否匹配当前的所有搜索条件
  chrome.storage.local.get([
    'developerReportData',
    'developerCommits',
    'developerJiraIssues',
    'developerCachedTimeMode',
    'developerCachedQuickDays',
    'developerCachedCustomStartDate',
    'developerCachedCustomEndDate',
    'developerSelectedRepos'
  ], (result) => {
    // 统一缓存数据类型
    const cachedCommits = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {})
    const cachedJiraIssues = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {})
    // 统一搜索条件类型（日期转字符串）
    function toDateString(val: any) {
      if (typeof val === 'string') return val
      if (val && typeof val === 'object' && typeof val.toISOString === 'function') return val.toISOString()
      return ''
    }
    const cachedCustomStart = toDateString(result.developerCachedCustomStartDate)
    const cachedCustomEnd = toDateString(result.developerCachedCustomEndDate)
    const currentCustomStart = toDateString(customStartDate.value)
    const currentCustomEnd = toDateString(customEndDate.value)
    const hasData = result.developerReportData && cachedCommits.length > 0 && cachedJiraIssues.length > 0
    const isSameTimeMode = result.developerCachedTimeMode === timeMode.value
    const isSameQuickDays = result.developerCachedQuickDays === quickDays.value
    const isSameCustomStart = cachedCustomStart === currentCustomStart
    const isSameCustomEnd = cachedCustomEnd === currentCustomEnd
    const isSameRepos = Array.isArray(result.developerSelectedRepos) && JSON.stringify(result.developerSelectedRepos.sort()) === JSON.stringify([...selectedRepos.value].sort())
    const allConditionsSame = isSameTimeMode && isSameQuickDays && isSameCustomStart && isSameCustomEnd && isSameRepos
    // 如果有数据且所有条件相同，直接切换显示
    if (hasData && allConditionsSame) {
      // 恢复数据，但使用当前时间范围（而不是缓存中的旧时间范围）
      const currentTimeRange = getDateRange()
      const safeReportData = {
        ...result.developerReportData,
        commits: Array.isArray(result.developerReportData?.commits) ? result.developerReportData.commits : Object.values(result.developerReportData.commits || {}),
        jiraIssues: Array.isArray(result.developerReportData?.jiraIssues) ? result.developerReportData.jiraIssues : Object.values(result.developerReportData.jiraIssues || {}),
        timeRange: currentTimeRange  // 使用当前计算的时间范围
      }
      reportData.value = safeReportData
      commits.value = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {})
      jiraIssues.value = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {})
      
      // 更新缓存中的时间范围，确保下次读取时是最新的
      chrome.storage.local.set({
        developerReportData: safeReportData  // 使用更新后的数据（包含新的 timeRange）
      })
      
      showTechnicalPreview.value = false
      showReleaseNotePreview.value = false
      showTrendPreview.value = true
      isGeneratingTrend.value = false
      return
    }
    // 搜索条件改变或没有数据时，重新生成
    isGeneratingTrend.value = true
    const finish = () => {
      showTechnicalPreview.value = false
      showReleaseNotePreview.value = false
      showTrendPreview.value = true
      isGeneratingTrend.value = false
      // 保存到 storage
      chrome.storage.local.set({
        developerReportData: reportData.value,
        developerCommits: commits.value,
        developerJiraIssues: jiraIssues.value,
        developerCachedTimeMode: timeMode.value,
        developerCachedQuickDays: quickDays.value,
        developerCachedCustomStartDate: customStartDate.value,
        developerCachedCustomEndDate: customEndDate.value,
        developerSelectedRepos: [...selectedRepos.value]
      })
    }
    generateProgress().then(finish).catch(() => { isGeneratingTrend.value = false })
  })
}

// AI Summary 按钮处理 - 等 LLM 集成完成后使用
const onViewAISummary = async () => {
  // 检查订阅状态
  if (!hasSubscription.value) {
    showUpgradeDialog.value = true
    return
  }
  // 检查配置是否完整
  if (!githubConfig.value.token || !jiraConfig.value.domain || !jiraConfig.value.email || !jiraConfig.value.apiToken) {
    setMessage(t('configIncomplete'), 'error')
    return
  }
  // 检查缓存的数据是否匹配当前的所有搜索条件
  chrome.storage.local.get([
    'developerReportData',
    'developerCommits',
    'developerJiraIssues',
    'developerCachedTimeMode',
    'developerCachedQuickDays',
    'developerCachedCustomStartDate',
    'developerCachedCustomEndDate',
    'developerSelectedRepos'
  ], async (result) => {
    const hasData = result.developerReportData && result.developerCommits && result.developerJiraIssues &&
      result.developerCommits.length > 0 && result.developerJiraIssues.length > 0
    const isSameTimeMode = result.developerCachedTimeMode === timeMode.value
    const isSameQuickDays = result.developerCachedQuickDays === quickDays.value
    const isSameCustomStart = result.developerCachedCustomStartDate === customStartDate.value
    const isSameCustomEnd = result.developerCachedCustomEndDate === customEndDate.value
    const isSameRepos = Array.isArray(result.developerSelectedRepos) &&
      JSON.stringify(result.developerSelectedRepos.sort()) === JSON.stringify([...selectedRepos.value].sort())
    const allConditionsSame = isSameTimeMode && isSameQuickDays && isSameCustomStart && isSameCustomEnd && isSameRepos
    isGeneratingAISummary.value = true
    const finish = () => {
      showTechnicalPreview.value = false
      showReleaseNotePreview.value = false
      showTrendPreview.value = false
      showAISummaryPreview.value = true
      isGeneratingAISummary.value = false
      // 保存到 storage
      chrome.storage.local.set({
        developerReportData: reportData.value,
        developerCommits: commits.value,
        developerJiraIssues: jiraIssues.value,
        developerCachedTimeMode: timeMode.value,
        developerCachedQuickDays: quickDays.value,
        developerCachedCustomStartDate: customStartDate.value,
        developerCachedCustomEndDate: customEndDate.value,
        developerSelectedRepos: [...selectedRepos.value]
      })
    }
    try {
      if (hasData && allConditionsSame) {
        // 恢复数据，确保类型安全
        let safeTimeRange = result.developerReportData.timeRange
        if (safeTimeRange) {
          safeTimeRange = {
            startDate: typeof safeTimeRange.startDate === 'string' ? new Date(safeTimeRange.startDate) : safeTimeRange.startDate,
            endDate: typeof safeTimeRange.endDate === 'string' ? new Date(safeTimeRange.endDate) : safeTimeRange.endDate
          }
        }
        const safeReportData = {
          ...result.developerReportData,
          commits: Array.isArray(result.developerReportData?.commits) ? result.developerReportData.commits : Object.values(result.developerReportData.commits || {}),
          jiraIssues: Array.isArray(result.developerReportData?.jiraIssues) ? result.developerReportData.jiraIssues : Object.values(result.developerReportData.jiraIssues || {}),
          timeRange: safeTimeRange
        }
        reportData.value = safeReportData
        commits.value = Array.isArray(result.developerCommits) ? result.developerCommits : Object.values(result.developerCommits || {})
        jiraIssues.value = Array.isArray(result.developerJiraIssues) ? result.developerJiraIssues : Object.values(result.developerJiraIssues || {})
        await callLLMAPI()
        finish()
        return
      }
      // 搜索条件改变或没有数据时，重新生成
      await generateProgress()
      await callLLMAPI()
      finish()
    } catch (error) {
      isGeneratingAISummary.value = false
      setMessage(t('aiSummaryFailed'), 'error')
    }
  })
}

// 升级到订阅版
const upgradeToSubscription = () => {
  showUpgradeDialog.value = false
  // TODO: 跳转到订阅页面或打开订阅流程
  window.alert(t('subscriptionPageComing'))
}

// 调用 LLM API 生成 AI Summary - 等 LLM 集成完成后实现
const callLLMAPI = async () => {
  // TODO: 实现 LLM API 调用
  // 1. 准备数据：reportData.value (commits, jiraIssues, timeRange)
  // 2. 构建 prompt
  // 3. 调用 LLM API (OpenAI/Claude/本地模型)
  // 4. 解析响应并设置 aiSummaryContent.value
  
  // 示例结构：
  // const prompt = buildPrompt(reportData.value)
  // const response = await fetch('YOUR_LLM_API_ENDPOINT', {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ prompt })
  // })
  // const data = await response.json()
  // aiSummaryContent.value = data.summary
  
  // 临时占位
  aiSummaryContent.value = '<p>AI Summary will be generated here...</p>'
}

// 设置消息
const setMessage = (msg: string, type: 'success' | 'error' | 'info') => {
  message.value = msg
  messageType.value = type

  // 自动清除成功消息
  if (type === 'success') {
    setTimeout(() => {
      message.value = ''
    }, 5000)
  }
}

// 打开 Jira 工单
const openJiraIssue = (issueKey: string) => {
  const url = getJiraIssueUrl(issueKey)
  window.open(url, '_blank')
}

// 切换折叠状态并自动定位到对应列表
const toggleSection = async (section: keyof typeof expandedSections.value) => {
  expandedSections.value[section] = !expandedSections.value[section]
  await nextTick()
  if (expandedSections.value[section]) {
    let targetRef: HTMLElement | null = null
    if (section === 'unmatched') targetRef = unmatchedSection.value
    if (section === 'jiraIssues') targetRef = jiraSection.value
    if (section === 'matching') targetRef = matchingSection.value
    if (targetRef) {
      targetRef.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }
}

// 获取总体统计
const getTotalStats = () => {
  const commitsCount = reportData.value?.commits?.length || 0
  const issuesCount = reportData.value?.jiraIssues?.length || 0
  return `${commitsCount + issuesCount}`
}

// 获取匹配的提交数量
const getMatchedCommitsCount = () => {
  if (!reportData.value?.commits) return 0
  return reportData.value.commits.filter(commit =>
    commit.relatedIssues && commit.relatedIssues.length > 0
  ).length
}

// 获取匹配成功率
const getMatchSuccessRate = () => {
  if (!reportData.value?.commits || reportData.value.commits.length === 0) return 0
  const matchedCount = getMatchedCommitsCount()
  return Math.round((matchedCount / reportData.value.commits.length) * 100)
}

// 格式化报告时间范围
const formatReportTimeRange = () => {
  if (!reportData.value?.timeRange) return '未设置'



  const { startDate, endDate } = reportData.value.timeRange
  return `${startDate.toLocaleDateString('zh-CN')} - ${endDate.toLocaleDateString('zh-CN')}`
}

// 获取未匹配的提交
const getUnmatchedCommits = () => {
  if (!reportData.value?.commits) return []
  return reportData.value.commits.filter(commit =>
    !commit.relatedIssues || commit.relatedIssues.length === 0
  )
}

// 获取未匹配提交数量
const getUnmatchedCommitsCount = () => {
  return getUnmatchedCommits().length

}

// 渲染Markdown预览
const renderMarkdownPreview = () => {
  const markdown = generateMarkdownReleaseNotes()
  return markdown
    .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold mb-4 text-gray-900">$1</h1>')
    .replace(/^## (.*$)/gim, '<h2 class="text-lg font-semibold mb-3 text-gray-800">$1</h2>')
    .replace(/^### (.*$)/gim, '<h3 class="text-base font-medium mb-2 text-gray-700">$1</h3>')
    .replace(/^\- (.*$)/gim, '<li class="ml-4 text-gray-700">$1</li>')
    .replace(/\*\*(.*)\*\*/gim, '<strong class="font-semibold">$1</strong>')
    .replace(/\n\n/gim, '</p><p class="mb-2">')
    .replace(/\n/gim, '<br>')
    .replace(/^(?!<[hlu]|<\/[hlu])/gim, '<p class="mb-2">')
    .replace(/(?!<\/[hlu]>)$/gim, '</p>')
}

// 生成Markdown发布说明
const generateMarkdownReleaseNotes = () => {
  const now = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).replace(/\//g, '/')

  let content = `Description\n`
  content += `Master Issue for plan team 1 ${now} Release\n\n`

  content += `Issue List\n\n`

  // Simple header row
  content += `Type\nKey\nSummary\nAssignee\nStatus\nParent\n`

  if (reportData.value?.jiraIssues && reportData.value.jiraIssues.length > 0) {
    reportData.value.jiraIssues.forEach(issue => {
      const assignee = issue.assignee || ''
      const issueType = issue.type || 'Story'
      const status = issue.status

      // Determine parent based on issue content
      let parent = ''
      const summary = issue.summary.toLowerCase()
      if (summary.includes('cms') || summary.includes('drug')) {
        parent = 'CMS 2026 Rules'
      } else if (summary.includes('ifp') || summary.includes('subsidy')) {
        parent = 'IFP Sales Script'
      } else if (summary.includes('log') || summary.includes('redaction')) {
        parent = 'Application Log Desensitization'
      }

      content += `${issueType}\n`
      content += `${issue.key}\n`
      content += `${issue.summary}\n`
      if (status === 'Closed' || status === 'Done') {
        content += `\n+Verified on QA Folder\n`
      }
      content += `${assignee}\n`
      content += `${status}\n`
      content += `${parent}\n`
    })
  }

  content += `\n`

  // Sync information
  const syncTime = Math.floor(Math.random() * 30) + 1
  content += `Synced ${syncTime} minutes ago\n`
  content += `•\n`
  content += `${reportData.value?.jiraIssues?.length || 0} items\n`

  content += `Release Projects\n\n`

  // Group and display projects exactly like the format
  const cmsIssues = reportData.value?.jiraIssues?.filter(issue =>
    issue.summary.toLowerCase().includes('cms') ||
    issue.summary.toLowerCase().includes('drug') ||
    issue.summary.toLowerCase().includes('quote')
  ) || []

  const ifpIssues = reportData.value?.jiraIssues?.filter(issue =>
    issue.summary.toLowerCase().includes('ifp') ||
    issue.summary.toLowerCase().includes('subsidy')
  ) || []

  const logIssues = reportData.value?.jiraIssues?.filter(issue =>
    issue.summary.toLowerCase().includes('log') ||
    issue.summary.toLowerCase().includes('redaction')
  ) || []

  if (cmsIssues.length > 0) {
    content += `[MA] CMS 2026 Rule\n\n`
    content += `Drug Cost Calculation Logic Update and related quote/plan/drug cost integration -  \n`
    content += `${cmsIssues.length} Issues\n\n`
  }

  if (ifpIssues.length > 0) {
    content += `[E&I] IFP Sales Script\n\n`
    content += `ACA subsidy calculator API enhancement to support top income calculation `
    content += `${ifpIssues[0].key}: ${ifpIssues[0].summary}\n`
    content += `${ifpIssues[0].status}\n`
    content += ` \n\n`
  }

  if (logIssues.length > 0) {
    content += `[Engineer] Application Log Desensitization\n\n`
    content += `Integrate the Common Log Redaction Tool into our components `
    content += `${logIssues[0].key}: ${logIssues[0].summary}\n`
    content += `${logIssues[0].status}\n`
    content += ` \n\n`
  }

  content += `Release Component\n\n`

  // Use repository names or create generic service names
  if (reportData.value?.repositories && reportData.value.repositories.length > 0) {
    reportData.value.repositories.forEach(repo => {
      // Convert repo names to service names
      let serviceName = repo
      serviceName = repo.split('/').pop() || repo // 只保留仓库名
      content += `${serviceName}\n\n`
    })
  } else {
    // Default services if no repositories
    // 无仓库时不输出 fallback 服务名
  }

  content += `Release Dependency\n\n`
  content += `N/A \n\n`

  content += `Release Sequence\n\n`
  content += `N/A\n\n`

  return content
}

// 切换仓库选择状态
// 监听GitHub配置变化并自动保存
watch(githubConfig, async (newConfig, oldConfig) => {
  // 只有当配置真正改变时才保存（避免初始化时的保存）
  if (oldConfig && (
    newConfig.token !== oldConfig.token ||
    newConfig.owner !== oldConfig.owner ||
    newConfig.repo !== oldConfig.repo
  )) {

    await saveGitHubConfig()
  }
}, { deep: true })

// 视图切换（保留时间范围和仓库配置）
function switchToView(view: 'developer' | 'product') {
  // 保存当前视图模式
  chrome.storage.local.set({ viewMode: view === 'developer' ? 'developer' : 'product' })
  
  // 切换页面（时间范围和仓库配置已在各自的 storage key 中保存）
  const targetUrl = view === 'developer' 
    ? chrome.runtime.getURL('report.html')
    : chrome.runtime.getURL('product-report.html')
  window.location.href = targetUrl
}

// 初始化
onMounted(async () => {
  await loadGitHubConfig()
  await loadJiraConfig()
  
  // 加载订阅状态
  chrome.storage.local.get(['subscription'], (result) => {
    hasSubscription.value = result.subscription?.active || false
  })
  
  // 加载时间范围配置
  chrome.storage.local.get(['dateMode', 'quickDays', 'customStartDate', 'customEndDate'], (result) => {
    if (result.dateMode) {
      timeMode.value = result.dateMode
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

  // 加载仓库数据
  const success = await loadRepositoriesFromStorage()
  if (success) {

  } else if (repoError.value) {
    setRepoMessage(repoError.value, 'error')
  }
})

// 监听时间范围配置变化，自动保存到 storage
watch([timeMode, quickDays, customStartDate, customEndDate], () => {
  chrome.storage.local.set({
    dateMode: timeMode.value,
    quickDays: quickDays.value,
    customStartDate: customStartDate.value,
    customEndDate: customEndDate.value
  })
})

// 独立缓存相关
const DEVELOPER_CACHE_KEYS = [
  'developerReportRepo',
  'developerReportFilterMode',
  'developerReportFixVersion',
  'developerReportTimeMode',
  'developerReportQuickDays',
  'developerReportCustomStartDate',
  'developerReportCustomEndDate'
]

// 加载独立缓存
function loadDeveloperCache() {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(DEVELOPER_CACHE_KEYS, result => {
      if (result.developerReportRepo) selectedRepos.value = Array.isArray(result.developerReportRepo) ? result.developerReportRepo : [result.developerReportRepo]
      if (result.developerReportFilterMode) filterMode.value = result.developerReportFilterMode
      if (result.developerReportFixVersion) fixVersion.value = result.developerReportFixVersion
      if (result.developerReportTimeMode) timeMode.value = result.developerReportTimeMode
      if (result.developerReportQuickDays) quickDays.value = result.developerReportQuickDays
      if (result.developerReportCustomStartDate) customStartDate.value = result.developerReportCustomStartDate
      if (result.developerReportCustomEndDate) customEndDate.value = result.developerReportCustomEndDate
    })
  }
}

// 保存独立缓存
function saveDeveloperCache() {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.set({
      developerReportRepo: selectedRepos.value,
      developerReportFilterMode: filterMode.value,
      developerReportFixVersion: fixVersion.value,
      developerReportTimeMode: timeMode.value,
      developerReportQuickDays: quickDays.value,
      developerReportCustomStartDate: customStartDate.value,
      developerReportCustomEndDate: customEndDate.value
    })
  }
}

onMounted(() => {
  loadDeveloperCache()
  // 恢复所有预览状态和数据
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get([
      'developerShowTechnicalPreview',
      'developerShowReleaseNotePreview',
      'developerShowTrendPreview',
      'developerReportData',
      'developerReportCommits',
      'developerReportJiraIssues'
    ], result => {
      // console.log('[DEBUG] 页面加载时缓存 developerReportData:', result.developerReportData)
      // 先恢复数据，保证类型安全
      if (result.developerReportData) {
        // 保证时间区间为 Date 类型
        let safeTimeRange = result.developerReportData.timeRange
        if (safeTimeRange) {
          safeTimeRange = {
            startDate: typeof safeTimeRange.startDate === 'string' ? new Date(safeTimeRange.startDate) : (safeTimeRange.startDate instanceof Date ? safeTimeRange.startDate : new Date()),
            endDate: typeof safeTimeRange.endDate === 'string' ? new Date(safeTimeRange.endDate) : (safeTimeRange.endDate instanceof Date ? safeTimeRange.endDate : new Date())
          }
        } else {
          safeTimeRange = { startDate: new Date(), endDate: new Date() }
        }
        // 保证 generatedAt 为 Date 类型
        let safeGeneratedAt = result.developerReportData.generatedAt
        if (typeof safeGeneratedAt === 'string') {
          safeGeneratedAt = new Date(safeGeneratedAt)
        } else if (!(safeGeneratedAt instanceof Date)) {
          safeGeneratedAt = new Date()
        }
        // 保证 commits/jiraIssues/repositories 为数组
        const safeCommits = Array.isArray(result.developerReportData.commits)
          ? result.developerReportData.commits
          : Object.values(result.developerReportData.commits || {})
        const safeJiraIssues = Array.isArray(result.developerReportData.jiraIssues)
          ? result.developerReportData.jiraIssues
          : Object.values(result.developerReportData.jiraIssues || {})
        const safeRepositories = Array.isArray(result.developerReportData.repositories)
          ? result.developerReportData.repositories
          : Object.values(result.developerReportData.repositories || {})
        const safeReportData = {
          ...result.developerReportData,
          commits: safeCommits,
          jiraIssues: safeJiraIssues,
          repositories: safeRepositories,
          timeRange: safeTimeRange,
          generatedAt: safeGeneratedAt
        }
        reportData.value = safeReportData
      } else {
        // 初始化为完整结构，避免 null 和类型错误
        reportData.value = {
          commits: [],
          jiraIssues: [],
          generatedAt: new Date(),
          timeRange: { startDate: new Date(), endDate: new Date() },
          repositories: []
        }
      }
      if (Array.isArray(result.developerReportCommits)) {
        reportData.value!.commits = result.developerReportCommits
      }
      if (Array.isArray(result.developerReportJiraIssues)) {
        reportData.value!.jiraIssues = result.developerReportJiraIssues
      }
      // 保证 reportData.value.repositories 始终为数组（onMounted 恢复缓存时也兜底）
      if (reportData.value && reportData.value.repositories && !Array.isArray(reportData.value.repositories)) {
        reportData.value.repositories = Object.values(reportData.value.repositories)
      }
      // 再恢复预览状态
      if (typeof result.developerShowTechnicalPreview === 'boolean') {
        showTechnicalPreview.value = result.developerShowTechnicalPreview
      }
      if (typeof result.developerShowReleaseNotePreview === 'boolean') {
        showReleaseNotePreview.value = result.developerShowReleaseNotePreview
      }
      if (typeof result.developerShowTrendPreview === 'boolean') {
        showTrendPreview.value = result.developerShowTrendPreview
      }
    })
  }
})

watch([
  selectedRepos,
  filterMode,
  fixVersion,
  timeMode,
  quickDays,
  customStartDate,
  customEndDate
], saveDeveloperCache, { deep: true })

// 统计列表 ref 注册
defineExpose({
  unmatchedSection,
  jiraSection,
  matchingSection,
  isGeneratingProgress,
  isGeneratingReport,
  onViewTrend,
  generateProgress,
  selectedRepos,
  t,
  reportData,
  progressData,
  showTechnicalPreview,
  showReleaseNotePreview
})

// 仓库展示时强制转为数组后 join，彻底防止 join 报错
const displayRepositories = Array.isArray(reportData.value?.repositories)
  ? reportData.value.repositories
  : Object.values(reportData.value?.repositories || {})
</script>