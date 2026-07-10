<script setup lang="ts">
import { onMounted, ref } from "vue"
import { useRouter } from "vue-router"
import Button from "../components/Button.vue"
import { useProjectStore } from "../stores/projectStore"
import { useReviewStore } from "../stores/reviewStore"

const router = useRouter()
const { rootPath, recentProjects, loadRecentProjects, pickProject, openProject } =
  useProjectStore()
const { loadReview } = useReviewStore()

const error = ref<string | null>(null)

onMounted(() => loadRecentProjects())

async function openWithDialog() {
  error.value = null
  try {
    if (!(await pickProject())) return
    if (rootPath.value) await loadReview(rootPath.value)
    router.push("/review")
  } catch (e) {
    error.value = String(e)
  }
}

async function openRecent(path: string) {
  error.value = null
  try {
    await openProject(path)
    await loadReview(path)
    router.push("/review")
  } catch (e) {
    error.value = String(e)
  }
}
</script>

<template>
  <div h-full flex flex-col items-center justify-center gap-8 px-6>
    <div flex flex-col items-center gap-3>
      <img src="/logo.png" w-16 rounded="[15%]" shadow-lg shadow-violet="500/20" />
      <h1 text-2xl font-semibold italic text-white>Plateau</h1>
      <p text-sm text-gray-500>Open a project folder to start reviewing.</p>
    </div>

    <Button icon="i-lucide-folder-open text-lg" variant="primary" px-6 py-3 @click="openWithDialog">
      Open folder
    </Button>

    <p v-if="error" text-sm text-red-400 max-w-md text-center>{{ error }}</p>

    <div v-if="recentProjects.length" w-full max-w-md flex flex-col gap-1>
      <span text-xs text-gray-600 uppercase tracking-wide px-3 pb-2>Recent projects</span>
      <button
        v-for="project in recentProjects"
        :key="project.path"
        flex
        items-center
        gap-3
        px-3
        py-2
        rounded-lg
        text-left
        cursor-pointer
        text-gray-400
        hover:text-gray-200
        hover:bg-white
        hover:bg-opacity-5
        transition-colors
        @click="openRecent(project.path)"
      >
        <div i-lucide-folder text-lg shrink-0></div>
        <div flex flex-col min-w-0>
          <span text-sm truncate>{{ project.name }}</span>
          <span text-xs text-gray-600 truncate>{{ project.path }}</span>
        </div>
      </button>
    </div>
  </div>
</template>
