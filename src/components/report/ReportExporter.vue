<template>
  <div class="bg-white rounded-lg shadow-sm">
    <div class="p-6 border-b border-gray-200">
      <div class="flex items-center justify-between">
        <h3 class="text-lg font-semibold text-gray-900">📥 导出报告</h3>
        <div class="flex items-center gap-2">
          <button
            @click="showPreview = !showPreview"
            class="inline-flex items-center px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
          >
            <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
            </svg>
            {{ showPreview ? '隐藏预览' : '预览内容' }}
          </button>
          <span class="text-sm text-gray-500">
            {{ commits.length }} commits, {{ jiraIssues.length }} issues
          </span>
        </div>
      </div>
    </div>

    <div class="p-6 space-y-6">
      <!-- 预览内容 -->
      <div v-if="showPreview" class="bg-gray-50 rounded-lg p-4 border-2 border-dashed border-gray-300">
        <div class="flex items-center justify-between mb-4">
          <h4 class="font-medium text-gray-900 flex items-center gap-2">
            <svg class="w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path>
            </svg>
            内容预览
          </h4>
          <div class="flex gap-2">
            <button
              v-for="format in previewFormats"
              :key="format.key"
              @click="selectedPreviewFormat = format.key"
              :class="[
                'px-3 py-1 text-xs font-medium rounded-full transition-colors',
                selectedPreviewFormat === format.key
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              ]"
            >
              {{ format.label }}
            </button>
          </div>
        </div>
        
        <div class="bg-white rounded-lg p-4 max-h-96 overflow-auto border shadow-inner">
          <!-- JSON 预览 -->
          <div v-if="selectedPreviewFormat === 'json'" class="relative">
            <div class="absolute top-2 right-2">
              <button 
                @click="copyPreviewContent('json')"
                class="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                title="复制内容"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                </svg>
              </button>
            </div>
            <pre class="text-sm text-gray-800 whitespace-pre-wrap font-mono bg-gray-50 p-3 rounded">{{ JSON.stringify(generatePreviewData(), null, 2) }}</pre>
          </div>
          
          <!-- Markdown 预览 -->
          <div v-else-if="selectedPreviewFormat === 'markdown'" class="space-y-4 relative">
            <div class="absolute top-2 right-2">
              <button 
                @click="copyPreviewContent('markdown')"
                class="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                title="复制内容"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                </svg>
              </button>
            </div>
            <div v-html="renderMarkdown(generateMarkdownPreview())" class="prose prose-sm max-w-none"></div>
          </div>
          
          <!-- HTML 预览 -->
          <div v-else-if="selectedPreviewFormat === 'html'" class="relative">
            <div class="absolute top-2 right-2 z-10">
              <button 
                @click="copyPreviewContent('html')"
                class="p-1 text-gray-400 hover:text-blue-600 transition-colors bg-white rounded shadow"
                title="复制内容"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                </svg>
              </button>
            </div>
            <div v-html="generateHTMLPreview()" class="text-sm"></div>
          </div>
          
          <!-- CSV 预览 -->
          <div v-else-if="selectedPreviewFormat === 'csv'" class="relative">
            <div class="absolute top-2 right-2 z-10">
              <button 
                @click="copyPreviewContent('csv')"
                class="p-1 text-gray-400 hover:text-blue-600 transition-colors bg-white rounded shadow"
                title="复制内容"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path>
                </svg>
              </button>
            </div>
            <div class="overflow-x-auto">
              <table class="min-w-full text-sm">
                <thead class="bg-gray-50">
                  <tr>
                    <th class="px-3 py-2 text-left font-medium text-gray-700 border-b">Type</th>
                    <th class="px-3 py-2 text-left font-medium text-gray-700 border-b">Key</th>
                    <th class="px-3 py-2 text-left font-medium text-gray-700 border-b">Summary</th>
                    <th class="px-3 py-2 text-left font-medium text-gray-700 border-b">Status</th>
                    <th class="px-3 py-2 text-left font-medium text-gray-700 border-b">Author</th>
                    <th class="px-3 py-2 text-left font-medium text-gray-700 border-b">Date</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-gray-200">
                  <tr v-for="(row, index) in generateCSVPreviewData()" :key="index" class="hover:bg-gray-50">
                    <td class="px-3 py-2 text-gray-900 font-medium">{{ row.type }}</td>
                    <td class="px-3 py-2 text-blue-600 font-medium">{{ row.key || '-' }}</td>
                    <td class="px-3 py-2 text-gray-800 max-w-xs">
                      <div class="truncate" :title="row.summary">{{ row.summary || '-' }}</div>
                    </td>
                    <td class="px-3 py-2">
                      <span v-if="row.status" :class="getStatusClass(row.status)" class="px-2 py-0.5 rounded-full text-xs font-medium">
                        {{ row.status }}
                      </span>
                      <span v-else class="text-gray-400">-</span>
                    </td>
                    <td class="px-3 py-2 text-gray-600">{{ row.author || '-' }}</td>
                    <td class="px-3 py-2 text-gray-500 text-xs">{{ row.date || '-' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            
            <div v-if="(props.commits.length > 3 || props.jiraIssues.length > 3)" class="mt-3 p-2 bg-yellow-50 rounded border border-yellow-200">
              <p class="text-xs text-yellow-800">
                💡 预览仅显示前几行数据，完整导出将包含所有 {{ props.commits.length }} 个提交和 {{ props.jiraIssues.length }} 个工单
              </p>
            </div>
          </div>
        </div>
        
        <div class="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <div class="flex items-start gap-2">
            <svg class="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <div>
              <p class="text-sm font-medium text-blue-900">预览说明</p>
              <p class="text-sm text-blue-700 mt-1">
                这是根据当前设置生成的内容预览。实际导出的文件会包含完整数据。
                您可以调整下方的导出设置来改变输出内容。
              </p>
            </div>
          </div>
        </div>
      </div>

      <!-- 导出选项 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- JSON导出 -->
        <div class="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <svg class="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M5 3a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V5a2 2 0 00-2-2H5zm0 2h14v14H5V5z"/>
                <path d="M7 7h10v2H7V7zm0 4h10v2H7v-2zm0 4h7v2H7v-2z"/>
              </svg>
              <h4 class="font-medium text-blue-900">JSON 数据</h4>
            </div>
            <span class="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full">结构化</span>
          </div>
          <p class="text-sm text-blue-700 mb-3">完整的结构化数据，包含所有匹配信息和元数据</p>
          <button
            @click="exportAsJSON"
            :disabled="isExporting"
            class="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors"
          >
            {{ isExporting ? '导出中...' : '导出 JSON' }}
          </button>
        </div>

        <!-- Excel导出 -->
        <div class="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <svg class="w-5 h-5 text-green-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z"/>
                <path d="M14 2v6h6M16 13a2 2 0 11-4 0 2 2 0 014 0zM12 18.5V17a1 1 0 011-1h3a1 1 0 011 1v1.5"/>
              </svg>
              <h4 class="font-medium text-green-900">Excel 表格</h4>
            </div>
            <span class="text-xs bg-green-100 text-green-800 px-2 py-1 rounded-full">表格</span>
          </div>
          <p class="text-sm text-green-700 mb-3">Excel格式，便于数据分析和进一步处理</p>
          <button
            @click="exportAsExcel"
            :disabled="isExporting"
            class="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors"
          >
            {{ isExporting ? '导出中...' : '导出 Excel' }}
          </button>
        </div>

        <!-- PDF导出 -->
        <div class="bg-gradient-to-r from-red-50 to-pink-50 rounded-lg p-4 border border-red-200">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <svg class="w-5 h-5 text-red-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z"/>
                <path d="M14 2v6h6M10 12v6M14 18h-8M10 12L7 9l3-3"/>
              </svg>
              <h4 class="font-medium text-red-900">PDF 文档</h4>
            </div>
            <span class="text-xs bg-red-100 text-red-800 px-2 py-1 rounded-full">文档</span>
          </div>
          <p class="text-sm text-red-700 mb-3">格式化的发布说明文档，便于分享和归档</p>
          <button
            @click="exportAsPDF"
            :disabled="isExporting"
            class="w-full bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors"
          >
            {{ isExporting ? '导出中...' : '导出 PDF' }}
          </button>
        </div>

        <!-- Markdown导出 -->
        <div class="bg-gradient-to-r from-purple-50 to-violet-50 rounded-lg p-4 border border-purple-200">
          <div class="flex items-center justify-between mb-3">
            <div class="flex items-center gap-2">
              <svg class="w-5 h-5 text-purple-600" fill="currentColor" viewBox="0 0 24 24">
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z"/>
                <path d="M14 2v6h6M9 13l2 2 4-4"/>
              </svg>
              <h4 class="font-medium text-purple-900">Markdown</h4>
            </div>
            <span class="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded-full">标记</span>
          </div>
          <p class="text-sm text-purple-700 mb-3">Markdown格式，适用于GitHub、文档站点等</p>
          <button
            @click="exportAsMarkdown"
            :disabled="isExporting"
            class="w-full bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-2 px-4 rounded-lg transition-colors"
          >
            {{ isExporting ? '导出中...' : '导出 Markdown' }}
          </button>
        </div>
      </div>

      <!-- 导出设置 -->
      <div class="bg-gray-50 rounded-lg p-4">
        <h4 class="font-medium text-gray-900 mb-3 flex items-center gap-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 100 4m0-4v2m0-6V4"></path>
          </svg>
          导出设置
        </h4>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label class="flex items-center gap-2">
            <input 
              type="checkbox" 
              v-model="exportSettings.includeCommitDetails"
              class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            >
            <span class="text-sm text-gray-700">包含提交详情</span>
          </label>
          <label class="flex items-center gap-2">
            <input 
              type="checkbox" 
              v-model="exportSettings.includeMatchingInfo"
              class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            >
            <span class="text-sm text-gray-700">包含匹配信息</span>
          </label>
          <label class="flex items-center gap-2">
            <input 
              type="checkbox" 
              v-model="exportSettings.groupByIssue"
              class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            >
            <span class="text-sm text-gray-700">按工单分组</span>
          </label>
          <label class="flex items-center gap-2">
            <input 
              type="checkbox" 
              v-model="exportSettings.includeTimestamp"
              class="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            >
            <span class="text-sm text-gray-700">包含时间戳</span>
          </label>
        </div>
      </div>

      <!-- 最近导出记录 -->
      <div v-if="recentExports.length > 0" class="border-t pt-6">
        <h4 class="font-medium text-gray-900 mb-3 flex items-center gap-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
          </svg>
          最近导出
        </h4>
        <div class="space-y-2">
          <div 
            v-for="export_ in recentExports.slice(0, 3)" 
            :key="export_.id"
            class="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
          >
            <div class="flex items-center gap-3">
              <div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <svg class="w-4 h-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clip-rule="evenodd"></path>
                </svg>
              </div>
              <div>
                <p class="text-sm font-medium text-gray-900">{{ export_.filename }}</p>
                <p class="text-xs text-gray-500">{{ formatDate(export_.timestamp) }}</p>
              </div>
            </div>
            <div class="flex items-center gap-2">
              <span class="text-xs text-gray-500">{{ export_.format.toUpperCase() }}</span>
              <button 
                @click="downloadExport(export_)"
                class="text-blue-600 hover:text-blue-800 text-sm"
              >
                重新下载
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue'
import type { GitHubCommit, JiraIssue } from '../../types/report'

interface Props {
  commits: GitHubCommit[]
  jiraIssues: JiraIssue[]
}

interface ExportRecord {
  id: string
  filename: string
  format: string
  timestamp: Date
  data: any
}

const props = defineProps<Props>()

const isExporting = ref(false)
const recentExports = ref<ExportRecord[]>([])
const showPreview = ref(false)
const selectedPreviewFormat = ref('markdown')

const previewFormats = [
  { key: 'markdown', label: 'Markdown' },
  { key: 'json', label: 'JSON' },
  { key: 'html', label: 'HTML' },
  { key: 'csv', label: 'CSV' }
]

const exportSettings = reactive({
  includeCommitDetails: true,
  includeMatchingInfo: true,
  groupByIssue: false,
  includeTimestamp: true
})

const exportAsJSON = async () => {
  isExporting.value = true
  try {
    const data = {
      metadata: {
        exportedAt: new Date().toISOString(),
        totalCommits: props.commits.length,
        totalIssues: props.jiraIssues.length,
        settings: exportSettings
      },
      commits: exportSettings.includeCommitDetails ? props.commits : props.commits.map(c => ({
        sha: c.sha,
        message: c.message,
        author: c.author.name,
        date: c.author.date
      })),
      jiraIssues: props.jiraIssues,
      matchingInfo: exportSettings.includeMatchingInfo ? generateMatchingInfo() : undefined
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    downloadFile(blob, `report-${formatFilename()}.json`, 'json', data)
  } finally {
    isExporting.value = false
  }
}

const exportAsExcel = async () => {
  isExporting.value = true
  try {
    // 简化的CSV导出（实际项目中应使用专门的Excel库）
    let csv = 'Type,Key,Summary,Status,Author,Date,Message,SHA\n'
    
    // 添加Jira工单数据  
    props.jiraIssues.forEach(issue => {
      const relatedCommits = props.commits.filter(commit => 
        commit.relatedIssues?.some(relatedIssue => relatedIssue.key === issue.key)
      )
      
      if (relatedCommits.length > 0) {
        relatedCommits.forEach(commit => {
          csv += `Jira,"${issue.key}","${escapeCsv(issue.summary)}","${issue.status}","${commit.author.name}","${commit.author.date}","${escapeCsv(commit.message)}","${commit.sha}"\n`
        })
      } else {
        csv += `Jira,"${issue.key}","${escapeCsv(issue.summary)}","${issue.status}","","","",""\n`
      }
    })

    // 添加未匹配的提交
    const unmatchedCommits = props.commits.filter(commit => 
      !commit.relatedIssues || commit.relatedIssues.length === 0
    )
    unmatchedCommits.forEach(commit => {
      csv += `Commit,"","","","${commit.author.name}","${commit.author.date}","${escapeCsv(commit.message)}","${commit.sha}"\n`
    })

    const blob = new Blob([csv], { type: 'text/csv' })
    downloadFile(blob, `report-${formatFilename()}.csv`, 'excel', csv)
  } finally {
    isExporting.value = false
  }
}

const exportAsPDF = async () => {
  isExporting.value = true
  try {
    // 简化实现：生成HTML然后提示用户打印为PDF
    const html = generateHTMLReport()
    const blob = new Blob([html], { type: 'text/html' })
    downloadFile(blob, `report-${formatFilename()}.html`, 'pdf', html)
    
    // 打开新窗口供用户打印
    const printWindow = window.open()
    if (printWindow) {
      printWindow.document.write(html)
      printWindow.document.close()
      printWindow.focus()
      setTimeout(() => {
        printWindow.print()
      }, 250)
    }
  } finally {
    isExporting.value = false
  }
}

const exportAsMarkdown = async () => {
  isExporting.value = true
  try {
    const markdown = generateMarkdownReport()
    const blob = new Blob([markdown], { type: 'text/markdown' })
    downloadFile(blob, `report-${formatFilename()}.md`, 'markdown', markdown)
  } finally {
    isExporting.value = false
  }
}

const generateMatchingInfo = () => {
  return {
    exactMatches: props.commits.filter(c => 
      c.relatedIssues?.some(i => i.matchType === 'exact')
    ).length,
    fuzzyMatches: props.commits.filter(c => 
      c.relatedIssues?.some(i => i.matchType === 'fuzzy')
    ).length,
    unmatchedCommits: props.commits.filter(c => 
      !c.relatedIssues || c.relatedIssues.length === 0
    ).length
  }
}

const generateHTMLReport = () => {
  const now = new Date().toLocaleDateString('zh-CN')
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>发布报告 - ${now}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; margin: 40px; }
    .header { border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px; }
    .issue { margin: 20px 0; padding: 15px; border-left: 4px solid #3b82f6; background: #f8fafc; }
    .commit { margin: 10px 0; padding: 10px; background: #f0f9ff; border-radius: 6px; }
    .meta { color: #64748b; font-size: 14px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>发布报告 - ${now}</h1>
    <p class="meta">包含 ${props.jiraIssues.length} 个工单，${props.commits.length} 个提交</p>
  </div>
  <div class="content">
    ${props.jiraIssues.map(issue => `
      <div class="issue">
        <h3>${issue.key} - ${issue.summary}</h3>
        <p class="meta">状态: ${issue.status} | 负责人: ${issue.assignee || '未分配'}</p>
      </div>
    `).join('')}
  </div>
</body>
</html>`
}

const generateMarkdownReport = () => {
  const now = new Date().toLocaleDateString('zh-CN')
  let content = `# 发布报告 - ${now}\n\n`
  
  content += `## 概览\n\n`
  content += `- **工单数量**: ${props.jiraIssues.length}\n`
  content += `- **提交数量**: ${props.commits.length}\n`
  content += `- **导出时间**: ${new Date().toLocaleString('zh-CN')}\n\n`
  
  if (props.jiraIssues.length > 0) {
    content += `## 工单列表\n\n`
    props.jiraIssues.forEach(issue => {
      content += `### ${issue.key} - ${issue.summary}\n\n`
      content += `- **状态**: ${issue.status}\n`
      if (issue.assignee) content += `- **负责人**: ${issue.assignee}\n`
      
      const relatedCommits = props.commits.filter(commit => 
        commit.relatedIssues?.some(relatedIssue => relatedIssue.key === issue.key)
      )
      if (relatedCommits.length > 0) {
        content += `- **相关提交**:\n`
        relatedCommits.forEach(commit => {
          content += `  - [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message}\n`
        })
      }
      content += `\n`
    })
  }
  
  return content
}

const formatFilename = () => {
  const now = new Date()
  return now.toISOString().slice(0, 19).replace(/[:.]/g, '-')
}

const escapeCsv = (str: string) => {
  return str.replace(/"/g, '""')
}

const downloadFile = (blob: Blob, filename: string, format: string, data: any) => {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)

  // 记录导出历史
  recentExports.value.unshift({
    id: Date.now().toString(),
    filename,
    format,
    timestamp: new Date(),
    data
  })
  
  // 限制历史记录数量
  if (recentExports.value.length > 10) {
    recentExports.value = recentExports.value.slice(0, 10)
  }
}

const formatDate = (date: Date) => {
  return date.toLocaleString('zh-CN')
}

const downloadExport = (export_: ExportRecord) => {
  // 重新生成文件并下载
  let blob: Blob
  switch (export_.format) {
    case 'json':
      blob = new Blob([JSON.stringify(export_.data, null, 2)], { type: 'application/json' })
      break
    case 'excel':
      blob = new Blob([export_.data], { type: 'text/csv' })
      break
    case 'markdown':
      blob = new Blob([export_.data], { type: 'text/markdown' })
      break
    default:
      blob = new Blob([export_.data], { type: 'text/plain' })
  }
  
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = export_.filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// 预览功能
const generatePreviewData = () => {
  return {
    metadata: {
      exportedAt: new Date().toISOString(),
      totalCommits: props.commits.length,
      totalIssues: props.jiraIssues.length,
      settings: exportSettings
    },
    commits: exportSettings.includeCommitDetails ? props.commits.slice(0, 3) : props.commits.slice(0, 3).map(c => ({
      sha: c.sha,
      message: c.message,
      author: c.author.name,
      date: c.author.date
    })),
    jiraIssues: props.jiraIssues.slice(0, 3),
    matchingInfo: exportSettings.includeMatchingInfo ? generateMatchingInfo() : undefined,
    note: props.commits.length > 3 || props.jiraIssues.length > 3 ? '... 更多数据在完整导出中' : undefined
  }
}

const generateCSVPreviewData = () => {
  const rows: Array<{
    type: string
    key: string
    summary: string
    status: string
    author: string
    date: string
  }> = []
  
  // 添加前3个Jira工单
  props.jiraIssues.slice(0, 3).forEach(issue => {
    const relatedCommits = props.commits.filter(commit => 
      commit.relatedIssues?.some(relatedIssue => relatedIssue.key === issue.key)
    )
    
    if (relatedCommits.length > 0) {
      relatedCommits.slice(0, 1).forEach(commit => {
        rows.push({
          type: 'Jira',
          key: issue.key,
          summary: issue.summary,
          status: issue.status,
          author: commit.author.name,
          date: new Date(commit.author.date).toLocaleDateString('zh-CN')
        })
      })
    } else {
      rows.push({
        type: 'Jira',
        key: issue.key,
        summary: issue.summary,
        status: issue.status,
        author: '',
        date: ''
      })
    }
  })

  // 添加前2个未匹配的提交
  const unmatchedCommits = props.commits.filter(commit => 
    !commit.relatedIssues || commit.relatedIssues.length === 0
  ).slice(0, 2)
  
  unmatchedCommits.forEach(commit => {
    rows.push({
      type: 'Commit',
      key: '',
      summary: commit.message,
      status: '',
      author: commit.author.name,
      date: new Date(commit.author.date).toLocaleDateString('zh-CN')
    })
  })

  return rows
}

const renderMarkdown = (markdown: string) => {
  // 简单的Markdown渲染
  return markdown
    .replace(/^# (.*$)/gim, '<h1 class="text-xl font-bold mb-4">$1</h1>')
    .replace(/^## (.*$)/gim, '<h2 class="text-lg font-semibold mb-3">$1</h2>')
    .replace(/^### (.*$)/gim, '<h3 class="text-base font-medium mb-2">$1</h3>')
    .replace(/^\- (.*$)/gim, '<li class="ml-4">$1</li>')
    .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
    .replace(/\n\n/gim, '</p><p>')
    .replace(/\n/gim, '<br>')
    .replace(/^(?!<[hlu]|<\/[hlu])/gim, '<p>')
    .replace(/(?!<\/[hlu]>)$/gim, '</p>')
}

const getStatusClass = (status: string) => {
  const statusClasses: Record<string, string> = {
    'Done': 'bg-green-100 text-green-800',
    'In Progress': 'bg-blue-100 text-blue-800',
    'To Do': 'bg-gray-100 text-gray-800',
    'Ready for Testing': 'bg-yellow-100 text-yellow-800',
    'Testing': 'bg-orange-100 text-orange-800',
    'Closed': 'bg-purple-100 text-purple-800'
  }
  return statusClasses[status] || 'bg-gray-100 text-gray-800'
}

// 生成Markdown预览
const generateMarkdownPreview = () => {
  const now = new Date().toLocaleDateString('zh-CN')
  let content = `# 发布报告预览 - ${now}\n\n`
  
  content += `## 概览\n\n`
  content += `- **工单数量**: ${props.jiraIssues.length}\n`
  content += `- **提交数量**: ${props.commits.length}\n`
  content += `- **导出时间**: ${new Date().toLocaleString('zh-CN')}\n\n`
  
  if (props.jiraIssues.length > 0) {
    content += `## 工单列表 (前3个)\n\n`
    props.jiraIssues.slice(0, 3).forEach(issue => {
      content += `### ${issue.key} - ${issue.summary}\n\n`
      content += `- **状态**: ${issue.status}\n`
      if (issue.assignee) content += `- **负责人**: ${issue.assignee}\n`
      content += `\n`
    })
    
    if (props.jiraIssues.length > 3) {
      content += `*... 还有 ${props.jiraIssues.length - 3} 个工单在完整导出中*\n\n`
    }
  }
  
  return content
}

// 生成HTML预览
const generateHTMLPreview = () => {
  const now = new Date().toLocaleDateString('zh-CN')
  return `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #374151;">
  <div style="border-bottom: 2px solid #e5e7eb; padding-bottom: 16px; margin-bottom: 24px;">
    <h1 style="font-size: 24px; font-weight: bold; margin: 0;">发布报告预览 - ${now}</h1>
    <p style="color: #64748b; font-size: 14px; margin: 8px 0 0 0;">包含 ${props.jiraIssues.length} 个工单，${props.commits.length} 个提交</p>
  </div>
  <div>
    ${props.jiraIssues.slice(0, 3).map(issue => `
      <div style="margin: 16px 0; padding: 12px; border-left: 4px solid #3b82f6; background: #f8fafc; border-radius: 4px;">
        <h3 style="margin: 0 0 8px 0; font-size: 16px; font-weight: 600;">${issue.key} - ${issue.summary}</h3>
        <p style="color: #64748b; font-size: 14px; margin: 0;">状态: ${issue.status} ${issue.assignee ? `| 负责人: ${issue.assignee}` : ''}</p>
      </div>
    `).join('')}
    ${props.jiraIssues.length > 3 ? `<p style="color: #64748b; font-style: italic; text-align: center;">... 还有 ${props.jiraIssues.length - 3} 个工单在完整导出中</p>` : ''}
  </div>
</div>`
}

// 复制预览内容
const copyPreviewContent = async (format: string) => {
  let content = ''
  
  switch (format) {
    case 'json':
      content = JSON.stringify(generatePreviewData(), null, 2)
      break
    case 'markdown':
      content = generateMarkdownPreview()
      break
    case 'html':
      content = generateHTMLPreview()
      break
    case 'csv':
      content = 'Type,Key,Summary,Status,Author,Date\n'
      generateCSVPreviewData().forEach(row => {
        content += `"${row.type}","${row.key}","${row.summary}","${row.status}","${row.author}","${row.date}"\n`
      })
      break
  }
  
  try {
    await navigator.clipboard.writeText(content)
    // 简单的视觉反馈
    const event = new CustomEvent('toast', { 
      detail: { message: '预览内容已复制到剪贴板', type: 'success' } 
    })
    window.dispatchEvent(event)
  } catch (err) {
    console.error('复制失败:', err)
  }
}
</script>
