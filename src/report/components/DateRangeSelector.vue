<template>
  <div class="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
    <h3 class="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
      <svg class="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
      </svg>
      时间范围设置
    </h3>
    <div class="space-y-4">
      <div class="flex bg-gray-100 rounded-lg p-1">
        <button @click="$emit('update:timeMode', 'quick')"
          :class="['flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors', timeMode === 'quick' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900']">
          🚀 快速选择
        </button>
        <button @click="$emit('update:timeMode', 'custom')"
          :class="['flex-1 py-2 px-3 rounded-md text-sm font-medium transition-colors', timeMode === 'custom' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900']">
          📅 自定义日期
        </button>
      </div>
      <div v-if="timeMode === 'quick'" class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-2">最近 {{ quickDays }} 天</label>
          <input type="range" min="1" max="30" v-model.number="quickDaysLocal" class="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer slider" />
          <div class="flex justify-between text-xs text-gray-500 mt-1">
            <span>1天</span>
            <span>7天</span>
            <span>14天</span>
            <span>30天</span>
          </div>
        </div>
        <div class="bg-blue-50 rounded-lg p-3">
          <p class="text-sm text-blue-700">📅 {{ formatDateRange(quickDaysLocal) }}</p>
        </div>
      </div>
      <div v-else class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">开始日期</label>
          <input type="date" v-model="customStartDateLocal" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
          <input type="date" v-model="customEndDateLocal" class="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
        </div>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { ref, watch, computed, defineOptions } from 'vue'
defineOptions({ name: 'DateRangeSelector' })
const props = defineProps({
  timeMode: { type: String, required: true },
  quickDays: { type: Number, required: true },
  customStartDate: { type: String, required: true },
  customEndDate: { type: String, required: true },
})
const emit = defineEmits(['update:timeMode', 'update:quickDays', 'update:customStartDate', 'update:customEndDate'])
const quickDaysLocal = ref(props.quickDays)
const customStartDateLocal = ref(props.customStartDate)
const customEndDateLocal = ref(props.customEndDate)
watch(() => props.quickDays, v => quickDaysLocal.value = v)
watch(() => props.customStartDate, v => customStartDateLocal.value = v)
watch(() => props.customEndDate, v => customEndDateLocal.value = v)
watch(quickDaysLocal, v => emit('update:quickDays', v))
watch(customStartDateLocal, v => emit('update:customStartDate', v))
watch(customEndDateLocal, v => emit('update:customEndDate', v))
function formatDateRange(days: number) {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(endDate.getDate() - days)
  return `${startDate.toLocaleDateString('zh-CN')} - ${endDate.toLocaleDateString('zh-CN')}`
}
</script>
