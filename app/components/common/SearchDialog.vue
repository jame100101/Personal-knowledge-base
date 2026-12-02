<script setup lang="ts">
import { CornerDownLeft, FileText, Folder, Search, X } from 'lucide-vue-next'
import {
  buildFolderTree,
  documentPublicPath,
  findFolderPath,
  folderPublicPath,
} from '~/utils/folders'
import { extractHeadings } from '~/utils/markdown'

const { folders, documents, loading, error, load } = useKnowledge()
const { open, query, tag, close } = useSearch()
const { t } = useLocale()
const input = ref<HTMLInputElement>()
const resultsRoot = ref<HTMLElement>()
const active = ref(0)
const composing = ref(false)
const selectedArea = ref<string>('')

const rootAreas = computed(() => buildFolderTree(folders.value, documents.value))
const normalized = computed(() => query.value.trim().toLocaleLowerCase())

function cleanText(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[>*_~|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function buildSnippet(source: string, needle: string): string {
  const plain = cleanText(source)
  if (!needle) return plain.slice(0, 120)
  const index = plain.toLocaleLowerCase().indexOf(needle)
  if (index < 0) return ''
  const start = Math.max(0, index - 28)
  const end = Math.min(plain.length, index + needle.length + 72)
  return `${start > 0 ? '…' : ''}${plain.slice(start, end)}${end < plain.length ? '…' : ''}`
}

const results = computed(() => {
  const q = normalized.value
  const areaId = selectedArea.value

  const matchesArea = (folderId: string | null) => {
    if (!areaId) return true
    const chain = findFolderPath(folderId, folders.value)
    return chain[0]?.id === areaId
  }

  const folderMatches =
    !tag.value && q
      ? folders.value
          .filter((item) => {
            if (!matchesArea(item.id)) return false
            return `${item.name} ${item.description || ''}`
              .toLocaleLowerCase()
              .includes(q)
          })
          .map((item) => {
            const nameLower = item.name.toLocaleLowerCase()
            const score =
              nameLower === q
                ? 120
                : nameLower.startsWith(q)
                  ? 90
                  : nameLower.includes(q)
                    ? 70
                    : 35
            return {
              id: item.id,
              kind: 'folder' as const,
              score,
              title: item.name,
              snippet: item.description || '',
              matchedSection: '',
              path: folderPublicPath(item.id, folders.value),
              trail:
                findFolderPath(item.parent_id, folders.value)
                  .map((f) => f.name)
                  .join(' / ') || t('library'),
            }
          })
          .sort((a, b) => b.score - a.score)
          .slice(0, 5)
      : []

  const publishedDocs = documents.value.filter(
    (item) =>
      item.status === 'published' &&
      matchesArea(item.folder_id) &&
      (!tag.value || item.tags.includes(tag.value)),
  )

  if (!q) {
    const recentDocs = [...publishedDocs]
      .sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at))
      .slice(0, tag.value ? 20 : 5)
      .map((item) => ({
        id: item.id,
        kind: 'document' as const,
        score: 0,
        title: item.title,
        snippet: item.description || item.excerpt || '',
        matchedSection: '',
        path: documentPublicPath(item, folders.value),
        trail:
          findFolderPath(item.folder_id, folders.value)
            .map((f) => f.name)
            .join(' / ') || t('uncategorized'),
      }))
    return [...folderMatches, ...recentDocs]
  }

  const scoredDocs = publishedDocs
    .map((item) => {
      const titleLower = item.title.toLocaleLowerCase()
      const descLower = (item.description || '').toLocaleLowerCase()
      const tagsLower = item.tags.map((entry) => entry.toLocaleLowerCase())
      const contentLower = item.content.toLocaleLowerCase()

      let score = 0
      if (titleLower === q) score += 140
      else if (titleLower.startsWith(q)) score += 105
      else if (titleLower.includes(q)) score += 85

      if (tagsLower.some((entry) => entry === q)) score += 65
      else if (tagsLower.some((entry) => entry.includes(q))) score += 45

      const headings =
        titleLower.includes(q) || contentLower.includes(q)
          ? extractHeadings(item.content)
          : []
      const matchedHeading = headings.find((h) =>
        h.title.toLocaleLowerCase().includes(q),
      )
      if (matchedHeading) score += 50

      if (descLower.includes(q)) score += 28

      const bodyIndex = contentLower.indexOf(q)
      if (bodyIndex >= 0) {
        score += 16
        const secondHit = contentLower.indexOf(q, bodyIndex + q.length)
        if (secondHit >= 0) score += 4
      }

      if (score === 0) return null

      const basePath = documentPublicPath(item, folders.value)
      const bodySnippet = buildSnippet(item.content, q)
      const snippet =
        bodySnippet || item.description || item.excerpt || ''

      return {
        id: item.id,
        kind: 'document' as const,
        score,
        title: item.title,
        snippet,
        matchedSection: matchedHeading?.title || '',
        path:
          matchedHeading && !titleLower.includes(q)
            ? `${basePath}#${matchedHeading.id}`
            : basePath,
        trail:
          findFolderPath(item.folder_id, folders.value)
            .map((f) => f.name)
            .join(' / ') || t('uncategorized'),
      }
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 20)

  return [...folderMatches, ...scoredDocs]
})

function parts(value: string) {
  const q = normalized.value
  const at = q ? value.toLocaleLowerCase().indexOf(q) : -1
  return at < 0
    ? [value, '', '']
    : [value.slice(0, at), value.slice(at, at + q.length), value.slice(at + q.length)]
}

watch([query, tag, selectedArea], () => {
  active.value = 0
})
watch(results, () => {
  active.value = Math.min(active.value, Math.max(0, results.value.length - 1))
})
watch(open, async (value) => {
  if (value) {
    active.value = 0
    await nextTick()
    input.value?.focus()
  }
})

async function onKey(event: KeyboardEvent) {
  if (event.isComposing || composing.value || event.keyCode === 229) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    if (!results.value.length) return
    active.value =
      (active.value + (event.key === 'ArrowDown' ? 1 : -1) + results.value.length) %
      results.value.length
    await nextTick()
    resultsRoot.value
      ?.querySelector<HTMLElement>(`[data-index="${active.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  } else if (event.key === 'Enter' && document.activeElement === input.value) {
    event.preventDefault()
    const result = results.value[active.value]
    if (result) {
      close()
      await navigateTo(result.path)
    }
  }
}

function clear() {
  query.value = ''
  tag.value = null
  selectedArea.value = ''
  input.value?.focus()
}
</script>

<template>
  <UiDialog :open="open" :label="t('searchTitle')" @close="close">
    <section class="search-dialog" @keydown="onKey">
      <header>
        <Search :size="20" aria-hidden="true" />
        <input
          ref="input"
          v-model="query"
          autofocus
          :placeholder="t('searchPlaceholder')"
          :aria-label="t('searchKeyword')"
          aria-describedby="search-help"
          autocomplete="off"
          @compositionstart="composing = true"
          @compositionend="composing = false"
        >
        <button
          class="icon-control"
          type="button"
          :aria-label="t('closeSearch')"
          @click="close"
        >
          <X :size="18" />
        </button>
      </header>
      <div v-if="rootAreas.length > 1" class="search-areas" role="group" :aria-label="t('knowledgeAreas')">
        <button
          type="button"
          class="area-chip"
          :class="{ active: !selectedArea }"
          :aria-pressed="!selectedArea"
          @click="selectedArea = ''"
        >
          {{ t('searchAllAreas') }}
        </button>
        <button
          v-for="area in rootAreas"
          :key="area.id"
          type="button"
          class="area-chip"
          :class="{ active: selectedArea === area.id }"
          :aria-pressed="selectedArea === area.id"
          @click="selectedArea = selectedArea === area.id ? '' : area.id"
        >
          {{ area.name }}
        </button>
      </div>
      <div v-if="tag || query || selectedArea" class="search-filters">
        <span v-if="tag" class="tag">{{ t('filterTag') }} · #{{ tag }}</span>
        <button type="button" @click="clear">{{ t('clearFilters') }}</button>
      </div>
      <p id="search-help" class="search-help">{{ t('searchHelp') }}</p>
      <div ref="resultsRoot" class="search-results" :aria-busy="loading">
        <div v-if="error" class="empty-state" role="alert">
          {{ t('loadFailed') }}
          <button class="button" type="button" @click="load(true)">
            {{ t('retry') }}
          </button>
        </div>
        <div v-else-if="loading" class="empty-state" role="status">
          {{ t('loading') }}
        </div>
        <template v-else>
          <template v-for="(result, index) in results" :key="result.id">
            <h2
              v-if="index === 0 || result.kind !== results[index - 1]?.kind"
              class="result-label"
            >
              {{
                result.kind === 'folder'
                  ? t('folders')
                  : normalized || tag || selectedArea
                    ? t('documents')
                    : t('recentDocuments')
              }}
            </h2>
            <NuxtLink
              :to="result.path"
              :data-index="index"
              :class="{ active: active === index }"
              @focus="active = index"
              @pointermove="active = index"
              @click="close"
            >
              <component
                :is="result.kind === 'folder' ? Folder : FileText"
                :size="17"
                aria-hidden="true"
              />
              <span>
                <small class="result-path">
                  {{ result.trail
                  }}<template v-if="result.matchedSection">
                    · § {{ result.matchedSection }}</template
                  >
                </small>
                <strong>
                  {{ parts(result.title)[0]
                  }}<mark v-if="parts(result.title)[1]">{{ parts(result.title)[1] }}</mark
                  >{{ parts(result.title)[2] }}
                </strong>
                <small class="result-snippet">
                  {{ parts(result.snippet)[0]
                  }}<mark v-if="parts(result.snippet)[1]">{{ parts(result.snippet)[1] }}</mark
                  >{{ parts(result.snippet)[2] }}
                </small>
              </span>
              <CornerDownLeft :size="14" aria-hidden="true" />
            </NuxtLink>
          </template>
          <div v-if="!results.length" class="no-results">
            <Search :size="25" />
            <p>{{ t('noResults') }}</p>
            <button
              v-if="query || tag || selectedArea"
              class="button"
              type="button"
              @click="clear"
            >
              {{ t('clearFilters') }}
            </button>
          </div>
        </template>
      </div>
      <span class="sr-only" role="status">{{
        results.length
          ? `${active + 1} / ${results.length} · ${results[active]?.title}`
          : t('noResults')
      }}</span>
      <footer>
        <span><kbd>↑↓</kbd> {{ t('browse') }} <kbd>Enter</kbd> {{ t('open') }}</span
        ><span><kbd>Esc</kbd> {{ t('close') }}</span>
      </footer>
    </section>
  </UiDialog>
</template>

<style scoped>
.search-dialog {
  max-height: calc(84dvh - 24px);
  display: flex;
  flex-direction: column;
}
header {
  min-height: 68px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--kb-border);
  color: var(--kb-accent);
}
header input {
  min-width: 0;
  flex: 1;
  border: 0;
  background: transparent;
  color: var(--kb-text);
  font-size: 17px;
  padding: 8px 0;
}
.search-areas {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding: 10px 18px 6px;
  scrollbar-width: none;
}
.search-areas::-webkit-scrollbar {
  display: none;
}
.area-chip {
  flex: none;
  min-height: 32px;
  padding: 4px 10px;
  border: 1px solid var(--kb-border);
  border-radius: 99px;
  background: var(--kb-surface-secondary);
  color: var(--kb-text-muted);
  font-size: 12px;
  cursor: pointer;
}
.area-chip:hover {
  border-color: var(--kb-border-strong);
  color: var(--kb-text);
}
.area-chip.active {
  background: var(--kb-selected-bg);
  border-color: var(--kb-selected-border);
  color: var(--kb-accent);
  font-weight: 600;
}
.search-filters {
  flex-shrink: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  padding: 8px 18px 0;
}
.search-filters button {
  margin-left: auto;
  border: 0;
  background: transparent;
  color: var(--kb-text-muted);
  text-decoration: underline;
  cursor: pointer;
  min-height: 36px;
}
.search-help {
  flex-shrink: 0;
  margin: 8px 18px 4px;
  font-size: 12px;
  color: var(--kb-text-subtle);
}
.search-results {
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px;
}
.result-label {
  margin: 0;
  padding: 10px 10px 6px;
  color: var(--kb-text-subtle);
  font-size: 12px;
  font-weight: 500;
}
.search-results a {
  min-height: 74px;
  display: grid;
  grid-template-columns: 20px minmax(0, 1fr) 16px;
  gap: 12px;
  align-items: center;
  padding: 11px 12px;
  border: 1px solid transparent;
  border-radius: var(--kb-radius-md);
  color: var(--kb-text-muted);
  transition:
    background-color var(--kb-duration-fast),
    border-color var(--kb-duration-fast);
}
.search-results a.active {
  background: var(--kb-selected-bg);
  border-color: var(--kb-selected-border);
  color: var(--kb-text);
}
.search-results a:active {
  background: var(--kb-surface-hover);
}
.search-results a > span {
  min-width: 0;
  display: grid;
  gap: 4px;
}
.search-results strong {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  overflow-wrap: anywhere;
}
.search-results small {
  color: var(--kb-text-subtle);
  font-size: 12px;
}
.search-results .result-path {
  font-size: 11px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.search-results .result-snippet {
  line-height: 1.55;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
mark {
  color: var(--kb-accent);
  background: var(--kb-selection);
  border-radius: 2px;
  padding: 0 2px;
}
.no-results {
  padding: 40px 16px;
  text-align: center;
  color: var(--kb-text-muted);
}
footer {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 18px;
  border-top: 1px solid var(--kb-border);
  font-size: 12px;
  color: var(--kb-text-subtle);
}
header,
footer {
  flex-shrink: 0;
}
kbd {
  border: 1px solid var(--kb-border-strong);
  background: var(--kb-shortcut-bg);
  color: var(--kb-shortcut-text);
  border-radius: 4px;
  padding: 2px 5px;
  font-size: 11px;
}
@media (max-width: 600px) {
  .search-dialog {
    max-height: calc(100dvh - 24px);
  }
  header {
    padding: 10px 12px;
  }
  .search-areas {
    padding: 8px 12px 2px;
  }
  .area-chip {
    min-height: 38px;
  }
  footer {
    font-size: 11px;
  }
}
</style>
