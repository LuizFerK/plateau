import { ref, computed } from "vue"
import { invoke } from "@tauri-apps/api/core"
import { load } from "@tauri-apps/plugin-store"
import { open } from "@tauri-apps/plugin-dialog"
import { useSettingsStore } from "./settingsStore"
import type { TreeNode, RecentProject } from "../types"

const STORE_FILE = "projects.json"
const MAX_RECENT_PROJECTS = 10

const rootPath = ref<string | null>(null)
const tree = ref<TreeNode[]>([])
const recentProjects = ref<RecentProject[]>([])
const openTabs = ref<string[]>([])
const activeTab = ref<string | null>(null)
const pendingReveal = ref<{ path: string; line: number } | null>(null)

const fileCache = new Map<string, string>()

let store: Awaited<ReturnType<typeof load>> | null = null

async function getStore() {
  if (!store) {
    store = await load(STORE_FILE, { autoSave: true, defaults: {} })
  }
  return store
}

const projectName = computed(
  () => rootPath.value?.replace(/\/+$/, "").split("/").pop() ?? "",
)

async function loadRecentProjects() {
  const s = await getStore()
  recentProjects.value = (await s.get<RecentProject[]>("recentProjects")) ?? []
}

async function rememberProject(path: string) {
  const name = path.replace(/\/+$/, "").split("/").pop() ?? path
  const entry: RecentProject = {
    path,
    name,
    lastOpenedAt: new Date().toISOString(),
  }
  recentProjects.value = [
    entry,
    ...recentProjects.value.filter((p) => p.path !== path),
  ].slice(0, MAX_RECENT_PROJECTS)

  const s = await getStore()
  await s.set("recentProjects", recentProjects.value)
}

async function fetchTree(root: string): Promise<TreeNode[]> {
  const { excludePatterns, loadSettings } = useSettingsStore()
  await loadSettings()
  return invoke<TreeNode[]>("read_dir_tree", {
    root,
    exclude: excludePatterns.value,
  })
}

async function openProject(path: string) {
  tree.value = await fetchTree(path)
  rootPath.value = path
  openTabs.value = []
  activeTab.value = null
  fileCache.clear()
  await rememberProject(path)
}

async function pickProject(): Promise<boolean> {
  const selected = await open({ directory: true, multiple: false })
  if (typeof selected !== "string") return false
  await openProject(selected)
  return true
}

async function refreshTree() {
  if (!rootPath.value) return
  tree.value = await fetchTree(rootPath.value)
  fileCache.clear()
}

function collectFiles(nodes: TreeNode[], acc: string[]) {
  for (const node of nodes) {
    if (node.isDir) collectFiles(node.children, acc)
    else acc.push(node.path)
  }
}

const flatFiles = computed(() => {
  const files: string[] = []
  collectFiles(tree.value, files)
  return files
})

async function readFile(path: string): Promise<string> {
  const cached = fileCache.get(path)
  if (cached !== undefined) return cached
  const content = await invoke<string>("read_file", {
    root: rootPath.value,
    path,
  })
  fileCache.set(path, content)
  return content
}

function openFile(path: string) {
  if (!openTabs.value.includes(path)) {
    openTabs.value = [...openTabs.value, path]
  }
  activeTab.value = path
}

function closeTab(path: string) {
  const index = openTabs.value.indexOf(path)
  openTabs.value = openTabs.value.filter((tab) => tab !== path)

  if (activeTab.value !== path) return
  const fallback =
    openTabs.value[Math.min(index, openTabs.value.length - 1)] ?? null
  activeTab.value = fallback
}

function revealComment(path: string, line: number) {
  openFile(path)
  pendingReveal.value = { path, line }
}

function consumeReveal() {
  const reveal = pendingReveal.value
  pendingReveal.value = null
  return reveal
}

export function useProjectStore() {
  return {
    rootPath,
    projectName,
    tree,
    flatFiles,
    recentProjects,
    openTabs,
    activeTab,
    pendingReveal,
    loadRecentProjects,
    openProject,
    pickProject,
    refreshTree,
    readFile,
    openFile,
    closeTab,
    revealComment,
    consumeReveal,
  }
}
