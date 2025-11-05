<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200">
    <!-- 复制成功提示 -->
    <transition name="fade">
      <div v-if="copySuccess" class="fixed top-6 left-1/2 z-50 -translate-x-1/2 px-6 py-2 bg-green-500 text-white rounded shadow-lg text-base">
        复制成功！
      </div>
    </transition>
    <div class="p-6 border-b border-gray-200">
      <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
        📋 发布说明预览
      </h3>
    </div>
    <div class="p-6">
      <!-- 格式选择器 -->
      <div class="mb-4 flex flex-wrap gap-2 items-center">
        <button
          v-for="format in previewFormats"
          :key="format.key"
          @click="selectedPreviewFormat = format.key"
          :class="[
            'px-3 py-1 text-sm rounded-md border transition-colors',
            selectedPreviewFormat === format.key
              ? 'bg-blue-500 text-white border-blue-500'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          ]"
        >
          {{ format.label }}
        </button>
        <button
          @click="selectedPreviewFormat === 'jira' ? copyJiraRichText() : copyReleaseNotes()"
          class="ml-auto px-4 py-1 text-sm bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors"
        >
          📋 复制
        </button>
        <!-- 简洁的新建JIRA按钮，带新标签页图标 -->
        <button
          @click="openJiraCreateIssue"
          class="ml-2 px-4 py-1 text-sm bg-yellow-500 text-white rounded-md hover:bg-yellow-600 transition-colors flex items-center gap-1"
        >
          <svg xmlns="http://www.w3.org/2000/svg" class="inline-block" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 3h7m0 0v7m0-7L10 14m-7 7h7a2 2 0 002-2v-7"/>
          </svg>
          新建JIRA
        </button>
        <!-- <button
          @click="handleOpenCreateIssue"
          class="ml-2 px-4 py-1 text-sm bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
        >
          ➕ 创建Issue
        </button> -->
      </div>

      <!-- 创建Issue弹窗（分步：先选项目，再动态表单） -->
      <div v-if="showCreateIssue" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-30">
        <div class="bg-white rounded-lg shadow-lg p-6 w-full max-w-md">
          <h3 class="text-lg font-semibold mb-4">创建 Jira Issue</h3>
          <form @submit.prevent="handleCreateIssue">
            <!-- 步骤1：选择项目 -->
            <div class="mb-3">
              <label class="block text-sm mb-1">项目 <span class="text-red-500">*</span></label>
              <input
                v-model="createProjectKey"
                class="w-full border rounded px-2 py-1"
                list="project-list"
                placeholder="请选择或输入项目Key"
                @change="onProjectKeyChange"
                @blur="onProjectKeyChange"
                autocomplete="off"
              />
              <datalist id="project-list">
                <option v-for="p in projectOptions" :key="p.key" :value="p.key">{{ p.name }}</option>
              </datalist>
            </div>
            <!-- 步骤2：动态表单 -->
            <div v-if="createMetaLoading">
              <div class="text-gray-500 text-center py-8">正在加载表单字段...</div>
            </div>
            <div v-else-if="createMetaError">
              <div class="text-red-500 text-center py-8">{{ createMetaError }}</div>
            </div>
            <div v-else-if="dynamicFields.length > 0">
              <div v-for="field in dynamicFields.filter(field => field.required && field.key !== 'description' && field.key !== 'project')" :key="field.key" class="mb-4">
                <label class="block text-sm font-medium text-gray-700 mb-1">
                  {{ field.name }}
                  <span v-if="field.required" class="text-red-500">*</span>
                </label>
                <template v-if="field.component === 'select'">
                  <select v-if="field.props?.multiple" 
                  multiple
                  :value="dynamicForm[field.key]"
                    @change="e => {
                      const target = e.target as HTMLSelectElement | null;
                      dynamicForm[field.key] = target ? Array.from(target.selectedOptions).map((opt: any) => opt.value) : []
                    }"
                  :class="field.props?.class || 'w-full border border-gray-300 rounded px-3 py-2'"
                  >
                  <option v-for="opt in (field.props?.options || [])" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                  <select v-else
                    :value="dynamicForm[field.key]"
                    @change="e => dynamicForm[field.key] = (e.target && (e.target as HTMLSelectElement).value) || ''"
                    :class="field.props?.class || 'w-full border border-gray-300 rounded px-3 py-2'"
                  >
                    <option v-for="opt in (field.props?.options || [])" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                  </select>
                </template>
                <template v-else>
                  <input
                    v-if="field.component === 'input'"
                    v-model="dynamicForm[field.key]"
                    v-bind="field.props"
                    class="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 transition text-gray-900 bg-white placeholder-gray-400"
                  />
                  <component
                    v-else
                    :is="field.component"
                    v-model="dynamicForm[field.key]"
                    v-bind="field.props"
                    class="w-full border border-gray-300 rounded px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-blue-400 transition text-gray-900 bg-white placeholder-gray-400"
                  />
                </template>
                <div v-if="field.description" class="text-xs text-gray-400 mt-1">{{ field.description }}</div>
                <div v-if="field.error" class="text-xs text-red-500 mt-1 font-medium">{{ field.error }}</div>
              </div>
            </div>
            <div class="flex gap-2 mt-4">
              <button type="submit" :disabled="createLoading || !createProjectKey || createMetaLoading || dynamicFields.length === 0" class="px-4 py-1 bg-blue-500 text-white rounded hover:bg-blue-600">{{ createLoading ? '创建中...' : '创建' }}</button>
              <button type="button" @click="showCreateIssue = false" class="px-4 py-1 bg-gray-300 text-gray-700 rounded hover:bg-gray-400">取消</button>
            </div>
            <div v-if="createResult" class="mt-3 text-sm text-red-500" v-html="createResult"></div>
          </form>
        </div>
      </div>

      <!-- 预览内容 -->
      <div class="border border-gray-200 rounded-lg overflow-hidden">
        <div v-if="selectedPreviewFormat === 'simple'" class="p-4 bg-gray-50 max-h-96 overflow-y-auto">
          <pre class="whitespace-pre-wrap text-sm text-gray-800">{{ generateSimpleReleaseNotes() }}</pre>
        </div>
        <div v-else-if="selectedPreviewFormat === 'markdown'" class="p-4 bg-gray-50 max-h-96 overflow-y-auto">
          <pre class="whitespace-pre-wrap text-sm text-gray-800 font-mono">{{ generateMarkdownReleaseNotes() }}</pre>
        </div>
        <div v-else-if="selectedPreviewFormat === 'html'" class="p-4 bg-white max-h-96 overflow-y-auto">
          <div v-html="generateHTMLReleaseNotes()"></div>
        </div>
        <div v-else-if="selectedPreviewFormat === 'json'" class="p-4 bg-gray-900 text-green-400 max-h-96 overflow-y-auto">
          <pre class="text-sm font-mono">{{ JSON.stringify(generateReleaseNotesData(), null, 2) }}</pre>
        </div>
        <div v-else-if="selectedPreviewFormat === 'jira'" class="p-0 bg-white max-h-96 overflow-y-auto">
          <div style="padding: 20px;" v-html="renderJiraADFAsHTML()"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">


import { reactive, ref, Ref, watch, onMounted } from 'vue'

import { useJira } from '../../composables/useJira'

function openJiraCreateIssue() {
  const domain = jiraConfig.value.domain
  if (domain) {
    // 跳转到 Jira 创建 Issue 页面，自动带上项目
    window.open(`https://${domain}`, '_blank')
  } else {
    alert('请先选择项目')
  }
}

// 定义动态表单字段类型
interface DynamicField {
  key: string
  name: string
  required?: boolean
  component: string
  props?: Record<string, any>
  description?: string
  error?: string
  schema?: any // 允许 schema 字段用于 option 类型判断
}

// 顶层声明动态表单相关变量，保证模板可用
const createMetaLoading = ref(false)
const createMetaError = ref('')
const dynamicFields: Ref<DynamicField[]> = ref([])
const dynamicForm = reactive<Record<string, any>>({})

// 自动获取当前用户 accountId 并赋值 dynamicForm['assignee']
const { createJiraIssue, getJiraProjects, jiraConfig, getCurrentUser } = useJira()
let currentUserAccountId: string | null = null
const fetchCurrentUser = async () => {
  try {
    const user = await getCurrentUser()
    if (user && user.accountId) {
      currentUserAccountId = user.accountId
      dynamicForm['assignee'] = user.accountId
    }
  } catch (e) {
    console.warn('[Jira] 获取当前用户 accountId 失败', e)
  }
}
onMounted(fetchCurrentUser)

// 打开弹窗时强制拉取项目key，并刷新 assignee
const handleOpenCreateIssue = async () => {
  await fetchCurrentUser()
  showCreateIssue.value = true
  const projects = await getJiraProjects()
  if (projects.length > 0) {
  } else {
    console.warn('[Jira项目Key列表] 未获取到任何项目')
  }
}

const showCreateIssue = ref(false)
const createLoading = ref(false)
const createResult = ref<string | null>(null)
const createSummary = ref('')
const createDescription = ref('')
const createProjectKey = ref('')
const projectOptions = ref<Array<{ key: string; name: string }>>([])
const createTeam = ref('')


import { getJiraCreateMeta } from '../../composables/useJira'

// 弹窗打开时加载项目列表
watch(showCreateIssue, async (val) => {
  if (val) {
    const storage = await chrome.storage.local.get(['jiraProjects'])
    if (Array.isArray(storage.jiraProjects) && storage.jiraProjects.length > 0) {
      projectOptions.value = storage.jiraProjects
    } else {
      projectOptions.value = await getJiraProjects()
    }
    createProjectKey.value = ''
    dynamicFields.value = []
    createMetaError.value = ''
  }
})

// 监听项目选择，动态拉取 createmeta
const onProjectKeyChange = async () => {
  if (!createProjectKey.value || createProjectKey.value.length < 3) {
    dynamicFields.value = []
    projectOptions.value = []
    return
  }
  // 自动补全项目列表
  projectOptions.value = (await getJiraProjects()).filter(p => p.key.toLowerCase().includes(createProjectKey.value.toLowerCase()))
  createMetaLoading.value = true
  createMetaError.value = ''
  try {
    const meta = await getJiraCreateMeta(createProjectKey.value)
    if (!meta || !meta.projects || !meta.projects[0] || !meta.projects[0].issuetypes[0]) {
      createMetaError.value = '未获取到 Jira 字段元数据'
      dynamicFields.value = []
    } else {
      const fields = meta.projects[0].issuetypes[0].fields
      const issueTypes = meta.projects[0].issuetypes
      const hasIssueTypeField = Object.keys(fields).some(k => k.toLowerCase() === 'issuetype')
      // 调试：打印所有 required 字段 key 和 name

      let dynamicRequiredFields = Object.entries(fields)
      .filter(([_, field]: [string, any]) => field.required)
      .map(([key, field]: [string, any]) => {
        // issuetype 特判：始终渲染为单选下拉框，value为id
        if (key === 'issuetype' && issueTypes && issueTypes.length > 1) {
          return {
            key,
            name: field.name,
            required: field.required,
            component: 'select',
            props: {
              options: issueTypes.map((t: any) => ({ label: t.name, value: t.id })),
              multiple: false,
              class: 'w-full border border-gray-300 rounded px-3 py-2',
            },
            description: field.description
          }
        }
        // assignee 字段自动渲染为下拉框（如有 allowedValues）
        if (key.toLowerCase() === 'assignee' && Array.isArray(field.allowedValues) && field.allowedValues.length > 0) {
          return {
            key,
            name: field.name,
            required: field.required,
            component: 'select',
            props: {
              options: field.allowedValues.map((opt: any) => ({ label: opt.displayName || opt.name || opt.value, value: opt.accountId || opt.id || opt.value })),
              class: 'w-full border border-gray-300 rounded px-3 py-2',
            },
            description: field.description
          }
        }
        // allowedValues 下拉（如 Team）
        if (Array.isArray(field.allowedValues) && field.allowedValues.length > 0) {
          // Team 字段强制渲染为单选下拉框
          const isTeam = key.toLowerCase() === 'team';
          return {
            key,
            name: field.name,
            required: field.required,
            component: 'select',
            props: {
              options: field.allowedValues.map((opt: any) => ({ label: opt.value, value: opt.id })),
              multiple: false, // Team 只允许单选
              class: 'w-full border border-gray-300 rounded px-3 py-2',
            },
            description: field.description
          }
        }
        // 普通输入框
        return {
          key,
          name: field.name,
          required: field.required,
          component: 'input',
          props: { type: 'text', placeholder: field.name },
          description: field.description
        }
      })
        // 调试：打印所有 required 字段 key 和 name
      
      // 如果 fields 里没有 issuetype，强制插入 select
      if (!hasIssueTypeField && issueTypes && issueTypes.length > 1) {
        const defaultType = issueTypes.find((t: any) => t.default) || issueTypes[0]
        // 防止重复
        if (dynamicRequiredFields.some(f => f.key === 'issuetype')) {
          console.warn('[Jira] issuetype 字段重复渲染，已跳过 input 版本')
          dynamicRequiredFields = dynamicRequiredFields.filter(f => f.key !== 'issuetype')
        }
        dynamicFields.value = [
          {
            key: 'issuetype',
            name: 'Issue Type',
            required: true,
            component: 'select',
            props: {
              options: issueTypes.map((t: any) => ({ label: t.name, value: t.id })),
              multiple: false,
              class: 'w-full border border-gray-300 rounded px-3 py-2',
            },
            description: '请选择 Issue Type',
          },
          ...dynamicRequiredFields
        ]
        // 不自动赋默认值，等待用户选择
      } else {
        // fields 里有 issuetype，直接用原始字段
        dynamicFields.value = dynamicRequiredFields
        // 自动填充 issuetype 默认值（如有）
        // 不自动赋默认值，等待用户选择
      }
      // 先清空 dynamicForm，防止旧 key 残留
      Object.keys(dynamicForm).forEach(k => delete dynamicForm[k])
      // 自动填充所有 required 字段的默认值（如有），但不覆盖 issuetype
      dynamicFields.value.forEach(field => {
        if (field.key === 'issuetype') return;
        if (fields[field.key] && fields[field.key].hasOwnProperty('defaultValue')) {
          dynamicForm[field.key] = fields[field.key].defaultValue
        } else {
          dynamicForm[field.key] = ''
        }
      })
    }
  } catch (e: any) {
    console.error('[Jira createmeta 拉取失败]', e)
    createMetaError.value = e?.message || '拉取 Jira 字段失败'
    dynamicFields.value = []
  } finally {
    createMetaLoading.value = false
  }
}

// 生成 Jira ADF 表格内容
function generateJiraADFTable() {
  // 只生成表格部分，示例：2列（Key, Summary）
  const table = {
    type: 'table',
    content: [
      {
        type: 'tableRow',
        content: [
          { type: 'tableHeader', content: [{ type: 'text', text: 'Key' }] },
          { type: 'tableHeader', content: [{ type: 'text', text: 'Summary' }] }
        ]
      },
      ...props.jiraIssues.map(issue => ({
        type: 'tableRow',
        content: [
          { type: 'tableCell', content: [{ type: 'text', text: issue.key }] },
          { type: 'tableCell', content: [{ type: 'text', text: issue.summary }] }
        ]
      }))
    ]
  }
  return table
}

function generateADFDescription() {
  // 生成完整ADF文档结构，包含表格和描述
  return {
    version: 1,
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [
          { type: 'text', text: createDescription.value || 'Master Issue for Release' }
        ]
      },
      generateJiraADFTable()
    ]
  }
}
const handleCreateIssue = async () => {
  // 自动用 token 关联的当前用户作为 assignee，无需用户选择
  if (currentUserAccountId) {
    dynamicForm['assignee'] = currentUserAccountId;
  }
  // 获取 createmeta 字段定义
  let fields: Record<string, any> = {};
  if (dynamicFields.value.length && createProjectKey.value) {
    try {
      const meta = await getJiraCreateMeta(createProjectKey.value)
      if (meta && meta.projects && meta.projects[0] && meta.projects[0].issuetypes[0]) {
        fields = meta.projects[0].issuetypes[0].fields
      }
    } catch {}
  }
  // 校验所有 required 字段
  for (const [key, field] of Object.entries(fields)) {
    // 跳过 description 和 project 字段的必填校验，projectKey 单独校验
    if (field.required && key !== 'description' && key !== 'project' && !dynamicForm[key]) {
      createResult.value = `请填写${field.name}`
      return
    }
  }
  if (!createProjectKey.value) {
    createResult.value = '请选择或填写项目Key'
    return
  }
  createLoading.value = true
  createResult.value = null
  // 动态组装 params
  const params: Record<string, any> = {}
  for (const [key, field] of Object.entries(fields)) {
    // 1. required 字段：取 dynamicForm
    if (field.required) {
      // 特殊处理 description：始终自动赋值，无需用户输入
      if (key === 'description') {
        params[key] = generateADFDescription();
        continue;
      }
      // issuetype 字段：始终发送 {id: ...}，确保用用户选择的 id
      if (key === 'issuetype') {
        // 查找当前选中的 issueType id 是否在 options 里
        const selectedId = dynamicForm['issuetype'];
        const validId = Array.isArray(fields['issuetype']?.allowedValues)
          ? fields['issuetype'].allowedValues.find((t: any) => t.id === selectedId)
          : null;
        if (selectedId && validId) {
          params[key] = { id: selectedId };
        } else if (selectedId) {
          // fallback: 直接传 id
          params[key] = { id: selectedId };
        }
        continue;
      }
      // 通用 array 类型处理：schema.type === 'array'，始终以数组形式传递
      if (field.schema && field.schema.type === 'array') {
        let value = dynamicForm[key];
        if (!Array.isArray(value)) {
          value = value ? [value] : [];
        }
        // Jira 多选 option 类型通常需要 {id} 包裹
        params[key] = value.filter(Boolean).map((id: any) => ({ id: typeof id === 'object' && id.id ? id.id : id }));
        continue;
      }
      // option 类型
      if (field.schema && field.schema.type === 'option') {
        if (typeof dynamicForm[key] === 'string' && dynamicForm[key]) {
          params[key] = { id: dynamicForm[key] }
        } else if (dynamicForm[key] && typeof dynamicForm[key].id === 'string') {
          params[key] = { id: dynamicForm[key].id }
        }
        continue;
      }
      // 其它直接赋值
      params[key] = dynamicForm[key]
      continue;
    }
    // 2. 非 required 且有 defaultValue
    if (!field.required && field.defaultValue !== undefined && field.defaultValue !== null) {
      if (field.schema && field.schema.type === 'option' && field.defaultValue.id) {
        params[key] = { id: field.defaultValue.id }
      } else {
        params[key] = field.defaultValue
      }
      continue;
    }
    // 3. 其它情况不加
  }
  // projectKey 必须带上
  params['projectKey'] = createProjectKey.value
  params['project'] = createProjectKey.value
  // assignee 字段自动带上当前用户
  if (currentUserAccountId) {
    params['assignee'] = currentUserAccountId
  }
  // 调试：打印最终 params
  // 类型断言，保证 TS 类型安全
  const res = await createJiraIssue(params as Parameters<typeof createJiraIssue>[0]);
  createLoading.value = false
  if (res.success) {
    createResult.value = `创建成功：<a href="${res.url}" target="_blank" style="color:#2563eb;">${res.key}</a>`
    showCreateIssue.value = false
    Object.keys(dynamicForm).forEach(k => dynamicForm[k] = '')
    createProjectKey.value = ''
    // TODO: 可在此处自动刷新issue列表
  } else {
    createResult.value = res.message || '创建失败'
  }
}



// 兼容 parent 字段
type JiraIssueWithParent = {
  parent?: { key?: string; url?: string }
} & import('../../types/report').JiraIssue

import type { GitHubCommit, JiraIssue } from '../../types/report'

interface Props {
  jiraIssues: JiraIssue[]
  commits: GitHubCommit[]
  defaultExpanded?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  defaultExpanded: true
})

// 统一格式切换逻辑，顺序：jira, html, markdown, 简洁, json

// 调试：打印第一条 issue 的内容
if (props.jiraIssues && props.jiraIssues.length > 0) {
  // eslint-disable-next-line no-console
}
const previewFormats = [
  { key: 'jira', label: 'JIRA' },
  { key: 'html', label: 'HTML' },
  { key: 'markdown', label: 'Markdown' },
  { key: 'simple', label: '简洁' },
  { key: 'json', label: 'JSON' }
]
const selectedPreviewFormat = ref('jira')

// 兼容旧逻辑
const isExpanded = ref(props.defaultExpanded)
const copySuccess = ref(false)
const previewContent = ref<HTMLElement>()

// 生成简洁格式
const generateSimpleReleaseNotes = () => {
  const now = new Date().toLocaleDateString('zh-CN')
  let content = `【发布说明】\n${now}\n${'-'.repeat(32)}\n\n`
  if (props.jiraIssues.length > 0) {
    content += `【功能更新】\n`
    props.jiraIssues.forEach((issue, idx) => {
      content += `  ${idx + 1}. ${issue.key} - ${issue.summary}\n     状态: ${issue.status}`
      if (issue.assignee) content += `\n     负责人: ${issue.assignee}`
      content += '\n'
    })
  }
  if (props.commits.length > 0) {
    content += `【详细变更记录】\n`
    props.commits.forEach((commit, idx) => {
      content += `  ${idx + 1}. [${commit.sha.substring(0, 7)}] ${commit.message} - ${commit.author.name}\n`
    })
  }
  content += `\n${'-'.repeat(32)}`
  return content
}

// 生成 Markdown
const generateMarkdownReleaseNotes = () => {
  const now = new Date().toLocaleDateString('zh-CN')
  let content = `# 发布说明\n\n> 日期：${now}\n\n---\n\n`
  if (props.jiraIssues.length > 0) {
    content += `## ✨ 功能更新\n\n`
    props.jiraIssues.forEach(issue => {
      content += `- **${issue.key}** - ${issue.summary}  `
      content += `\n  - 状态: ${issue.status}`
      if (issue.assignee) content += `\n  - 负责人: ${issue.assignee}`
      // 相关提交
      const relatedCommits = props.commits.filter(commit => commit.relatedIssues?.some(ri => ri.key === issue.key))
      if (relatedCommits.length > 0) {
        content += `\n  - 相关提交:`
        relatedCommits.forEach(commit => {
          content += `\n    - [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message}`
        })
      }
      content += '\n'
    })
  }
  if (props.commits.length > 0) {
    content += `\n## 📝 详细变更记录\n\n`
    props.commits.forEach(commit => {
      content += `- [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message} - ${commit.author.name}\n`
    })
  }
  content += `\n---`
  return content
}


// 生成 HTML（参考 Report-new.vue.backup.20250916 的 generateHTMLReleaseNotes）
const generateHTMLReleaseNotes = () => {
  const now = new Date().toLocaleDateString('zh-CN').replace(/\//g, '/')
  let html = `<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #333; max-width: 1000px; margin: 0 auto; padding: 20px; background: white;">`
  // Description
  html += `<div style="margin-bottom: 24px;">`
  html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 8px 0; color: #333;">Description</h2>`
  html += `<p style="margin: 0; color: #666;">Master Issue for ${now} Release</p>`
  html += `</div>`
  // Issue List
  html += `<div style="margin-bottom: 24px;">`
  html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 16px 0; color: #333;">Issue List</h2>`
  if (props.jiraIssues.length > 0) {
    html += `<table style="width: 100%; border-collapse: collapse; border: 1px solid #ddd; font-size: 14px;">`
    html += `<thead>`
    html += `<tr style="background: #f5f5f5;">`
    html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Type</th>`
    html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Key</th>`
    html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Summary</th>`
    html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Assignee</th>`
    html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Status</th>`
    html += `<th style="padding: 8px; text-align: left; border: 1px solid #ddd; font-weight: bold;">Parent</th>`
    html += `</tr>`
    html += `</thead>`
    html += `<tbody>`
    props.jiraIssues.forEach(issue => {
      const assignee = issue.assignee || ''
      const issueType = issue.type || 'Story'
      const status = issue.status
      // 优先使用真实 parent 字段
      let parentHtml = ''
      if (issue.parent && (issue.parent.key || issue.parent.url)) {
        if (issue.parent.url && issue.parent.key) {
          parentHtml = `<a href="${issue.parent.url}" target="_blank" style="color:#2563eb;text-decoration:underline;">${issue.parent.key}</a>`
        } else if (issue.parent.key) {
          parentHtml = issue.parent.key
        } else if (issue.parent.url) {
          parentHtml = `<a href="${issue.parent.url}" target="_blank" style="color:#2563eb;text-decoration:underline;">Parent</a>`
        }
      }
      let displaySummary = issue.summary
      if (status === 'Closed' || status === 'Done') {
        displaySummary += '<br><br>+Verified on QA Folder'
      }
      // 构造 Jira issue 链接（假设 key 形如 ABC-123）
      let jiraUrl = ''
      if (issue.url) {
        jiraUrl = issue.url
      } else if (issue.key && typeof issue.key === 'string' && jiraConfig.value?.domain) {
        // 使用配置的 Jira 域名
        jiraUrl = `https://${jiraConfig.value.domain}/browse/${issue.key}`
      }
      html += `<tr>`
      html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">${issueType}</td>`
      html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">` +
        (jiraUrl ? `<a href="${jiraUrl}" target="_blank" style="color:#2563eb;text-decoration:underline;"><strong>${issue.key}</strong></a>` : `<strong>${issue.key}</strong>`) +
        `</td>`
      html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">${displaySummary}</td>`
      // Assignee/Status 如无实时刷新意义可弱化或隐藏
      // html += `<td style=\"padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;\">${assignee}</td>`
      // html += `<td style=\"padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;\"><strong>${status}</strong></td>`
      html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;">${assignee}</td>`
      html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top; color: #bbb;"><strong>${status}</strong></td>`
      html += `<td style="padding: 8px; border: 1px solid #ddd; vertical-align: top;">${parentHtml}</td>`
      html += `</tr>`
    })
    html += `</tbody>`
    html += `</table>`
  }
  html += `</div>`
  // Release Projects
  html += `<div style="margin-bottom: 24px;">`
  html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 16px 0; color: #333;">Release Projects</h2>`
  // 按真实 Jira issue 的 fields.project 字段分组
  // 支持 fields.project.name 或 fields.project.key
  const projectMap = new Map();
  props.jiraIssues.forEach(issue => {
    let projectName = '';
    if (issue.fields && issue.fields.project) {
      const p = issue.fields.project;
      projectName = p.name || p.key || '';
    }
    if (projectName) {
      if (!projectMap.has(projectName)) {
        projectMap.set(projectName, []);
      }
      projectMap.get(projectName).push(issue);
    }
  });
  // 渲染每个项目分组，风格与 Release Component 区域一致
  if (projectMap.size > 0) {
    projectMap.forEach((issues, projectName) => {
      html += `<p style="margin: 0 0 8px 0; color: #666;">`;
      html += `<strong>${projectName}</strong> (${issues.length} Issues)`;
      html += `</p>`;
    });
  } else {
    html += `<div style=\"margin-bottom: 20px;\"><span style=\"color:#999;\">N/A</span></div>`;
  }
  html += `</div>`
  // Release Component
  html += `<div style="margin-bottom: 24px;">`
  html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 16px 0; color: #333;">Release Component</h2>`
  if (props.commits.length > 0) {
    // 用仓库名或服务名，兼容 repository 字段不存在的情况
    const repoSet = new Set(
      props.commits
        .map((c: any) => (typeof c.repository === 'string' ? c.repository : undefined))
        .filter(Boolean)
    )
    if (repoSet.size > 0) {
      Array.from(repoSet).forEach(repo => {
        html += `<p style=\"margin: 0 0 8px 0; color: #666;\">`
        html += `<strong>${repo}</strong>`
        html += `</p>`
      })
    }
  }
  html += `</div>`
  // Release Dependency
  html += `<div style="margin-bottom: 24px;">`
  html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 8px 0; color: #333;">Release Dependency</h2>`
  html += `<p style="margin: 0; color: #666;">N/A </p>`
  html += `</div>`
  // Release Sequence
  html += `<div style="margin-bottom: 24px;">`
  html += `<h2 style="font-size: 18px; font-weight: bold; margin: 0 0 8px 0; color: #333;">Release Sequence</h2>`
  html += `<p style="margin: 0; color: #666;">N/A</p>`
  html += `</div>`
  html += `</div>`
  return html
}

// 生成 JSON
const generateReleaseNotesData = () => {
  return {
    date: new Date().toISOString(),
    issues: props.jiraIssues,
    commits: props.commits
  }
}

// Jira 富文本渲染（参考 Report-new.vue.backup.20250916 的 renderJiraADFAsHTML）
const renderJiraADFAsHTML = () => {
  // 直接用 generateHTMLReleaseNotes 的内容结构和样式，保证 Jira 粘贴所见即所得
  return generateHTMLReleaseNotes();
}

// 复制
const copyReleaseNotes = async () => {
  let content = ''
  switch (selectedPreviewFormat.value) {
    case 'simple':
      content = generateSimpleReleaseNotes()
      break
    case 'markdown':
      content = generateMarkdownReleaseNotes()
      break
    case 'html':
      content = generateHTMLReleaseNotes()
      break
    case 'json':
      content = JSON.stringify(generateReleaseNotesData(), null, 2)
      break
    case 'jira':
      await copyJiraRichText()
      return
  }
  try {
    await navigator.clipboard.writeText(content)
    copySuccess.value = true
    setTimeout(() => { copySuccess.value = false }, 2000)
  } catch (err) {
    console.error('复制失败:', err)
  }
}

// 复制 Jira 富文本
const copyJiraRichText = async () => {
  const htmlContent = renderJiraADFAsHTML();
  // 保留常见块级标签为换行，去除其它标签
  let plainText = htmlContent
    .replace(/<\s*(br|\/p|\/div|\/tr|\/li)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/[ \t]+$/gm, '')
    .trim();
  try {
    if (navigator.clipboard && window.ClipboardItem) {
      const htmlBlob = new Blob([htmlContent], { type: 'text/html' });
      const textBlob = new Blob([plainText], { type: 'text/plain' });
      const clipboardItem = new window.ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob });
      await navigator.clipboard.write([clipboardItem]);
      copySuccess.value = true;
      setTimeout(() => { copySuccess.value = false }, 2000);
      return;
    }
  } catch (err) {
    console.warn('HTML 复制失败，尝试降级为纯文本:', err);
  }
  // fallback: 纯文本
  try {
    await navigator.clipboard.writeText(plainText);
    copySuccess.value = true;
    setTimeout(() => { copySuccess.value = false }, 2000);
  } catch (err2) {
    copySuccess.value = false;
    alert('复制失败：' + (err2 instanceof Error ? err2.message : String(err2)));
    console.error('复制失败:', err2);
  }
}

const generateMarkdown = (dateStr: string) => {
  let content = `# 发布说明 - ${dateStr}\n\n`
  
  if (props.jiraIssues.length > 0) {
    content += `## ✨ 功能更新\n\n`
    props.jiraIssues.forEach(issue => {
      content += `### ${issue.key} - ${issue.summary}\n`
      content += `- **状态**: ${issue.status}\n`
      if (issue.assignee) content += `- **负责人**: ${issue.assignee}\n`
      
      // 相关提交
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

  if (props.commits.length > 0) {
    content += `## 📝 详细变更记录\n\n`
    props.commits.forEach(commit => {
      content += `- [\`${commit.sha.substring(0, 7)}\`](${commit.url}) ${commit.message} - ${commit.author.name}\n`
    })
  }

  return content
}

const generatePlainText = (dateStr: string) => {
  let content = `发布说明 - ${dateStr}\n${'='.repeat(50)}\n\n`
  
  if (props.jiraIssues.length > 0) {
    content += `功能更新:\n${'-'.repeat(20)}\n`
    props.jiraIssues.forEach((issue, index) => {
      content += `${index + 1}. ${issue.key} - ${issue.summary}\n`
      content += `   状态: ${issue.status}\n`
      if (issue.assignee) content += `   负责人: ${issue.assignee}\n`
      content += `\n`
    })
  }

  if (props.commits.length > 0) {
    content += `详细变更记录:\n${'-'.repeat(20)}\n`
    props.commits.forEach((commit, index) => {
      content += `${index + 1}. [${commit.sha.substring(0, 7)}] ${commit.message} - ${commit.author.name}\n`
    })
  }

  return content
}

const generateJiraFormat = (dateStr: string) => {
  let content = `h1. 发布说明 - ${dateStr}\n\n`
  
  if (props.jiraIssues.length > 0) {
    content += `h2. ✨ 功能更新\n\n`
    props.jiraIssues.forEach(issue => {
      content += `h3. ${issue.key} - ${issue.summary}\n`
      content += `* *状态*: ${issue.status}\n`
      if (issue.assignee) content += `* *负责人*: ${issue.assignee}\n`
      
      // 相关提交
      const relatedCommits = props.commits.filter(commit => 
        commit.relatedIssues?.some(relatedIssue => relatedIssue.key === issue.key)
      )
      if (relatedCommits.length > 0) {
        content += `* *相关提交*:\n`
        relatedCommits.forEach(commit => {
          content += `** [${commit.sha.substring(0, 7)}|${commit.url}] ${commit.message}\n`
        })
      }
      content += `\n`
    })
  }

  if (props.commits.length > 0) {
    content += `h2. 📝 详细变更记录\n\n`
    props.commits.forEach(commit => {
      content += `* [${commit.sha.substring(0, 7)}|${commit.url}] ${commit.message} - ${commit.author.name}\n`
    })
  }

  return content
}
</script>

// copyToClipboard 已被统一到 copyReleaseNotes，无需单独实现

// 创建Issue弹窗
