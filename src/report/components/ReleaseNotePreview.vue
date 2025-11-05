<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200">
    <div class="p-6 border-b border-gray-200">
      <h3 class="text-lg font-semibold text-gray-900 flex items-center gap-2">
        📋 发布说明预览
      </h3>
    </div>
    <div class="p-6">
      <div class="mb-4 flex flex-wrap gap-2">
        <button v-for="format in previewFormats" :key="format.key" @click="$emit('update:selectedPreviewFormat', format.key)"
          :class="['px-3 py-1 text-sm rounded-md border transition-colors', selectedPreviewFormat === format.key ? 'bg-blue-500 text-white border-blue-500' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50']">
          {{ format.label }}
        </button>
        <button @click="onCopy" class="ml-auto px-4 py-1 text-sm bg-green-500 text-white rounded-md hover:bg-green-600 transition-colors">
          📋 复制
        </button>
      </div>
      <div class="border border-gray-200 rounded-lg overflow-hidden">
        <div v-if="selectedPreviewFormat === 'simple'" class="p-4 bg-gray-50 max-h-96 overflow-y-auto">
          <pre class="whitespace-pre-wrap text-sm text-gray-800">{{ simpleContent }}</pre>
        </div>
        <div v-else-if="selectedPreviewFormat === 'markdown'" class="p-4 bg-gray-50 max-h-96 overflow-y-auto">
          <pre class="whitespace-pre-wrap text-sm text-gray-800 font-mono">{{ markdownContent }}</pre>
        </div>
        <div v-else-if="selectedPreviewFormat === 'html'" class="p-4 bg-white max-h-96 overflow-y-auto">
          <div v-html="htmlContent"></div>
        </div>
        <div v-else-if="selectedPreviewFormat === 'json'" class="p-4 bg-gray-900 text-green-400 max-h-96 overflow-y-auto">
          <pre class="text-sm font-mono">{{ jsonContent }}</pre>
        </div>
        <div v-else-if="selectedPreviewFormat === 'jira'" class="p-0 bg-white max-h-96 overflow-y-auto">
          <div style="padding: 20px;" v-html="jiraHtmlContent"></div>
        </div>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
interface PreviewFormat {
  key: string
  label: string
}
const props = defineProps<{
  previewFormats: PreviewFormat[]
  selectedPreviewFormat: string
  simpleContent?: string
  markdownContent?: string
  htmlContent?: string
  jsonContent?: string
  jiraHtmlContent?: string
}>()
const emit = defineEmits(['update:selectedPreviewFormat', 'copy'])
function onCopy() {
  emit('copy')
}
</script>
