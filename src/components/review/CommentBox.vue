<script setup lang="ts">
import { onMounted, ref } from "vue"
import Button from "../Button.vue"

const props = withDefaults(
  defineProps<{
    initialBody?: string
    placeholder?: string
  }>(),
  {
    initialBody: "",
    placeholder: "Leave a comment (markdown)...",
  },
)

const emit = defineEmits<{
  save: [body: string]
  cancel: []
}>()

const body = ref(props.initialBody)
const textarea = ref<HTMLTextAreaElement | null>(null)

onMounted(() => {
  textarea.value?.focus()
  autoGrow()
})

function autoGrow() {
  const el = textarea.value
  if (!el) return
  el.style.height = "auto"
  el.style.height = `${el.scrollHeight}px`
}

function save() {
  const trimmed = body.value.trim()
  if (trimmed) emit("save", trimmed)
}

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault()
    save()
  }
  if (e.key === "Escape") {
    e.preventDefault()
    emit("cancel")
  }
}
</script>

<template>
  <div flex flex-col gap-2>
    <textarea
      ref="textarea"
      v-model="body"
      :placeholder="placeholder"
      rows="3"
      w-full
      px-3
      py-2
      rounded-lg
      bg-gray-950
      border
      border-gray-700
      text-sm
      text-gray-200
      font-mono
      resize-none
      overflow-hidden
      outline-none
      focus:border-violet-500
      @keydown="handleKeydown"
      @input="autoGrow"
    ></textarea>
    <div flex items-center gap-2>
      <span text-xs text-gray-600>Ctrl+Enter to save, Esc to cancel</span>
      <div flex-1></div>
      <Button variant="secondary" @click="emit('cancel')">Cancel</Button>
      <Button variant="primary" :disabled="!body.trim()" @click="save">Save</Button>
    </div>
  </div>
</template>
