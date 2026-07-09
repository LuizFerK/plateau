<script setup lang="ts">
import { ref } from "vue"
import { useProjectStore } from "../../stores/projectStore"
import { useReviewStore } from "../../stores/reviewStore"
import type { TreeNode } from "../../types"

defineOptions({ name: "FileTreeNode" })

const props = defineProps<{
  node: TreeNode
  depth: number
}>()

const { openFile, activeTab } = useProjectStore()
const { unresolvedCountByFile } = useReviewStore()

const expanded = ref(props.depth === 0)

function handleClick() {
  if (props.node.isDir) {
    expanded.value = !expanded.value
    return
  }
  openFile(props.node.path)
}
</script>

<template>
  <div>
    <button
      w-full
      flex
      items-center
      gap-1.5
      px-2
      py-1
      rounded
      text-left
      text-sm
      cursor-pointer
      transition-colors
      :class="activeTab === node.path ? 'bg-emerald-500/10 text-emerald-400' : 'text-gray-400 hover:text-gray-200 hover:bg-white/5'"
      :style="{ paddingLeft: 8 + depth * 14 + 'px' }"
      @click="handleClick"
    >
      <div
        v-if="node.isDir"
        :class="expanded ? 'i-lucide-chevron-down' : 'i-lucide-chevron-right'"
        text-xs
        shrink-0
      ></div>
      <div
        :class="[
          node.isDir ? (expanded ? 'i-lucide-folder-open' : 'i-lucide-folder') : 'i-lucide-file',
          !node.isDir && activeTab !== node.path ? 'text-gray-500' : '',
        ]"
        text-sm
        shrink-0
      ></div>
      <span truncate>{{ node.name }}</span>
      <div flex-1></div>
      <span
        v-if="!node.isDir && unresolvedCountByFile.get(node.path)"
        px-1.5
        rounded-full
        bg-emerald-500
        bg-opacity-10
        text-emerald-500
        text-xs
        shrink-0
        >{{ unresolvedCountByFile.get(node.path) }}</span
      >
    </button>
    <div v-if="node.isDir && expanded">
      <FileTreeNode
        v-for="child in node.children"
        :key="child.path"
        :node="child"
        :depth="depth + 1"
      />
    </div>
  </div>
</template>
