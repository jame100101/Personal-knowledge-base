<script setup lang="ts">
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  FileText,
  Folder,
  GitBranch,
} from 'lucide-vue-next'
import chapterOverviews from '~/data/chapter-overviews.json'
import {
  buildBreadcrumbs,
  documentPublicPath,
  findFolderPath,
  folderPublicPath,
  resolveKnowledgePath,
  sortDocuments,
  sortFolders,
} from '~/utils/folders'

const route = useRoute()
const readingSize = ref(16)
const scrolledPastHeader = ref(false)
const { show: showSearch } = useSearch()
const { t, dateLocale } = useLocale()
const { folders, documents, load, loaded, error, loading } = useKnowledge()
await load()

const segments = computed(() => {
  const value = route.params.path
  return (Array.isArray(value) ? value : [value]).filter(Boolean).map(String)
})
const resolved = computed(() =>
  resolveKnowledgePath(segments.value, folders.value, documents.value),
)
const folder = computed(() => resolved.value.folder)
const document = computed(() => resolved.value.document)
const breadcrumbs = computed(() =>
  buildBreadcrumbs(document.value, folder.value, folders.value),
)
const folderPathUrl = computed(() =>
  folder.value ? folderPublicPath(folder.value.id, folders.value) : '/',
)
const childFolders = computed(() =>
  folders.value.filter((item) => item.parent_id === folder.value?.id).sort(sortFolders),
)
const folderDocuments = computed(() =>
  documents.value
    .filter((item) => item.folder_id === folder.value?.id)
    .sort(sortDocuments),
)
const siblings = computed(() =>
  documents.value
    .filter((item) => item.folder_id === document.value?.folder_id)
    .sort(sortDocuments),
)
const currentIndex = computed(() =>
  siblings.value.findIndex((item) => item.id === document.value?.id),
)
const chapterOverview = computed(() => {
  const key = findFolderPath(
    document.value?.folder_id || folder.value?.id || null,
    folders.value,
  )
    .map((item) => item.name)
    .join('/')
  return chapterOverviews.find((item) => item.key === key)
})
const previous = computed(() => siblings.value[currentIndex.value - 1])
const next = computed(() => siblings.value[currentIndex.value + 1])

const distinctDescription = computed(() => {
  const doc = document.value
  if (!doc?.description) return ''
  const desc = doc.description.trim().replace(/\s+/g, ' ')
  const bodyLead = doc.content
    .replace(/^\s*#\s+[^\n]+\n+/, '')
    .split(/\r?\n\s*\r?\n/)[0]
    ?.replace(/[*`[\]()]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
  if (!bodyLead) return desc
  const probe = desc.slice(0, Math.min(36, desc.length))
  return bodyLead.startsWith(probe) ? '' : desc
})

const related = computed(() =>
  document.value
    ? documents.value
        .filter(
          (item) =>
            item.id !== document.value!.id &&
            item.folder_id !== document.value!.folder_id &&
            item.tags.some((tag) => document.value!.tags.includes(tag)),
        )
        .slice(0, 3)
    : [],
)

function rememberLastRead() {
  if (!import.meta.client || !folder.value || !document.value) return
  try {
    const key = `kb-map-context:${folder.value.id}`
    const raw = sessionStorage.getItem(key)
    const state = raw ? JSON.parse(raw) : {}
    state.lastArticleId = document.value.id
    sessionStorage.setItem(key, JSON.stringify(state))
  } catch {
    /* Storage optional. */
  }
}

function updateScrollFlag() {
  scrolledPastHeader.value = window.scrollY > 420
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  rememberLastRead()
  updateScrollFlag()
  window.addEventListener('scroll', updateScrollFlag, { passive: true })
})
onUnmounted(() => {
  window.removeEventListener('scroll', updateScrollFlag)
})
watch(
  () => document.value?.id,
  () => rememberLastRead(),
)

if (loaded.value && !folder.value && !document.value) {
  throw createError({ statusCode: 404, statusMessage: '未找到对应知识路径' })
}
useHead(() => ({
  title: document.value?.title || folder.value?.name || t('knowledgeBase'),
  meta: [
    {
      name: 'description',
      content:
        document.value?.description ||
        folder.value?.description ||
        'Damnatiox Knowledge',
    },
  ],
}))
</script>

<template>
  <div v-if="error" class="status-panel" role="alert">
    <span>{{ t('loadFailed') }}</span
    ><button class="button" type="button" @click="load(true)">{{ t('retry') }}</button>
  </div>
  <div v-else-if="loading" class="status-panel" role="status">{{ t('loading') }}</div>

  <div v-else-if="document" class="reader-grid">
    <article class="document-page" :style="{ '--kb-reading-size': `${readingSize}px` }">
      <Breadcrumbs :items="breadcrumbs" />
      <header class="document-header">
        <div class="document-kicker">
          <NuxtLink v-if="folder" :to="folderPathUrl" class="chapter-pill">
            <GitBranch :size="13" aria-hidden="true" />
            <span>{{ folder.name }}</span>
          </NuxtLink>
          <span v-if="currentIndex >= 0 && siblings.length > 1" class="position-pill mono">
            {{
              t('chapterPosition')
                .replace('{current}', String(currentIndex + 1))
                .replace('{total}', String(siblings.length))
            }}
          </span>
        </div>
        <h1>{{ document.title }}</h1>
        <p v-if="distinctDescription">{{ distinctDescription }}</p>
        <div class="document-meta">
          <span
            ><CalendarDays :size="13" aria-hidden="true" />
            {{ new Date(document.updated_at).toLocaleDateString(dateLocale) }}</span
          >
          <span>{{ document.reading_time || 1 }} {{ t('minRead') }}</span>
        </div>
        <div v-if="document.tags.length" class="tags">
          <button
            v-for="tag in document.tags"
            :key="tag"
            class="tag"
            type="button"
            @click="showSearch({ tag }, $event)"
          >
            # {{ tag }}
          </button>
        </div>
      </header>

      <ReadingTools :source="document.content" @size="readingSize = $event" />

      <ChapterOverview
        v-if="folder"
        :key="document.id"
        :folder="folder"
        :summary="chapterOverview?.summary"
        :mode="chapterOverview?.mode"
        compact
        :current="document.id"
      />

      <div id="article-body" class="article-body" tabindex="-1">
        <MarkdownRenderer
          :key="document.id"
          :source="document.content"
          :strip-title="document.title"
          follow-fragment
        />
      </div>

      <section class="chapter-return-bar" :aria-label="t('backToChapterMap')">
        <div class="chapter-return-meta">
          <span v-if="folder">{{ folder.name }}</span>
          <small v-if="currentIndex >= 0 && siblings.length > 1">
            {{
              t('chapterPosition')
                .replace('{current}', String(currentIndex + 1))
                .replace('{total}', String(siblings.length))
            }}
          </small>
        </div>
        <NuxtLink v-if="folder" :to="folderPathUrl" class="button small">
          <GitBranch :size="14" aria-hidden="true" />
          {{ t('backToChapterMap') }}
        </NuxtLink>
      </section>

      <nav class="document-nav">
        <NuxtLink v-if="previous" :to="documentPublicPath(previous, folders)">
          <ArrowLeft :size="15" aria-hidden="true" /><span
            ><small>{{ t('previous') }}</small
            ><strong>{{ previous.title }}</strong></span
          >
        </NuxtLink>
        <span v-else />
        <NuxtLink v-if="next" :to="documentPublicPath(next, folders)" class="next">
          <span
            ><small>{{ t('next') }}</small
            ><strong>{{ next.title }}</strong></span
          ><ArrowRight :size="15" aria-hidden="true" />
        </NuxtLink>
      </nav>

      <section v-if="related.length" class="related">
        <span class="eyebrow">FURTHER READING</span>
        <h2>{{ t('relatedArticles') }}</h2>
        <div>
          <NuxtLink
            v-for="item in related"
            :key="item.id"
            :to="documentPublicPath(item, folders)"
          >
            <FileText :size="15" aria-hidden="true" /><span
              ><strong>{{ item.title }}</strong
              ><small>{{ item.description }}</small></span
            >
          </NuxtLink>
        </div>
      </section>
    </article>

    <TableOfContents :source="document.content" />

    <Transition name="fade">
      <div v-if="scrolledPastHeader && folder" class="floating-return">
        <NuxtLink :to="folderPathUrl" class="floating-link">
          <GitBranch :size="14" aria-hidden="true" />
          <span>{{ t('backToChapterMap') }}</span>
        </NuxtLink>
        <button
          type="button"
          class="floating-top"
          :aria-label="t('backToTop')"
          @click="scrollToTop"
        >
          <ArrowUp :size="15" aria-hidden="true" />
        </button>
      </div>
    </Transition>
  </div>

  <section v-else-if="folder" class="folder-page">
    <Breadcrumbs :items="breadcrumbs" />
    <header>
      <span class="eyebrow">{{ t('folderEyebrow') }}</span>
      <div class="folder-title">
        <span><Folder :size="26" aria-hidden="true" /></span>
        <h1>{{ folder.name }}</h1>
      </div>
      <p>{{ folder.description || t('organizing') }}</p>
      <div class="folder-stats">
        <span>{{ childFolders.length }} {{ t('subdirectories') }}</span
        ><span>{{ folderDocuments.length }} {{ t('documents') }}</span>
      </div>
    </header>
    <ChapterOverview
      :key="folder.id"
      :folder="folder"
      :summary="chapterOverview?.summary"
      :mode="chapterOverview?.mode"
    />
  </section>
</template>

<style scoped>
.reader-grid {
  width: min(1180px, calc(100% - 48px));
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, var(--kb-content-width)) var(
      --kb-right-sidebar-width
    );
  justify-content: center;
  gap: clamp(24px, 3vw, 48px);
  padding: 32px 0 104px;
}
.document-page {
  min-width: 0;
}
.article-body {
  scroll-margin-top: 24px;
}
.document-header {
  padding: 24px 0 26px;
  margin-bottom: 24px;
  border-bottom: 1px solid var(--kb-border);
}
.document-kicker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.chapter-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border: 1px solid var(--kb-selected-border);
  border-radius: 99px;
  background: var(--kb-selected-bg);
  color: var(--kb-accent);
  font-size: 12px;
  font-weight: 600;
}
.chapter-pill:hover {
  border-color: var(--kb-accent);
}
.position-pill {
  font-size: 12px;
  color: var(--kb-text-subtle);
}
.document-header h1 {
  margin: 14px 0 12px;
  font-size: clamp(28px, 3.2vw, 40px);
  line-height: 1.25;
  letter-spacing: 0;
  overflow-wrap: anywhere;
}
.document-header > p {
  max-width: 680px;
  margin: 0;
  color: var(--kb-text-muted);
  font-size: 16px;
  line-height: 1.7;
}
.document-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-top: 16px;
  color: var(--kb-text-subtle);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.document-meta span {
  display: flex;
  align-items: center;
  gap: 5px;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}
.chapter-return-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 56px;
  padding: 14px 16px;
  border: 1px solid var(--kb-border);
  border-radius: var(--kb-radius-md);
  background: var(--kb-surface);
}
.chapter-return-meta {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 10px;
}
.chapter-return-meta span {
  font-size: 14px;
  font-weight: 650;
  color: var(--kb-text);
}
.chapter-return-meta small {
  font-size: 12px;
  color: var(--kb-text-subtle);
}
.document-nav {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin-top: 14px;
}
.document-nav a {
  min-width: 0;
  min-height: 76px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid var(--kb-border);
  border-radius: var(--kb-radius-md);
  background: var(--kb-surface);
  color: var(--kb-text-muted);
  transition:
    border-color var(--kb-duration-fast),
    color var(--kb-duration-fast);
}
.document-nav a:hover {
  border-color: var(--kb-selected-border);
  color: var(--kb-text);
}
.document-nav a.next {
  text-align: right;
  justify-content: flex-end;
}
.document-nav a > svg {
  flex: none;
}
.document-nav span {
  min-width: 0;
  display: grid;
  gap: 4px;
}
.document-nav small {
  color: var(--kb-text-subtle);
  font-size: 11px;
}
.document-nav strong {
  font-size: 14px;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.related {
  margin-top: 48px;
}
.related h2 {
  margin: 6px 0 14px;
  font-size: 19px;
}
.related > div {
  display: grid;
  gap: 8px;
}
.related a {
  display: flex;
  gap: 10px;
  padding: 13px 14px;
  border: 1px solid var(--kb-border);
  border-radius: var(--kb-radius-sm);
  background: var(--kb-surface);
  color: var(--kb-text-muted);
}
.related a:hover {
  border-color: var(--kb-border-strong);
  color: var(--kb-text);
}
.related a span {
  display: grid;
  gap: 3px;
}
.related a small {
  color: var(--kb-text-subtle);
  line-height: 1.5;
}
.reader-grid > aside {
  position: sticky;
  top: 24px;
  align-self: start;
  max-height: calc(100vh - 48px);
  margin-top: 72px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.floating-return {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 24;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px;
  border: 1px solid var(--kb-border-strong);
  border-radius: 99px;
  background: var(--kb-panel-bg);
  box-shadow: var(--kb-elevated-shadow);
}
.floating-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 0 12px;
  border-radius: 99px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--kb-text);
}
.floating-link:hover {
  background: var(--kb-surface-hover);
  color: var(--kb-accent);
}
.floating-link > svg {
  color: var(--kb-accent);
}
.floating-top {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid var(--kb-border);
  border-radius: 50%;
  background: var(--kb-surface-secondary);
  color: var(--kb-text-muted);
  cursor: pointer;
}
.floating-top:hover {
  color: var(--kb-text);
  border-color: var(--kb-border-strong);
}

.folder-page {
  width: min(1160px, calc(100% - 48px));
  margin: 0 auto;
  padding: 32px 0 96px;
}
.folder-page > header {
  padding: 28px 0 28px;
  border-bottom: 1px solid var(--kb-border);
}
.folder-title {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 12px 0;
}
.folder-title > span {
  width: 46px;
  height: 46px;
  flex: none;
  display: grid;
  place-items: center;
  border: 1px solid var(--kb-icon-tile-border);
  border-radius: 11px;
  background: var(--kb-icon-tile-bg);
  color: var(--kb-accent);
}
.folder-title h1 {
  margin: 0;
  font-size: clamp(30px, 4vw, 44px);
  line-height: 1.2;
  letter-spacing: 0;
  overflow-wrap: anywhere;
}
.folder-page header p {
  max-width: 700px;
  margin: 0 0 14px;
  color: var(--kb-text-muted);
  font-size: 15.5px;
  line-height: 1.75;
}
.folder-stats {
  display: flex;
  gap: 18px;
  color: var(--kb-text-subtle);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.folder-page section {
  margin-top: 28px;
}

@media (max-width: 1180px) {
  .reader-grid > aside {
    position: static;
    order: -1;
    margin-top: 0;
    max-height: none;
    overflow: visible;
  }
  .reader-grid {
    grid-template-columns: minmax(0, var(--kb-content-width));
    row-gap: 20px;
    max-width: 868px;
  }
  .document-header {
    padding-top: 20px;
    margin-bottom: 20px;
  }
}
@media (max-width: 640px) {
  .reader-grid,
  .folder-page {
    width: min(100% - 32px, 820px);
    padding-top: 20px;
  }
  .document-header h1 {
    font-size: 27px;
  }
  .document-nav {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .floating-return {
    right: 12px;
    bottom: 12px;
  }
  .floating-link,
  .floating-top {
    min-height: 44px;
  }
  .floating-top {
    width: 44px;
    height: 44px;
  }
}
</style>
