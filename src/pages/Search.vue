<script setup lang="ts">
import { onMounted, ref, watch } from "vue"
import { useRouter } from "vue-router"
import { useSearchStore, type SearchMatch } from "../stores/searchStore"
import { useProjectStore } from "../stores/projectStore"

const router = useRouter()
const {
  query,
  caseSensitive,
  wholeWord,
  matchesByFile,
  matches,
  truncated,
  searching,
  error,
  search,
} = useSearchStore()
const { revealComment } = useProjectStore()

const input = ref<HTMLInputElement | null>(null)
let debounceTimer: ReturnType<typeof setTimeout> | null = null

onMounted(() => input.value?.focus())

watch([query, caseSensitive, wholeWord], () => {
  if (debounceTimer) clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => search(), 300)
})

interface Segment {
  text: string
  hit: boolean
}

function isWordChar(char: string) {
  return /[\p{L}\p{N}_]/u.test(char)
}

function segments(text: string): Segment[] {
  const needle = caseSensitive.value ? query.value : query.value.toLowerCase()
  const hay = caseSensitive.value ? text : text.toLowerCase()
  if (!needle) return [{ text, hit: false }]

  const parts: Segment[] = []
  let cursor = 0
  while (cursor < hay.length) {
    const found = hay.indexOf(needle, cursor)
    if (found === -1) break
    const end = found + needle.length
    const boundaryOk =
      !wholeWord.value ||
      ((found === 0 || !isWordChar(hay[found - 1])) &&
        (end >= hay.length || !isWordChar(hay[end])))
    if (!boundaryOk) {
      cursor = found + 1
      continue
    }
    if (found > cursor) parts.push({ text: text.slice(cursor, found), hit: false })
    parts.push({ text: text.slice(found, end), hit: true })
    cursor = end
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), hit: false })
  return parts
}

function goToMatch(match: SearchMatch) {
  revealComment(match.path, match.line)
  router.push("/review")
}
</script>

<template>
  <div h-full flex flex-col overflow-hidden>
    <div flex items-center gap-3 px-6 py-4 border-b border-gray-800 shrink-0>
      <div i-lucide-text-search text-xl text-emerald-500></div>
      <h1 text-lg font-semibold text-white>Search</h1>
      <span v-if="matches.length" text-sm text-gray-500>
        {{ matches.length }}{{ truncated ? "+" : "" }} result(s)
      </span>
      <div v-if="searching" i-lucide-loader-2 animate-spin text-gray-500></div>
    </div>

    <div flex items-center gap-2 px-6 py-3 border-b border-gray-800 shrink-0>
      <div flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-950 border border-gray-700 focus-within:border-emerald-500>
        <div i-lucide-search text-gray-500></div>
        <input
          ref="input"
          v-model="query"
          placeholder="Search in project..."
          flex-1
          bg-transparent
          text-sm
          text-gray-200
          font-mono
          outline-none
        />
      </div>
      <button
        p-2
        rounded-lg
        cursor-pointer
        transition-colors
        :class="caseSensitive ? 'bg-emerald-500/15 text-emerald-400' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'"
        title="Case sensitive"
        @click="caseSensitive = !caseSensitive"
      >
        <div i-lucide-case-sensitive text-lg></div>
      </button>
      <button
        p-2
        rounded-lg
        cursor-pointer
        transition-colors
        :class="wholeWord ? 'bg-emerald-500/15 text-emerald-400' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'"
        title="Match whole word"
        @click="wholeWord = !wholeWord"
      >
        <div i-lucide-whole-word text-lg></div>
      </button>
    </div>

    <div flex-1 overflow-y-auto px-6 py-4>
      <p v-if="error" text-sm text-red-400>{{ error }}</p>

      <div
        v-else-if="!matches.length"
        h-full
        flex
        flex-col
        items-center
        justify-center
        gap-3
        text-gray-600
      >
        <div i-lucide-text-search text-4xl></div>
        <span text-sm>
          {{ query.trim().length < 2 ? "Type at least 2 characters to search" : searching ? "Searching..." : "No results" }}
        </span>
      </div>

      <div v-else flex flex-col gap-6 max-w-5xl>
        <section v-for="[path, fileMatches] in matchesByFile" :key="path">
          <div flex items-center gap-2 pb-2>
            <div i-lucide-file text-sm text-gray-500></div>
            <span text-sm font-semibold text-gray-300 font-mono>{{ path }}</span>
            <span text-xs text-gray-600>{{ fileMatches.length }}</span>
          </div>
          <div flex flex-col border-l border-gray-800 ml-1.5>
            <button
              v-for="match in fileMatches"
              :key="path + match.line"
              flex
              items-start
              gap-3
              px-3
              py-1
              text-left
              cursor-pointer
              hover:bg-white
              hover:bg-opacity-5
              transition-colors
              @click="goToMatch(match)"
            >
              <span text-xs text-gray-600 font-mono w-10 shrink-0 text-right pt-0.5>
                {{ match.line }}
              </span>
              <span text-sm text-gray-400 font-mono truncate>
                <template v-for="(segment, index) in segments(match.text)" :key="index">
                  <mark
                    v-if="segment.hit"
                    bg-emerald-500
                    bg-opacity-25
                    text-emerald-300
                    rounded-sm
                    >{{ segment.text }}</mark
                  >
                  <template v-else>{{ segment.text }}</template>
                </template>
              </span>
            </button>
          </div>
        </section>
        <p v-if="truncated" text-xs text-gray-600>
          Results limited to 1000 matches. Refine your query to see the rest.
        </p>
      </div>
    </div>
  </div>
</template>
