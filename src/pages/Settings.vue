<script setup lang="ts">
import { onMounted, ref } from "vue"
import Button from "../components/Button.vue"
import { useSettingsStore } from "../stores/settingsStore"
import { useProjectStore } from "../stores/projectStore"

const { excludePatterns, loadSettings, addExcludePattern, removeExcludePattern } =
  useSettingsStore()
const { rootPath, refreshTree } = useProjectStore()

const newPattern = ref("")

onMounted(() => loadSettings())

async function applyTreeRefresh() {
  if (rootPath.value) await refreshTree()
}

async function addPattern() {
  if (!newPattern.value.trim()) return
  await addExcludePattern(newPattern.value)
  newPattern.value = ""
  await applyTreeRefresh()
}

async function removePattern(pattern: string) {
  await removeExcludePattern(pattern)
  await applyTreeRefresh()
}
</script>

<template>
  <div h-full flex flex-col overflow-hidden>
    <div flex items-center gap-3 px-6 py-4 border-b border-gray-800 shrink-0>
      <div i-lucide-settings text-xl text-emerald-500></div>
      <h1 text-lg font-semibold text-white>Settings</h1>
    </div>

    <div flex-1 overflow-y-auto px-6 py-6>
      <section max-w-2xl mx-auto flex flex-col gap-4>
        <div>
          <h2 text-base font-semibold text-gray-200>File explorer exclusions</h2>
          <p text-sm text-gray-500 pt-1>
            Glob patterns hidden from the file tree and project search, one per
            entry. Same syntax as .gitignore, e.g.
            <code text-gray-400 bg-gray-800 px-1 rounded>**/__pycache__</code>
            applies at any depth.
          </p>
        </div>

        <div flex gap-2>
          <input
            v-model="newPattern"
            placeholder="**/__pycache__"
            flex-1
            px-3
            py-2
            rounded-lg
            bg-gray-950
            border
            border-gray-700
            text-sm
            text-gray-200
            font-mono
            outline-none
            focus:border-emerald-500
            @keydown.enter="addPattern"
          />
          <Button
            icon="i-lucide-plus"
            variant="primary"
            :disabled="!newPattern.trim()"
            @click="addPattern"
          >
            Add
          </Button>
        </div>

        <div v-if="excludePatterns.length" flex flex-col gap-1>
          <div
            v-for="pattern in excludePatterns"
            :key="pattern"
            flex
            items-center
            gap-2
            px-3
            py-1.5
            rounded-lg
            bg-gray-900
            border
            border-gray-800
          >
            <div i-lucide-eye-off text-sm text-gray-600></div>
            <span text-sm text-gray-300 font-mono>{{ pattern }}</span>
            <div flex-1></div>
            <Button
              icon="i-lucide-trash-2"
              variant="secondary"
              px-1.5="!"
              py-1="!"
              title="Remove pattern"
              @click="removePattern(pattern)"
            />
          </div>
        </div>
        <p v-else text-sm text-gray-600>No exclusions configured.</p>
      </section>
    </div>
  </div>
</template>
