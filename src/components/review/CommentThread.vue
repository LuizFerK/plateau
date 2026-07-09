<script setup lang="ts">
import { ref } from "vue"
import Button from "../Button.vue"
import CommentBox from "./CommentBox.vue"
import { useReviewStore } from "../../stores/reviewStore"
import type { ReviewComment } from "../../types"

const props = defineProps<{
  comment: ReviewComment
  showLocation?: boolean
}>()

const { updateComment, deleteComment, toggleResolved, locationLabel } =
  useReviewStore()

const editing = ref(false)

async function saveEdit(body: string) {
  await updateComment(props.comment.id, body)
  editing.value = false
}
</script>

<template>
  <div
    rounded-lg
    border
    border-gray-700
    bg-gray-900
    overflow-hidden
    :class="comment.resolved ? 'opacity-50' : ''"
  >
    <div flex items-center gap-2 px-3 py-1.5 bg-gray-950 border-b border-gray-800>
      <div
        :class="comment.resolved ? 'i-lucide-check-circle-2 text-emerald-500' : 'i-lucide-message-square text-gray-500'"
        text-sm
      ></div>
      <span v-if="showLocation" text-xs text-gray-400 font-mono>
        {{ locationLabel(comment) }}
      </span>
      <span v-if="comment.type === 'selection'" text-xs text-gray-600>selection</span>
      <span v-if="comment.resolved" text-xs text-emerald-500>resolved</span>
      <div flex-1></div>
      <Button
        :icon="comment.resolved ? 'i-lucide-undo-2' : 'i-lucide-check'"
        variant="secondary"
        px-1.5="!"
        py-1="!"
        :title="comment.resolved ? 'Reopen' : 'Resolve'"
        @click="toggleResolved(comment.id)"
      />
      <Button
        icon="i-lucide-pencil"
        variant="secondary"
        px-1.5="!"
        py-1="!"
        title="Edit"
        @click="editing = !editing"
      />
      <Button
        icon="i-lucide-trash-2"
        variant="secondary"
        px-1.5="!"
        py-1="!"
        title="Delete"
        @click="deleteComment(comment.id)"
      />
    </div>

    <pre
      v-if="comment.snippet"
      m-0
      px-3
      py-2
      text-xs
      text-gray-500
      bg-gray-950
      border-b
      border-gray-800
      overflow-x-auto
      >{{ comment.snippet }}</pre
    >

    <div v-if="editing" p-3>
      <CommentBox
        :initial-body="comment.body"
        @save="saveEdit"
        @cancel="editing = false"
      />
    </div>
    <pre
      v-else
      m-0
      px-3
      py-2
      text-sm
      text-gray-300
      whitespace-pre-wrap
      break-words
      font-mono
      >{{ comment.body }}</pre
    >
  </div>
</template>
