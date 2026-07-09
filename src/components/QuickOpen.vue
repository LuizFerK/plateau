<script setup lang="ts">
import { computed, ref, watch, nextTick } from "vue"
import { useRouter } from "vue-router"
import { useProjectStore } from "../stores/projectStore"

const props = defineProps<{
  open: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const router = useRouter()
const { flatFiles, openFile } = useProjectStore()

const query = ref("")
const selectedIndex = ref(0)
const input = ref<HTMLInputElement | null>(null)
const list = ref<HTMLElement | null>(null)

const MAX_RESULTS = 50

// Subsequence match; consecutive hits and file-name hits score higher.
function fuzzyScore(path: string, needle: string): number {
  const hay = path.toLowerCase()
  const name = hay.slice(hay.lastIndexOf("/") + 1)
  let score = 0
  let hayIndex = 0
  let lastHit = -2
  for (const char of needle) {
    const found = hay.indexOf(char, hayIndex)
    if (found === -1) return -1
    score += found === lastHit + 1 ? 3 : 1
    lastHit = found
    hayIndex = found + 1
  }
  if (name.includes(needle)) score += 20
  score -= path.length * 0.01
  return score
}

const results = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return flatFiles.value.slice(0, MAX_RESULTS)
  return flatFiles.value
    .map((path) => ({ path, score: fuzzyScore(path, needle) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RESULTS)
    .map((entry) => entry.path)
})

watch(results, () => {
  selectedIndex.value = 0
})

watch(
  () => props.open,
  (open) => {
    if (!open) return
    query.value = ""
    selectedIndex.value = 0
    nextTick(() => input.value?.focus())
  },
)

function scrollToSelected() {
  nextTick(() => {
    list.value
      ?.querySelector('[data-selected="true"]')
      ?.scrollIntoView({ block: "nearest" })
  })
}

function pick(path: string) {
  openFile(path)
  emit("close")
  router.push("/review")
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === "Escape") {
    e.preventDefault()
    emit("close")
    return
  }
  if (e.key === "ArrowDown") {
    e.preventDefault()
    selectedIndex.value = Math.min(selectedIndex.value + 1, results.value.length - 1)
    scrollToSelected()
    return
  }
  if (e.key === "ArrowUp") {
    e.preventDefault()
    selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
    scrollToSelected()
    return
  }
  if (e.key === "Enter") {
    e.preventDefault()
    const path = results.value[selectedIndex.value]
    if (path) pick(path)
  }
}

function fileName(path: string) {
  return path.split("/").pop() ?? path
}

function dirName(path: string) {
  const index = path.lastIndexOf("/")
  return index === -1 ? "" : path.slice(0, index)
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      fixed
      inset-0
      z-50
      flex
      justify-center
      bg="black/40"
      @click="emit('close')"
    >
      <div
        mt-24
        w-full
        max-w-xl
        h-fit
        max-h-96
        flex
        flex-col
        rounded-xl
        border
        border-gray-700
        bg-gray-900
        shadow-2xl
        overflow-hidden
        @click.stop
      >
        <div flex items-center gap-2 px-4 py-3 border-b border-gray-800>
          <div i-lucide-search text-gray-500></div>
          <input
            ref="input"
            v-model="query"
            placeholder="Search files by name..."
            flex-1
            bg-transparent
            text-sm
            text-gray-200
            outline-none
            @keydown="handleKeydown"
          />
        </div>

        <div ref="list" flex-1 overflow-y-auto py-1>
          <button
            v-for="(path, index) in results"
            :key="path"
            :data-selected="index === selectedIndex"
            w-full
            flex
            items-center
            gap-2
            px-4
            py-1.5
            text-left
            cursor-pointer
            :class="index === selectedIndex ? 'bg-emerald-500/10' : 'hover:bg-white/5'"
            @click="pick(path)"
            @mousemove="selectedIndex = index"
          >
            <div i-lucide-file text-sm text-gray-500 shrink-0></div>
            <span
              text-sm
              shrink-0
              :class="index === selectedIndex ? 'text-emerald-400' : 'text-gray-300'"
            >
              {{ fileName(path) }}
            </span>
            <span text-xs text-gray-600 truncate>{{ dirName(path) }}</span>
          </button>
          <p v-if="!results.length" px-4 py-3 text-sm text-gray-600>
            No files match "{{ query }}"
          </p>
        </div>
      </div>
    </div>
  </Teleport>
</template>
