# Plateau

Local code reviewer. Open a project folder, browse files with syntax-highlighted previews, and leave GitHub-style review comments on lines, line ranges, or text selections. A summary screen groups every comment by file, lets you resolve, edit, or delete them, and exports the whole review as markdown for an AI agent to read.

Built with Tauri 2, Vue 3, TypeScript, UnoCSS, and Monaco Editor.

## Development

```sh
nix develop
bun install
bun run tauri dev
```

## Build

```sh
bun run tauri build
```
