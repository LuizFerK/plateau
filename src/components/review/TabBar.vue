<script setup lang="ts">
import { useProjectStore } from "../../stores/projectStore"
import { useReviewStore } from "../../stores/reviewStore"

const { openTabs, activeTab, openFile, closeTab } = useProjectStore()
const { unresolvedCountByFile } = useReviewStore()

function fileName(path: string) {
  return path.split("/").pop() ?? path
}
</script>

<template>
  <div
    flex
    items-center
    overflow-x-auto
    border-b
    border-gray-800
    bg-gray-950
    shrink-0
    class="tab-bar"
  >
    <div
      v-for="tab in openTabs"
      :key="tab"
      flex
      items-center
      gap-2
      px-3
      py-2
      border-r
      border-gray-800
      cursor-pointer
      text-sm
      shrink-0
      transition-colors
      :class="activeTab === tab ? 'bg-gray-900 text-gray-200' : 'text-gray-500 hover:text-gray-300'"
      :title="tab"
      @click="openFile(tab)"
    >
      <span>{{ fileName(tab) }}</span>
      <span
        v-if="unresolvedCountByFile.get(tab)"
        w-1.5
        h-1.5
        rounded-full
        bg-emerald-500
      ></span>
      <button
        flex
        items-center
        cursor-pointer
        text-gray-600
        hover:text-gray-300
        @click.stop="closeTab(tab)"
      >
        <div i-lucide-x text-xs></div>
      </button>
    </div>
  </div>
</template>

<style scoped>
.tab-bar::-webkit-scrollbar {
  height: 4px;
}
.tab-bar::-webkit-scrollbar-thumb {
  background: #374151;
  border-radius: 2px;
}
</style>
