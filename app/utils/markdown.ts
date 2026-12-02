import hljs from 'highlight.js'
import katex from 'katex'
import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
import taskLists from 'markdown-it-task-lists'
import texmath from 'markdown-it-texmath'
import sanitizeHtml from 'sanitize-html'
import { slugify } from './slug'

export type ParsedMarkdown = {
  content: string
  title: string
  description: string
  slug: string
  tags: string[]
  status: 'draft' | 'published'
  order: number
  folderSuggestion: string
}

function unquoteFrontmatterValue(value: string): string {
  const trimmed = value.trim()
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1)
  }
  return trimmed
}

function splitFrontmatter(source: string): {
  content: string
  data: Record<string, string | string[]>
} {
  const normalized = source.replace(/^\uFEFF/, '')
  if (!normalized.startsWith('---\n') && !normalized.startsWith('---\r\n')) {
    return { content: normalized, data: {} }
  }
  const lines = normalized.split(/\r?\n/)
  const closingIndex = lines.findIndex(
    (line, index) => index > 0 && line.trim() === '---',
  )
  if (closingIndex < 0) throw new Error('缺少 Frontmatter 结束标记')

  const data: Record<string, string | string[]> = {}
  let activeListKey = ''
  for (const line of lines.slice(1, closingIndex)) {
    const listItem = /^\s*-\s+(.+)$/.exec(line)
    if (listItem && activeListKey) {
      const current = data[activeListKey]
      const values = Array.isArray(current) ? current : []
      values.push(unquoteFrontmatterValue(listItem[1]!))
      data[activeListKey] = values
      continue
    }
    const field = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line)
    if (!field) {
      if (line.trim()) throw new Error(`不支持的字段格式：${line.trim()}`)
      continue
    }
    const key = field[1]!
    const rawValue = field[2]!.trim()
    activeListKey = rawValue ? '' : key
    if (!rawValue) {
      data[key] = []
      continue
    }
    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      data[key] = rawValue
        .slice(1, -1)
        .split(',')
        .map(unquoteFrontmatterValue)
        .filter(Boolean)
      continue
    }
    data[key] = unquoteFrontmatterValue(rawValue)
  }
  return {
    content: lines.slice(closingIndex + 1).join('\n'),
    data,
  }
}

function stripUnsafeProtocols(value: string): string {
  return /^(https?:|mailto:|tel:|\/|#)/i.test(value) ? value : '#'
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    }
    return entities[character] || character
  })
}

const md: MarkdownIt = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true,
})
  .use(anchor, {
    slugify: (value: string) => slugify(value) || `section-${Date.now()}`,
  })
  .use(taskLists, { enabled: true, label: true })
  .use(texmath, {
    engine: katex,
    delimiters: 'dollars',
    katexOptions: { trust: false, strict: 'ignore', throwOnError: false },
  })

const languageLabels: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  py: 'Python',
  python: 'Python',
  rs: 'Rust',
  rust: 'Rust',
  sh: 'Shell',
  bash: 'Shell',
  text: 'Text',
}

md.renderer.rules.fence = (tokens: any[], idx: number) => {
  const token = tokens[idx]
  const parts = String(token?.info || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const language = (parts.shift() || 'text').toLowerCase()
  const metadata = Object.fromEntries(
    parts
      .map((part) => /^([a-z][\w-]*)=(.+)$/i.exec(part))
      .filter(Boolean)
      .map((match) => [
        match![1]!.toLowerCase(),
        match![2]!.replace(/^["']|["']$/g, ''),
      ]),
  )

  if (language === 'mermaid') {
    return `<div class="mermaid">${escapeHtml(token?.content || '')}</div>\n`
  }

  const highlighted = hljs.getLanguage(language)
    ? hljs.highlight(token?.content || '', { language }).value
    : hljs.highlightAuto(token?.content || '').value
  const group = metadata.group ? escapeHtml(metadata.group) : ''
  const label = escapeHtml(metadata.label || languageLabels[language] || language)
  const groupAttributes = group
    ? ` data-code-group="${group}" data-code-language="${escapeHtml(language)}" data-code-label="${label}"`
    : ''

  return `<pre class="code-block"${groupAttributes}><div class="code-toolbar"><span>${label}</span><button type="button" class="copy-code" aria-label="复制代码">复制</button></div><code class="hljs">${highlighted}</code></pre>\n`
}

md.renderer.rules.link_open = (
  tokens: any[],
  idx: number,
  options: any,
  _env: any,
  self: any,
) => {
  const href = tokens[idx]?.attrGet('href') || ''
  tokens[idx]?.attrSet('href', stripUnsafeProtocols(href))
  if (/^https?:/i.test(href)) {
    tokens[idx]?.attrSet('target', '_blank')
    tokens[idx]?.attrSet('rel', 'noopener noreferrer')
  }
  return self.renderToken(tokens, idx, options)
}

export function parseFrontmatter(
  source: string,
  filename = 'untitled.md',
): ParsedMarkdown {
  const fallbackTitle = filename.replace(/\.(md|markdown)$/i, '')
  try {
    const parsed = splitFrontmatter(source)
    const data = parsed.data
    const title = String(data.title || fallbackTitle).trim() || fallbackTitle
    const tags = Array.isArray(data.tags)
      ? data.tags
          .map(String)
          .map((item) => item.trim())
          .filter(Boolean)
      : typeof data.tags === 'string'
        ? data.tags
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean)
        : []
    return {
      content: parsed.content.trimStart(),
      title,
      description: String(data.description || ''),
      slug: slugify(String(data.slug || title || fallbackTitle)),
      tags,
      status: data.status === 'published' ? 'published' : 'draft',
      order: Number.isFinite(Number(data.order)) ? Number(data.order) : 0,
      folderSuggestion: String(data.folder || ''),
    }
  } catch (error) {
    throw new Error(
      `Frontmatter 解析失败：${error instanceof Error ? error.message : '格式错误'}`,
      { cause: error },
    )
  }
}

md.renderer.rules.table_open = () => '<div class="table-wrap"><table>\n'
md.renderer.rules.table_close = () => '</table></div>\n'

export function stripLeadingTitle(source: string, title?: string): string {
  if (!title) return source
  const normalizedTitle = title.trim().replace(/\s+/g, ' ')
  const match = source.match(/^\s*#\s+(.+?)\r?\n+/)
  if (!match) return source
  const headingText = match[1]!.replace(/[`*_~]/g, '').trim().replace(/\s+/g, ' ')
  if (headingText !== normalizedTitle) return source
  return source.slice(match[0].length)
}

export function renderMarkdown(source: string): string {
  const raw = md.render(source.replace(/\[\[([^\]]+)\]\]/g, '[$1](#broken-wiki-link)'))
  return sanitizeHtml(raw, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      'img',
      'input',
      'div',
      'span',
      'button',
      'math',
      'semantics',
      'annotation',
      'mrow',
      'mi',
      'mo',
      'mn',
      'msup',
      'mfrac',
    ],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      '*': ['id', 'class', 'aria-label', 'role'],
      a: ['href', 'name', 'target', 'rel', 'class'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
      input: ['type', 'checked', 'disabled'],
      button: ['type', 'class', 'aria-label'],
      pre: [
        'class',
        'id',
        'role',
        'data-code-group',
        'data-code-language',
        'data-code-label',
        'aria-labelledby',
        'hidden',
      ],
      annotation: ['encoding'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https', 'data'] },
    transformTags: {
      img: sanitizeHtml.simpleTransform('img', { loading: 'lazy' }, true),
    },
  })
}

export type MarkdownHeading = {
  level: number
  title: string
  id: string
}

type MarkdownToken = ReturnType<typeof md.parse>[number]
type MapSection = MarkdownHeading & { preview: string }

function plainInline(token: MarkdownToken | undefined): string {
  return (token?.children || [])
    .map((child) => {
      if (child.type === 'text' || child.type === 'code_inline') return child.content
      if (child.type === 'softbreak' || child.type === 'hardbreak') return ' '
      return ''
    })
    .join('')
    .trim()
}

function readHeading(
  token: MarkdownToken,
  inline: MarkdownToken | undefined,
): MarkdownHeading | undefined {
  if (token.type !== 'heading_open') return
  const level = Number(token.tag.slice(1))
  const title = plainInline(inline)
  if (level < 2 || level > 6 || !title) return
  // Reuse the anchor plugin's final ID, including its suffix for repeated titles.
  return { level, title, id: token.attrGet('id') || slugify(title) }
}

export function extractHeadings(source: string): MarkdownHeading[] {
  const tokens = md.parse(source, {})
  const headings: MarkdownHeading[] = []
  tokens.forEach((token, index) => {
    const heading = readHeading(token, tokens[index + 1])
    if (heading) headings.push(heading)
  })
  return headings
}

export function extractMapSections(source: string): MapSection[] {
  const sections: MapSection[] = []
  const tokens = md.parse(source, {})
  let section: MapSection | undefined
  let inList = false
  const listSamples: string[] = []
  let needsListContext = false

  function finalizePreview() {
    if (!section || !needsListContext || !listSamples.length) return
    const merged = `${section.preview} ${listSamples.join('；')}`
    const chars = Array.from(merged)
    section.preview = chars.length > 180 ? chars.slice(0, 180).join('') + '…' : merged
    needsListContext = false
    listSamples.length = 0
  }

  tokens.forEach((token, index) => {
    if (token.type === 'heading_open') {
      finalizePreview()
      inList = false
      const heading = readHeading(token, tokens[index + 1])
      section = heading ? { ...heading, preview: '' } : undefined
      if (section) sections.push(section)
    } else if (
      token.type === 'bullet_list_open' ||
      token.type === 'ordered_list_open'
    ) {
      inList = true
    } else if (
      token.type === 'bullet_list_close' ||
      token.type === 'ordered_list_close'
    ) {
      inList = false
      finalizePreview()
    } else if (section && token.type === 'paragraph_open') {
      const plain = plainInline(tokens[index + 1])
      if (!plain) return
      if (!section.preview) {
        const chars = Array.from(plain)
        section.preview =
          chars.length > 160 ? chars.slice(0, 160).join('') + '…' : plain
        needsListContext = /[:：]$/.test(plain.trim())
        listSamples.length = 0
      } else if (needsListContext && inList && listSamples.length < 2) {
        const cleanItem = plain.replace(/[。；;]+$/, '')
        if (cleanItem) listSamples.push(cleanItem)
        if (listSamples.length >= 2) finalizePreview()
      }
    }
  })
  finalizePreview()
  return sections
}

export function readingTime(source: string): number {
  const latinWords = source.match(/[a-zA-Z0-9]+/g)?.length || 0
  const cjkChars = source.match(/[\u3400-\u9fff]/g)?.length || 0
  return Math.max(1, Math.ceil(latinWords / 220 + cjkChars / 400))
}

export function excerpt(source: string, length = 180): string {
  return source
    .replace(/```[\s\S]*?```/g, '')
    .replace(/[#>*_`[\]()!-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, length)
}
