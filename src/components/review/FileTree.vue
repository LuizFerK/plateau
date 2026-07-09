<script setup lang="ts">
import FileTreeNode from "./FileTreeNode.vue"
import Button from "../Button.vue"
import { useProjectStore } from "../../stores/projectStore"

const { tree, projectName, refreshTree } = useProjectStore()
</script>

<template>
  <div h-full flex flex-col overflow-hidden>
    <div flex items-center gap-2 px-4 py-3 border-b border-gray-800 shrink-0>
      <span text-xs text-gray-500 uppercase tracking-wide truncate>
        {{ projectName }}
      </span>
      <div flex-1></div>
      <Button
        icon="i-lucide-refresh-cw"
        variant="secondary"
        px-1.5="!"
        py-1="!"
        title="Refresh tree"
        @click="refreshTree"
      />
    </div>
    <div flex-1 overflow-y-auto px-2 py-2>
      <FileTreeNode
        v-for="node in tree"
        :key="node.path"
        :node="node"
        :depth="0"
      />
    </div>
  </div>
</template>
