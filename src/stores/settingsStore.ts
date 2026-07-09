import { ref } from "vue"
import { load } from "@tauri-apps/plugin-store"

const STORE_FILE = "settings.json"

const excludePatterns = ref<string[]>([])
const loaded = ref(false)

let store: Awaited<ReturnType<typeof load>> | null = null

async function getStore() {
  if (!store) {
    store = await load(STORE_FILE, { autoSave: true, defaults: {} })
  }
  return store
}

async function persist() {
  const s = await getStore()
  await s.set("excludePatterns", excludePatterns.value)
}

async function loadSettings() {
  if (loaded.value) return
  const s = await getStore()
  const raw = await s.get<string[]>("excludePatterns")
  if (raw) excludePatterns.value = raw
  loaded.value = true
}

async function addExcludePattern(pattern: string) {
  const trimmed = pattern.trim()
  if (!trimmed || excludePatterns.value.includes(trimmed)) return
  excludePatterns.value = [...excludePatterns.value, trimmed]
  await persist()
}

async function removeExcludePattern(pattern: string) {
  excludePatterns.value = excludePatterns.value.filter((p) => p !== pattern)
  await persist()
}

export function useSettingsStore() {
  return {
    excludePatterns,
    loaded,
    loadSettings,
    addExcludePattern,
    removeExcludePattern,
  }
}
