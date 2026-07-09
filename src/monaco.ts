import * as monaco from "monaco-editor"
import editorWorker from "monaco-editor/esm/vs/editor/editor.worker?worker"
import jsonWorker from "monaco-editor/esm/vs/language/json/json.worker?worker"
import cssWorker from "monaco-editor/esm/vs/language/css/css.worker?worker"
import htmlWorker from "monaco-editor/esm/vs/language/html/html.worker?worker"
import tsWorker from "monaco-editor/esm/vs/language/typescript/ts.worker?worker"

self.MonacoEnvironment = {
  getWorker(_workerId: string, label: string) {
    if (label === "json") return new jsonWorker()
    if (["css", "scss", "less"].includes(label)) return new cssWorker()
    if (["html", "handlebars", "razor"].includes(label)) return new htmlWorker()
    if (["typescript", "javascript"].includes(label)) return new tsWorker()
    return new editorWorker()
  },
}

// Preview is read-only; validation squiggles are just noise.
const noValidation = { noSemanticValidation: true, noSyntaxValidation: true }
monaco.typescript.typescriptDefaults.setDiagnosticsOptions(noValidation)
monaco.typescript.javascriptDefaults.setDiagnosticsOptions(noValidation)
monaco.json.jsonDefaults.setDiagnosticsOptions({ validate: false })

monaco.editor.defineTheme("plateau-dark", {
  base: "vs-dark",
  inherit: true,
  rules: [],
  colors: {
    "editor.background": "#0d1117",
    "editorGutter.background": "#0d1117",
    "editorLineNumber.foreground": "#4b5563",
    "editorLineNumber.activeForeground": "#9ca3af",
  },
})

const EXTENSION_OVERRIDES: Record<string, string> = {
  ".vue": "html",
  ".svelte": "html",
  ".heex": "html",
}

export function detectLanguage(path: string): string {
  const name = (path.split("/").pop() ?? path).toLowerCase()
  const dotIndex = name.lastIndexOf(".")
  const ext = dotIndex >= 0 ? name.slice(dotIndex) : ""

  const override = EXTENSION_OVERRIDES[ext]
  if (override) {
    const known = monaco.languages
      .getLanguages()
      .some((lang) => lang.id === override)
    return known ? override : "plaintext"
  }

  for (const lang of monaco.languages.getLanguages()) {
    if (lang.filenames?.some((f) => f.toLowerCase() === name)) return lang.id
    if (ext && lang.extensions?.some((e) => e.toLowerCase() === ext)) {
      return lang.id
    }
  }
  return "plaintext"
}

export { monaco }
