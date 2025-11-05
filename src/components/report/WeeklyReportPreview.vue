<template>
  <div class="weekly-report">
    <h2 class="text-2xl font-bold mb-4">{{ title }}</h2>
    <div v-if="summary">
      <h3 class="text-lg font-semibold mb-2">{{ $t('allSummary') }}</h3>
      <div class="bg-gray-50 p-4 rounded mb-4">
        <p>{{ summary }}</p>
      </div>
    </div>
    <div v-for="user in users" :key="user.id" class="mb-6">
      <h3 class="text-lg font-semibold mb-2">{{ user.name }}{{ $t('userProgressMiddle') }}</h3>
      <div class="bg-white p-4 rounded shadow">
        <ul>
          <li v-for="item in user.items" :key="item.id" class="mb-2">
            <span class="font-bold">{{ item.title }}</span>: {{ item.desc }}
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { defineProps } from 'vue'

const props = defineProps<{
  title?: string
  summary?: string
  users: Array<{
    id: string | number
    name: string
    items: Array<{ id: string | number; title: string; desc: string }>
  }>
}>()
</script>

<style scoped>
.weekly-report {
  max-width: 900px;
  margin: 0 auto;
}
</style>
