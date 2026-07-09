import { ref, computed } from "vue"
import { invoke } from "@tauri-apps/api/core"
import { useProjectStore } from "./projectStore"
import { useSettingsStore } from "./settingsStore"

export interface SearchMatch {
  path: string
  line: number
  text: string
}

interface SearchResults {
  matches: SearchMatch[]
  truncated: boolean
}

const query = ref("")
const caseSensitive = ref(false)
const wholeWord = ref(false)
const matches = ref<SearchMatch[]>([])
const truncated = ref(false)
const searching = ref(false)
const error = ref<string | null>(null)

let searchId = 0

async function search() {
  const { rootPath } = useProjectStore()
  const { excludePatterns, loadSettings } = useSettingsStore()
  const needle = query.value
  if (!rootPath.value || needle.trim().length < 2) {
    matches.value = []
    truncated.value = false
    return
  }

  const id = ++searchId
  searching.value = true
  error.value = null
  try {
    await loadSettings()
    const results = await invoke<SearchResults>("search_project", {
      root: rootPath.value,
      query: needle,
      caseSensitive: caseSensitive.value,
      wholeWord: wholeWord.value,
      exclude: excludePatterns.value,
    })
    if (id !== searchId) return
    matches.value = results.matches
    truncated.value = results.truncated
  } catch (e) {
    if (id !== searchId) return
    error.value = String(e)
    matches.value = []
    truncated.value = false
  } finally {
    if (id === searchId) searching.value = false
  }
}

const matchesByFile = computed(() => {
  const grouped = new Map<string, SearchMatch[]>()
  for (const match of matches.value) {
    const list = grouped.get(match.path) ?? []
    list.push(match)
    grouped.set(match.path, list)
  }
  return grouped
})

export function useSearchStore() {
  return {
    query,
    caseSensitive,
    wholeWord,
    matches,
    matchesByFile,
    truncated,
    searching,
    error,
    search,
  }
}
