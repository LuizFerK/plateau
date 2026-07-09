<script setup lang="ts">
import { computed, ref } from "vue"
import { useRouter } from "vue-router"
import { invoke } from "@tauri-apps/api/core"
import Button from "../components/Button.vue"
import CommentThread from "../components/review/CommentThread.vue"
import { useProjectStore } from "../stores/projectStore"
import { useReviewStore } from "../stores/reviewStore"
import type { ReviewComment } from "../types"

const router = useRouter()
const { rootPath, projectName, revealComment } = useProjectStore()
const { comments, commentsByFile, locationLabel, exportMarkdown } =
  useReviewStore()

const feedback = ref<string | null>(null)
let feedbackTimer: ReturnType<typeof setTimeout> | null = null

const openCount = computed(
  () => comments.value.filter((comment) => !comment.resolved).length,
)
const resolvedCount = computed(() => comments.value.length - openCount.value)

function showFeedback(message: string) {
  feedback.value = message
  if (feedbackTimer) clearTimeout(feedbackTimer)
  feedbackTimer = setTimeout(() => (feedback.value = null), 3000)
}

async function copyMarkdown() {
  await navigator.clipboard.writeText(exportMarkdown(projectName.value))
  showFeedback("Markdown copied to clipboard")
}

async function saveMarkdown() {
  if (!rootPath.value) return
  const path = `${rootPath.value}/review.md`
  await invoke("write_file", {
    path,
    contents: exportMarkdown(projectName.value),
  })
  showFeedback(`Saved to ${path}`)
}

function goToComment(comment: ReviewComment) {
  revealComment(comment.filePath, comment.startLine)
  router.push("/review")
}
</script>

<template>
  <div h-full flex flex-col overflow-hidden>
    <div
      flex
      items-center
      gap-3
      px-6
      py-4
      border-b
      border-gray-800
      shrink-0
    >
      <div i-lucide-list-checks text-xl text-emerald-500></div>
      <h1 text-lg font-semibold text-white>Review summary</h1>
      <span text-sm text-gray-500>
        {{ openCount }} open · {{ resolvedCount }} resolved
      </span>
      <div flex-1></div>
      <span v-if="feedback" text-xs text-emerald-500>{{ feedback }}</span>
      <Button
        icon="i-lucide-clipboard-copy text-lg"
        variant="secondary"
        :disabled="!comments.length"
        @click="copyMarkdown"
      >
        Copy markdown
      </Button>
      <Button
        icon="i-lucide-file-down text-lg"
        variant="primary"
        :disabled="!comments.length"
        @click="saveMarkdown"
      >
        Save review.md
      </Button>
    </div>

    <div flex-1 overflow-y-auto px-6 py-5>
      <div
        v-if="!comments.length"
        h-full
        flex
        flex-col
        items-center
        justify-center
        gap-3
        text-gray-600
      >
        <div i-lucide-message-square-dashed text-4xl></div>
        <span text-sm>No comments yet</span>
      </div>

      <div v-else flex flex-col gap-8 max-w-4xl mx-auto>
        <section v-for="[filePath, fileList] in commentsByFile" :key="filePath">
          <div flex items-center gap-2 pb-3>
            <div i-lucide-file text-sm text-gray-500></div>
            <span text-sm font-semibold text-gray-300 font-mono>{{ filePath }}</span>
            <span text-xs text-gray-600>{{ fileList.length }} comment(s)</span>
          </div>
          <div flex flex-col gap-3>
            <div v-for="comment in fileList" :key="comment.id" flex gap-2>
              <button
                shrink-0
                h-fit
                px-2
                py-1
                rounded
                text-xs
                font-mono
                cursor-pointer
                bg-gray-800
                text-gray-400
                hover:text-emerald-400
                hover:bg-gray-700
                transition-colors
                title="Go to file"
                @click="goToComment(comment)"
              >
                {{ locationLabel(comment) }}
              </button>
              <div flex-1 min-w-0>
                <CommentThread :comment="comment" />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
