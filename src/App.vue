<script setup lang="ts">
import { ref, onMounted, onUnmounted } from "vue"
import { useRoute, useRouter } from "vue-router"
import Navbar from "./components/Navbar.vue"
import QuickOpen from "./components/QuickOpen.vue"
import { useProjectStore } from "./stores/projectStore"
import { useReviewStore } from "./stores/reviewStore"
import { useSettingsStore } from "./stores/settingsStore"

const route = useRoute()
const router = useRouter()
const navbarVisible = ref(true)
const quickOpenVisible = ref(false)

const { rootPath, projectName } = useProjectStore()
const { comments } = useReviewStore()
const { loadSettings } = useSettingsStore()

onMounted(() => loadSettings())

function handleShortcuts(e: KeyboardEvent) {
  if (!(e.ctrlKey || e.metaKey)) return

  if (!e.shiftKey) {
    // Ctrl+B -> toggle navbar
    if (e.key === "b") {
      e.preventDefault()
      navbarVisible.value = !navbarVisible.value
      return
    }
    // Ctrl+P -> quick open
    if (e.key === "p" && rootPath.value) {
      e.preventDefault()
      quickOpenVisible.value = !quickOpenVisible.value
      return
    }
    return
  }

  // Ctrl+Shift shortcuts for navigation
  switch (e.key.toLowerCase()) {
    case "o":
      e.preventDefault()
      router.push("/")
      break
    case "e":
      e.preventDefault()
      router.push("/review")
      break
    case "d":
      e.preventDefault()
      router.push("/summary")
      break
    case "s":
      e.preventDefault()
      router.push("/settings")
      break
    case "f":
      e.preventDefault()
      router.push("/search")
      break
  }
}

onMounted(() => document.addEventListener("keydown", handleShortcuts))
onUnmounted(() => document.removeEventListener("keydown", handleShortcuts))
</script>

<template>
  <div flex h-screen bg-gray-950 overflow-hidden>
    <aside
      v-if="route.path !== '/'"
      :style="{ marginLeft: navbarVisible ? '0' : '-16rem' }"
      transition-all
      duration-200
      ease-in-out
      shrink-0
      flex
    >
      <Navbar />
    </aside>
    <div w-full min-w-0 overflow-hidden bg-gray="900/20" flex flex-col>
      <div flex-1 min-h-0 overflow-hidden>
        <RouterView />
      </div>

      <!-- Status bar -->
      <div
        v-if="route.path !== '/'"
        h-8
        border-t
        border-gray-800
        flex
        items-center
        justify-between
        px-4
        text-xs
        text-gray-500
        shrink-0
      >
        <div flex items-center gap-2>
          <template v-if="rootPath">
            <div w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse></div>
            {{ projectName }}
          </template>
          <template v-else>
            <div w-1.5 h-1.5 rounded-full bg-gray-600></div>
            No project open
          </template>
        </div>
        <div>{{ comments.length }} comment{{ comments.length === 1 ? "" : "s" }}</div>
      </div>
    </div>
    <QuickOpen :open="quickOpenVisible" @close="quickOpenVisible = false" />
  </div>
</template>

<style>
body {
  margin: 0;
  font-family: 'JetBrainsMono Nerd Font', 'JetBrains Mono', monospace;
}
button {
  border: none;
  background: none;
}
</style>
