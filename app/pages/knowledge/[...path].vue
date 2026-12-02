<script setup lang="ts">
import { ArrowLeft, ArrowRight, CalendarDays, FileText, Folder } from 'lucide-vue-next'
import chapterOverviews from '~/data/chapter-overviews.json'
import {
  findFolderPath,
  buildBreadcrumbs,
  documentPublicPath,
  resolveKnowledgePath,
  sortDocuments,
  sortFolders,
} from '~/utils/folders'

const route = useRoute()
const readingSize = ref(16)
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
const related = computed(() =>
  document.value
    ? documents.value
        .filter(
          (item) =>
            item.id !== document.value!.id &&
            item.tags.some((tag) => document.value!.tags.includes(tag)),
        )
        .slice(0, 3)
    : [],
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
        <span class="eyebrow">DOCUMENT / {{ document.status }}</span>
        <h1>{{ document.title }}</h1>
        <p v-if="document.description">{{ document.description }}</p>
        <div class="document-meta">
          <span><Folder :size="13" /> {{ folder?.name || t('uncategorized') }}</span>
          <span
            ><CalendarDays :size="13" />
            {{ new Date(document.updated_at).toLocaleDateString(dateLocale) }}</span
          >
          <span>{{ document.reading_time || 1 }} {{ t('minRead') }}</span>
        </div>
        <div class="tags">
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
        :compact="currentIndex !== 0"
        :current="document.id"
      />
      <div id="article-body" class="article-body" tabindex="-1">
        <MarkdownRenderer :key="document.id" :source="document.content" follow-fragment />
      </div>
      <nav class="document-nav">
        <NuxtLink v-if="previous" :to="documentPublicPath(previous, folders)">
          <ArrowLeft :size="15" /><span
            ><small>{{ t('previous') }}</small
            ><strong>{{ previous.title }}</strong></span
          >
        </NuxtLink>
        <span v-else />
        <NuxtLink v-if="next" :to="documentPublicPath(next, folders)" class="next">
          <span
            ><small>{{ t('next') }}</small
            ><strong>{{ next.title }}</strong></span
          ><ArrowRight :size="15" />
        </NuxtLink>
      </nav>
      <section v-if="related.length" class="related">
        <span class="eyebrow">RELATED NOTES</span>
        <h2>{{ t('relatedArticles') }}</h2>
        <div>
          <NuxtLink
            v-for="item in related"
            :key="item.id"
            :to="documentPublicPath(item, folders)"
          >
            <FileText :size="15" /><span
              ><strong>{{ item.title }}</strong
              ><small>{{ item.description }}</small></span
            >
          </NuxtLink>
        </div>
      </section>
    </article>
    <TableOfContents :source="document.content" />
  </div>

  <section v-else-if="folder" class="folder-page">
    <Breadcrumbs :items="breadcrumbs" />
    <header>
      <span class="eyebrow">{{ t('folderEyebrow') }}</span>
      <div class="folder-title">
        <span><Folder :size="26" /></span>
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
  padding: 38px 0 100px;
}
.document-page {
  min-width: 0;
}
.article-body {
  scroll-margin-top: 24px;
}
.document-header {
  padding: 43px 0 39px;
  margin-bottom: 42px;
  border-bottom: 1px solid var(--kb-border);
}
.document-header h1 {
  margin: 13px 0 13px;
  font-size: clamp(30px, 3.5vw, 44px);
  line-height: 1.3;
  letter-spacing: 0;
}
.document-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 17px;
  margin-top: 21px;
  color: var(--kb-text-subtle);
  font: 10px monospace;
  letter-spacing: 0.03em;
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
  margin-top: 17px;
}
.document-nav {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 65px;
  padding-top: 24px;
  border-top: 1px solid var(--kb-border);
}
.document-nav a {
  min-width: 0;
  min-height: 69px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--kb-border);
  border-radius: var(--kb-radius-md);
  background: var(--kb-surface);
  color: var(--kb-text-muted);
}
.document-nav a:hover {
  border-color: var(--kb-border-strong);
  color: var(--kb-text);
}
.document-nav a.next {
  text-align: right;
  justify-content: flex-end;
}
.document-nav span {
  min-width: 0;
  display: grid;
  gap: 5px;
}
.document-nav small {
  color: var(--kb-text-subtle);
  font-size: 10px;
}
.document-nav strong {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
}
.related {
  margin-top: 58px;
}
.related h2 {
  margin: 6px 0 14px;
}
.related > div {
  display: grid;
  gap: 7px;
}
.related a {
  display: flex;
  gap: 10px;
  padding: 13px;
  border: 1px solid var(--kb-border);
  border-radius: var(--kb-radius-sm);
  color: var(--kb-text-muted);
}
.related a span {
  display: grid;
  gap: 3px;
}
.related a small {
  color: var(--kb-text-subtle);
}
.reader-grid > aside {
  position: sticky;
  top: 24px;
  align-self: start;
  max-height: calc(100vh - 48px);
  margin-top: 89px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.folder-page {
  width: min(960px, calc(100% - 48px));
  margin: 0 auto;
  padding: 38px 0 100px;
}
.folder-page > header {
  padding: 47px 0 45px;
  border-bottom: 1px solid var(--kb-border);
}
.folder-title {
  display: flex;
  align-items: center;
  gap: 14px;
  margin: 13px 0;
}
.folder-title > span {
  width: 48px;
  height: 48px;
  display: grid;
  place-items: center;
  border: 1px solid var(--kb-border);
  border-radius: 11px;
  background: var(--kb-surface);
  color: var(--kb-accent);
}
.folder-title h1 {
  margin: 0;
  font-size: clamp(34px, 5vw, 52px);
  letter-spacing: 0;
}
.folder-page header p {
  max-width: 650px;
  color: var(--kb-text-muted);
  line-height: 1.65;
}
.folder-stats {
  display: flex;
  gap: 18px;
  color: var(--kb-text-subtle);
  font: 10px monospace;
}
.folder-page section {
  margin-top: 45px;
}
@media (max-width: 640px) {
  .reader-grid,
  .folder-page {
    width: min(100% - 32px, 820px);
    padding-top: 24px;
  }
  .document-header {
    padding-top: 35px;
  }
}

.document-header h1,
.folder-title h1 {
  overflow-wrap: anywhere;
  line-height: 1.2;
}
.document-meta,
.folder-stats {
  font-size: 12px;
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
    row-gap: 24px;
    max-width: 868px;
  }
  .document-header {
    padding-top: 24px;
    margin-bottom: 28px;
  }
}
@media (max-width: 640px) {
  .document-header h1 {
    font-size: 30px;
    letter-spacing: -0.025em;
  }
  .document-header > p {
    font-size: 16px;
  }
  .document-nav {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .document-nav strong {
    white-space: normal;
    line-height: 1.5;
  }
}

.document-header > p {
  max-width: 680px;
  margin: 0;
  color: var(--kb-text-muted);
  font-size: 17px;
  line-height: 1.65;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
