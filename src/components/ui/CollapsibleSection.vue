<template>
  <div class="collapsible-section">
    <div 
      class="collapsible-trigger flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg cursor-pointer"
      @click="isExpanded = !isExpanded"
    >
      <h3 class="section-header m-0">
        <slot name="icon"></slot>
        {{ title }}
      </h3>
      <div class="flex items-center gap-2">
        <span v-if="badge" class="bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs font-medium">
          {{ badge }}
        </span>
        <svg 
          :class="['w-5 h-5 text-gray-400 transition-transform duration-200', isExpanded && 'rotate-90']"
          fill="none" 
          stroke="currentColor" 
          viewBox="0 0 24 24"
        >
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path>
        </svg>
      </div>
    </div>
    
    <div 
      v-show="isExpanded"
      class="collapsible-content animate-slide-down"
    >
      <div class="p-4 pt-0">
        <slot></slot>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

interface Props {
  title: string
  defaultExpanded?: boolean
  badge?: string | number
}

const props = withDefaults(defineProps<Props>(), {
  defaultExpanded: false
})

const isExpanded = ref(props.defaultExpanded)
</script>

<style scoped>
.section-header {
  font-size: 1.125rem;
  font-weight: 600;
  color: #111827;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.collapsible-content {
  overflow: hidden;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-slide-down {
  animation: slideDown 0.2s ease-out;
}
</style>
