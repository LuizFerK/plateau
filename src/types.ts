export interface TreeNode {
  name: string
  path: string
  isDir: boolean
  children: TreeNode[]
}

export type CommentType = "selection" | "line" | "range"

export interface ReviewComment {
  id: string
  filePath: string
  type: CommentType
  startLine: number
  endLine: number
  startColumn?: number
  endColumn?: number
  snippet?: string
  body: string
  resolved: boolean
  createdAt: string
  updatedAt: string
}

export interface RecentProject {
  path: string
  name: string
  lastOpenedAt: string
}

export interface CommentDraft {
  type: CommentType
  startLine: number
  endLine: number
  startColumn?: number
  endColumn?: number
  snippet?: string
}
