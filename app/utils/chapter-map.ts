import type { Folder, KnowledgeDocument } from '~/types/knowledge'
import { folderPublicPath, orderedFolderEntries } from './folders'

export type ChapterMapNode = {
  id: string
  label: string
  path: string
  orderLabel: string
  description: string | null
  document?: KnowledgeDocument
  documentCount: number
  parentLabel?: string
  children: ChapterMapNode[]
}

export function buildChapterMap(
  root: Folder,
  folders: Folder[],
  documents: KnowledgeDocument[],
): ChapterMapNode {
  function visit(folder: Folder, path: string, orderLabel: string, parentLabel?: string): ChapterMapNode {
    const entries = orderedFolderEntries(
      folders.filter((item) => item.parent_id === folder.id && item.is_visible),
      documents.filter(
        (item) => item.folder_id === folder.id && item.status === 'published',
      ),
    )
    const children: ChapterMapNode[] = entries.map((entry, index) => {
      const childOrder = String(index + 1).padStart(2, '0')
      const childPath = path + '/' + entry.item.slug
      if (entry.kind === 'folder') {
        return visit(entry.item, childPath, childOrder, folder.name)
      }
      return {
        id: entry.item.id,
        label: entry.item.title,
        path: childPath,
        orderLabel: childOrder,
        description: entry.item.description,
        document: entry.item,
        documentCount: 1,
        parentLabel: folder.name,
        children: [],
      }
    })
    const documentCount = children.reduce((sum, child) => sum + child.documentCount, 0)
    return {
      id: folder.id,
      label: folder.name,
      path,
      orderLabel,
      description: folder.description,
      documentCount,
      parentLabel,
      children,
    }
  }
  return visit(root, folderPublicPath(root.id, folders), '00')
}

export function flattenMapDocuments(root: ChapterMapNode): ChapterMapNode[] {
  const result: ChapterMapNode[] = []
  function walk(node: ChapterMapNode) {
    if (node.document) result.push(node)
    for (const child of node.children) walk(child)
  }
  walk(root)
  return result
}

export function findAncestorFolderIds(
  root: ChapterMapNode,
  targetId: string,
): string[] {
  const trail: string[] = []
  function search(node: ChapterMapNode): boolean {
    if (node.id === targetId) return true
    for (const child of node.children) {
      if (search(child)) {
        if (!node.document && node.id !== root.id) trail.push(node.id)
        return true
      }
    }
    return false
  }
  search(root)
  return trail
}
