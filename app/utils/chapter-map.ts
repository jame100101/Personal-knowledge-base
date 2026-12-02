import type { Folder, KnowledgeDocument } from '~/types/knowledge'
import { folderPublicPath, orderedFolderEntries } from './folders'

export type ChapterMapNode = {
  id: string
  label: string
  path: string
  description: string | null
  document?: KnowledgeDocument
  children: ChapterMapNode[]
}

export function buildChapterMap(
  root: Folder,
  folders: Folder[],
  documents: KnowledgeDocument[],
) {
  function visit(folder: Folder, path: string): ChapterMapNode {
    const entries = orderedFolderEntries(
      folders.filter((item) => item.parent_id === folder.id && item.is_visible),
      documents.filter(
        (item) => item.folder_id === folder.id && item.status === 'published',
      ),
    )
    return {
      id: folder.id,
      label: folder.name,
      path,
      description: folder.description,
      children: entries.map((entry) => {
        const childPath = path + '/' + entry.item.slug
        if (entry.kind === 'folder') return visit(entry.item, childPath)
        return {
          id: entry.item.id,
          label: entry.item.title,
          path: childPath,
          description: entry.item.description,
          document: entry.item,
          children: [],
        }
      }),
    }
  }
  return visit(root, folderPublicPath(root.id, folders))
}
