<script setup lang="ts">
import { ref, onMounted } from "vue"
import { useRouter } from "vue-router"
import FileTree from "../components/review/FileTree.vue"
import TabBar from "../components/review/TabBar.vue"
import FilePreview from "../components/review/FilePreview.vue"
import { useProjectStore } from "../stores/projectStore"

const router = useRouter()
const { rootPath, activeTab } = useProjectStore()

const sidebarWidth = ref(260)
const container = ref<HTMLElement | null>(null)
let dragging = false

onMounted(() => {
  if (!rootPath.value) router.replace("/")
})

function startResize() {
  dragging = true
  document.addEventListener("mousemove", onResize)
  document.addEventListener("mouseup", stopResize)
}

function onResize(e: MouseEvent) {
  if (!dragging) return
  const left = container.value?.getBoundingClientRect().left ?? 0
  sidebarWidth.value = Math.min(500, Math.max(180, e.clientX - left))
}

function stopResize() {
  dragging = false
  document.removeEventListener("mousemove", onResize)
  document.removeEventListener("mouseup", stopResize)
}
</script>

<template>
  <div ref="container" h-full flex overflow-hidden>
    <div
      :style="{ width: sidebarWidth + 'px' }"
      relative
      shrink-0
      border-r
      border-gray-800
    >
      <FileTree />
      <div
        absolute
        top-0
        bottom-0
        w-1
        cursor-col-resize
        z-10
        hover:bg-emerald-500
        hover:bg-opacity-40
        transition-colors
        class="-right-0.5"
        @mousedown.prevent="startResize"
      ></div>
    </div>

    <div flex-1 flex flex-col min-w-0 overflow-hidden>
      <TabBar />
      <div flex-1 min-h-0>
        <FilePreview v-if="activeTab" :file-path="activeTab" />
        <div
          v-else
          h-full
          flex
          flex-col
          items-center
          justify-center
          gap-3
          text-gray-600
        >
          <div i-lucide-file-search text-4xl></div>
          <span text-sm>Select a file to start reviewing</span>
          <span text-xs text-gray-700>
            Click the + on a line gutter or select text to comment
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
