<template>
  <div 
    :class="[
      'stat-card',
      clickable && 'cursor-pointer hover:shadow-md hover:-translate-y-0.5 transform',
      variant === 'matched' && 'border-success-200 bg-success-50',
      variant === 'unmatched' && 'border-warning-200 bg-warning-50',
      variant === 'issues' && 'border-primary-200 bg-primary-50'
    ]"
    @click="clickable && $emit('click')"
  >
    <div class="text-2xl font-bold text-gray-900 mb-1">
      {{ value || number }}
    </div>
    <div class="text-sm text-gray-600 mb-2">
      {{ label }}
    </div>
    <div 
      v-if="clickable" 
      class="text-xs text-gray-500 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
    >
      {{ expandHint ? expandHint : t('expandHint') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
interface Props {
  number?: number
  value?: string | number
  label: string
  clickable?: boolean
  variant?: 'default' | 'matched' | 'unmatched' | 'issues'
  expandHint?: string
}
const { t } = useI18n()
withDefaults(defineProps<Props>(), {
  clickable: false,
  variant: 'default',
  expandHint: undefined
})

defineEmits<{
  click: []
}>()
</script>

<style scoped>
.stat-card {
  background-color: white;
  border-radius: 0.5rem;
  border: 1px solid #e5e7eb;
  padding: 1rem;
  text-align: center;
  transition: all 0.2s;
}
</style>
