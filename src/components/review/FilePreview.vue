<script setup lang="ts">
import { ref, reactive, watch, onMounted, onBeforeUnmount, nextTick } from "vue"
import { monaco, detectLanguage } from "../../monaco"
import CommentBox from "./CommentBox.vue"
import CommentThread from "./CommentThread.vue"
import { useProjectStore } from "../../stores/projectStore"
import { useReviewStore } from "../../stores/reviewStore"
import type { CommentDraft, ReviewComment } from "../../types"

const props = defineProps<{
  filePath: string
}>()

const { readFile, pendingReveal, consumeReveal } = useProjectStore()
const { comments, fileComments, addComment } = useReviewStore()

const editorContainer = ref<HTMLElement | null>(null)
const loadError = ref<string | null>(null)
const draft = ref<CommentDraft | null>(null)
const overlayWidgets = ref<{ key: string; top: number }[]>([])
const overlayLeft = ref(0)

let editor: monaco.editor.IStandaloneCodeEditor | null = null
let currentPath: string | null = null

const models = new Map<string, monaco.editor.ITextModel>()
const viewStates = new Map<string, monaco.editor.ICodeEditorViewState | null>()

let commentDecorations: monaco.editor.IEditorDecorationsCollection | null = null
let hoverGlyphDecoration: monaco.editor.IEditorDecorationsCollection | null = null
let dragDecoration: monaco.editor.IEditorDecorationsCollection | null = null

let zoneIds: string[] = []
const zoneRefs = new Map<string, { zone: monaco.editor.IViewZone; id: string }>()
const widgetHeights = new Map<string, number>()
const observedEls = new Map<Element, string>()

let dragging = false
let dragStartLine = 0
let dragEndLine = 0

let selectionButton: HTMLElement | null = null
let selectionWidget: monaco.editor.IContentWidget | null = null
let selectionPosition: monaco.IPosition | null = null

const resizeObserver = new ResizeObserver((entries) => {
  for (const entry of entries) {
    const key = observedEls.get(entry.target)
    if (!key) continue
    syncZoneHeight(key, (entry.target as HTMLElement).offsetHeight)
  }
})

function commentFor(key: string): ReviewComment | undefined {
  return comments.value.find((comment) => comment.id === key)
}

function syncZoneHeight(key: string, height: number) {
  if (!editor || height <= 0 || widgetHeights.get(key) === height) return
  widgetHeights.set(key, height)
  const zoneRef = zoneRefs.get(key)
  if (!zoneRef) return
  zoneRef.zone.heightInPx = height
  editor.changeViewZones((accessor) => accessor.layoutZone(zoneRef.id))
}

function registerWidget(key: string, el: HTMLElement | null) {
  if (!el) return
  observedEls.set(el, key)
  resizeObserver.observe(el)
  syncZoneHeight(key, el.offsetHeight)
}

function rebuildZones() {
  if (!editor) return
  const items = fileComments(props.filePath).map((comment) => ({
    key: comment.id,
    afterLine: comment.endLine,
  }))
  if (draft.value) {
    items.push({ key: "draft", afterLine: draft.value.endLine })
  }

  for (const el of observedEls.keys()) resizeObserver.unobserve(el)
  observedEls.clear()

  editor.changeViewZones((accessor) => {
    zoneIds.forEach((id) => accessor.removeZone(id))
    zoneIds = []
    zoneRefs.clear()

    const widgets: { key: string; top: number }[] = []
    for (const item of items) {
      const widget = reactive({ key: item.key, top: -9999 })
      const zone: monaco.editor.IViewZone = {
        afterLineNumber: item.afterLine,
        heightInPx: widgetHeights.get(item.key) ?? 160,
        domNode: document.createElement("div"),
        onDomNodeTop: (top: number) => {
          widget.top = top
        },
      }
      const id = accessor.addZone(zone)
      zoneIds.push(id)
      zoneRefs.set(item.key, { zone, id })
      widgets.push(widget)
    }
    overlayWidgets.value = widgets
  })
}

function applyCommentDecorations() {
  if (!editor || !commentDecorations) return
  const decorations: monaco.editor.IModelDeltaDecoration[] = []
  for (const comment of fileComments(props.filePath)) {
    decorations.push({
      range: new monaco.Range(comment.startLine, 1, comment.endLine, 1),
      options: {
        isWholeLine: true,
        className: comment.resolved
          ? "comment-line-resolved"
          : "comment-line-highlight",
      },
    })
    if (
      comment.type === "selection" &&
      comment.startColumn != null &&
      comment.endColumn != null
    ) {
      decorations.push({
        range: new monaco.Range(
          comment.startLine,
          comment.startColumn,
          comment.endLine,
          comment.endColumn,
        ),
        options: { className: "comment-inline-highlight" },
      })
    }
  }
  commentDecorations.set(decorations)
}

function setHoverGlyph(line: number | null) {
  if (!hoverGlyphDecoration) return
  if (line === null) {
    hoverGlyphDecoration.clear()
    return
  }
  hoverGlyphDecoration.set([
    {
      range: new monaco.Range(line, 1, line, 1),
      options: { glyphMarginClassName: "add-comment-glyph" },
    },
  ])
}

function setDragHighlight() {
  if (!dragDecoration) return
  if (!dragging) {
    dragDecoration.clear()
    return
  }
  const start = Math.min(dragStartLine, dragEndLine)
  const end = Math.max(dragStartLine, dragEndLine)
  dragDecoration.set([
    {
      range: new monaco.Range(start, 1, end, 1),
      options: { isWholeLine: true, className: "comment-drag-highlight" },
    },
  ])
}

function finishDrag() {
  if (!dragging) return
  dragging = false
  setDragHighlight()
  const start = Math.min(dragStartLine, dragEndLine)
  const end = Math.max(dragStartLine, dragEndLine)
  draft.value =
    start === end
      ? { type: "line", startLine: start, endLine: end }
      : { type: "range", startLine: start, endLine: end }
}

function handleDocumentMouseUp() {
  finishDrag()
}

function createSelectionDraft() {
  if (!editor) return
  const selection = editor.getSelection()
  const model = editor.getModel()
  if (!selection || selection.isEmpty() || !model) return
  draft.value = {
    type: "selection",
    startLine: selection.startLineNumber,
    endLine: selection.endLineNumber,
    startColumn: selection.startColumn,
    endColumn: selection.endColumn,
    snippet: model.getValueInRange(selection),
  }
  editor.setSelection(
    new monaco.Selection(
      selection.endLineNumber,
      selection.endColumn,
      selection.endLineNumber,
      selection.endColumn,
    ),
  )
}

function setupSelectionWidget() {
  if (!editor) return
  selectionButton = document.createElement("div")
  selectionButton.className = "selection-comment-button"
  selectionButton.textContent = "+ Comment"
  selectionButton.addEventListener("mousedown", (e) => {
    e.preventDefault()
    e.stopPropagation()
    createSelectionDraft()
  })

  selectionWidget = {
    getId: () => "plateau.selectionCommentButton",
    getDomNode: () => selectionButton!,
    getPosition: () =>
      selectionPosition
        ? {
            position: selectionPosition,
            preference: [
              monaco.editor.ContentWidgetPositionPreference.BELOW,
              monaco.editor.ContentWidgetPositionPreference.ABOVE,
            ],
          }
        : null,
  }
  editor.addContentWidget(selectionWidget)

  editor.onDidChangeCursorSelection((e) => {
    selectionPosition = e.selection.isEmpty()
      ? null
      : e.selection.getEndPosition()
    if (editor && selectionWidget) editor.layoutContentWidget(selectionWidget)
  })
}

function setupMouseHandlers() {
  if (!editor) return

  editor.onMouseMove((e) => {
    if (dragging) {
      if (e.target.position) {
        dragEndLine = e.target.position.lineNumber
        setDragHighlight()
      }
      return
    }
    const type = e.target.type
    const isGutter =
      type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
      type === monaco.editor.MouseTargetType.GUTTER_LINE_NUMBERS ||
      type === monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS
    setHoverGlyph(isGutter && e.target.position ? e.target.position.lineNumber : null)
  })

  editor.onMouseLeave(() => {
    if (!dragging) setHoverGlyph(null)
  })

  editor.onMouseDown((e) => {
    if (
      e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN &&
      e.target.position
    ) {
      dragging = true
      dragStartLine = e.target.position.lineNumber
      dragEndLine = dragStartLine
      setDragHighlight()
      e.event.preventDefault()
      e.event.stopPropagation()
    }
  })

  editor.onMouseUp(() => finishDrag())
}

async function showFile(path: string) {
  if (!editor) return
  loadError.value = null
  draft.value = null

  let content: string
  try {
    content = await readFile(path)
  } catch (e) {
    loadError.value = String(e)
    return
  }

  let model = models.get(path)
  if (!model) {
    model = monaco.editor.createModel(content, detectLanguage(path))
    models.set(path, model)
  }

  if (currentPath && currentPath !== path) {
    viewStates.set(currentPath, editor.saveViewState())
  }
  editor.setModel(model)
  const viewState = viewStates.get(path)
  if (viewState) editor.restoreViewState(viewState)
  currentPath = path

  applyCommentDecorations()
  rebuildZones()
  handleReveal()
}

function handleReveal() {
  if (!editor) return
  const reveal = pendingReveal.value
  if (!reveal || reveal.path !== props.filePath) return
  consumeReveal()
  nextTick(() => editor?.revealLineInCenter(reveal.line))
}

async function saveDraft(body: string) {
  if (!draft.value) return
  await addComment(props.filePath, draft.value, body)
  draft.value = null
}

onMounted(() => {
  if (!editorContainer.value) return

  editor = monaco.editor.create(editorContainer.value, {
    value: "",
    readOnly: true,
    domReadOnly: true,
    theme: "plateau-dark",
    glyphMargin: true,
    automaticLayout: true,
    fontSize: 14,
    fontFamily: "'JetBrainsMono Nerd Font', 'JetBrains Mono', monospace",
    scrollBeyondLastLine: false,
    renderLineHighlight: "none",
    minimap: { enabled: false },
    contextmenu: false,
    occurrencesHighlight: "off",
    readOnlyMessage: { value: "Preview only — add a comment instead" },
  })

  commentDecorations = editor.createDecorationsCollection()
  hoverGlyphDecoration = editor.createDecorationsCollection()
  dragDecoration = editor.createDecorationsCollection()

  overlayLeft.value = editor.getLayoutInfo().contentLeft
  editor.onDidLayoutChange((layout) => {
    overlayLeft.value = layout.contentLeft
  })

  setupMouseHandlers()
  setupSelectionWidget()
  document.addEventListener("mouseup", handleDocumentMouseUp)

  showFile(props.filePath)
})

watch(
  () => props.filePath,
  (path) => showFile(path),
)

watch(comments, () => {
  applyCommentDecorations()
  rebuildZones()
})

watch(draft, () => rebuildZones())

watch(pendingReveal, () => handleReveal())

onBeforeUnmount(() => {
  document.removeEventListener("mouseup", handleDocumentMouseUp)
  resizeObserver.disconnect()
  for (const model of models.values()) model.dispose()
  models.clear()
  editor?.dispose()
})
</script>

<template>
  <div relative h-full w-full overflow-hidden>
    <div
      v-if="loadError"
      h-full
      flex
      flex-col
      items-center
      justify-center
      gap-2
      text-gray-500
    >
      <div i-lucide-file-x text-3xl></div>
      <span text-sm>{{ loadError }}</span>
    </div>

    <div v-show="!loadError" ref="editorContainer" h-full w-full></div>

    <div v-show="!loadError" absolute inset-0 pointer-events-none overflow-hidden>
      <div
        v-for="widget in overlayWidgets"
        :key="widget.key"
        :ref="(el) => registerWidget(widget.key, el as HTMLElement | null)"
        absolute
        pointer-events-auto
        :style="{ top: widget.top + 'px', left: overlayLeft + 'px', right: '20px' }"
      >
        <div py-2 pr-4>
          <div
            v-if="widget.key === 'draft' && draft"
            rounded-lg
            border
            border-violet-500
            border-opacity-40
            bg-gray-900
            p-3
          >
            <div flex items-center gap-2 pb-2 text-xs text-gray-500>
              <div i-lucide-message-square-plus></div>
              <span font-mono>
                {{
                  draft.startLine === draft.endLine
                    ? `L${draft.startLine}`
                    : `L${draft.startLine}-L${draft.endLine}`
                }}
              </span>
              <span v-if="draft.type === 'selection'">selection</span>
            </div>
            <CommentBox @save="saveDraft" @cancel="draft = null" />
          </div>
          <CommentThread
            v-else-if="commentFor(widget.key)"
            :comment="commentFor(widget.key)!"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style>
.comment-line-highlight {
  background-color: rgba(234, 179, 8, 0.08);
}
.comment-line-resolved {
  background-color: rgba(107, 114, 128, 0.06);
}
.comment-inline-highlight {
  background-color: rgba(234, 179, 8, 0.18);
  border-radius: 2px;
}
.comment-drag-highlight {
  background-color: rgba(139, 92, 246, 0.12);
}

.add-comment-glyph {
  cursor: pointer;
}
.add-comment-glyph::before {
  content: "+";
  display: flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  margin-top: 1px;
  border-radius: 4px;
  background-color: #8b5cf6;
  color: #0d1117;
  font-weight: 700;
  font-size: 14px;
  line-height: 1;
}

.selection-comment-button {
  display: flex;
  align-items: center;
  width: fit-content;
  white-space: nowrap;
  padding: 2px 8px;
  margin-top: 4px;
  border-radius: 6px;
  background-color: #8b5cf6;
  color: #0d1117;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  user-select: none;
  z-index: 10;
}
.selection-comment-button:hover {
  background-color: #a78bfa;
}
</style>
