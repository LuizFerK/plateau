import { ref, computed } from "vue"
import { load } from "@tauri-apps/plugin-store"
import type { CommentDraft, ReviewComment } from "../types"

const STORE_FILE = "reviews.json"

const comments = ref<ReviewComment[]>([])
const projectRoot = ref<string | null>(null)

let store: Awaited<ReturnType<typeof load>> | null = null

async function getStore() {
  if (!store) {
    store = await load(STORE_FILE, { autoSave: true, defaults: {} })
  }
  return store
}

async function persist() {
  if (!projectRoot.value) return
  const s = await getStore()
  await s.set(projectRoot.value, comments.value)
}

async function loadReview(root: string) {
  projectRoot.value = root
  const s = await getStore()
  comments.value = (await s.get<ReviewComment[]>(root)) ?? []
}

async function addComment(filePath: string, draft: CommentDraft, body: string) {
  const now = new Date().toISOString()
  const comment: ReviewComment = {
    id: crypto.randomUUID(),
    filePath,
    ...draft,
    body,
    resolved: false,
    createdAt: now,
    updatedAt: now,
  }
  comments.value = [...comments.value, comment]
  await persist()
  return comment
}

async function updateComment(id: string, body: string) {
  comments.value = comments.value.map((comment) =>
    comment.id === id
      ? { ...comment, body, updatedAt: new Date().toISOString() }
      : comment,
  )
  await persist()
}

async function deleteComment(id: string) {
  comments.value = comments.value.filter((comment) => comment.id !== id)
  await persist()
}

async function toggleResolved(id: string) {
  comments.value = comments.value.map((comment) =>
    comment.id === id
      ? {
          ...comment,
          resolved: !comment.resolved,
          updatedAt: new Date().toISOString(),
        }
      : comment,
  )
  await persist()
}

const commentsByFile = computed(() => {
  const grouped = new Map<string, ReviewComment[]>()
  for (const comment of comments.value) {
    const list = grouped.get(comment.filePath) ?? []
    list.push(comment)
    grouped.set(comment.filePath, list)
  }
  for (const list of grouped.values()) {
    list.sort((a, b) => a.startLine - b.startLine)
  }
  return new Map([...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)))
})

const unresolvedCountByFile = computed(() => {
  const counts = new Map<string, number>()
  for (const comment of comments.value) {
    if (comment.resolved) continue
    counts.set(comment.filePath, (counts.get(comment.filePath) ?? 0) + 1)
  }
  return counts
})

function fileComments(filePath: string): ReviewComment[] {
  return comments.value
    .filter((comment) => comment.filePath === filePath)
    .sort((a, b) => a.startLine - b.startLine)
}

function locationLabel(comment: ReviewComment): string {
  return comment.startLine === comment.endLine
    ? `L${comment.startLine}`
    : `L${comment.startLine}-L${comment.endLine}`
}

function exportMarkdown(projectName: string): string {
  const sections: string[] = [`# Code Review — ${projectName}`]

  for (const [filePath, fileList] of commentsByFile.value) {
    const open = fileList.filter((comment) => !comment.resolved)
    if (open.length === 0) continue

    sections.push(`## ${filePath}`)
    for (const comment of open) {
      const suffix = comment.type === "selection" ? " (selection)" : ""
      const parts = [`### ${locationLabel(comment)}${suffix}`]
      if (comment.snippet) {
        parts.push("```\n" + comment.snippet + "\n```")
      }
      parts.push(comment.body.trim())
      sections.push(parts.join("\n\n"))
    }
  }

  return sections.join("\n\n") + "\n"
}

export function useReviewStore() {
  return {
    comments,
    commentsByFile,
    unresolvedCountByFile,
    loadReview,
    addComment,
    updateComment,
    deleteComment,
    toggleResolved,
    fileComments,
    locationLabel,
    exportMarkdown,
  }
}
