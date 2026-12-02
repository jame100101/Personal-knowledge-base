<script setup lang="ts">
import {
  ArrowRight,
  BookOpenText,
  Clock3,
  Compass,
  Cpu,
  FileText,
  Folder,
  Search,
  Sparkles,
  Tags,
} from 'lucide-vue-next'
import { firstDocumentInNode, getCurriculumMeta } from '~/data/curriculum'
import {
  buildFolderTree,
  documentPublicPath,
  findFolderPath,
  folderPublicPath,
} from '~/utils/folders'

const { t, locale, dateLocale } = useLocale()
useHead({ title: 'Knowledge Base', titleTemplate: null })
const { folders, documents, load, loading, error } = useKnowledge()
const { show: openSearch, shortcut } = useSearch()
const { track } = useCardSpotlight()
await callOnce('home-knowledge', () => load())

const tree = computed(() => buildFolderTree(folders.value, documents.value))

const curriculumCards = computed(() =>
  tree.value.map((node, index) => {
    const meta = getCurriculumMeta(node.name, locale.value, index)
    const first = firstDocumentInNode(node, folders.value)
    return {
      node,
      meta,
      first,
      path: folderPublicPath(node.id, folders.value),
    }
  }),
)

const beginnerEntry = computed(() => {
  const languageTrack =
    curriculumCards.value.find((item) => item.node.name === '语言基础') ||
    curriculumCards.value[0]
  return {
    path: languageTrack?.first?.path || languageTrack?.path || '/',
    lessonTitle: languageTrack?.first?.document.title || languageTrack?.node.name || '',
  }
})

const agentEntry = computed(() => {
  const agentTrack =
    curriculumCards.value.find((item) => item.node.name === 'Agent开发') ||
    curriculumCards.value.at(-1)
  return {
    path: agentTrack?.path || '/',
    firstPath: agentTrack?.first?.path || agentTrack?.path || '/',
    lessonTitle: agentTrack?.first?.document.title || agentTrack?.node.name || '',
  }
})

const recent = computed(() =>
  [...documents.value]
    .sort((a, b) => +new Date(b.updated_at) - +new Date(a.updated_at))
    .slice(0, 6)
    .map((doc) => ({
      document: doc,
      trail: findFolderPath(doc.folder_id, folders.value)
        .map((folder) => folder.name)
        .join(' / '),
    })),
)

const allTags = computed(() => {
  const counts = new Map<string, number>()
  documents.value
    .flatMap((doc) => doc.tags)
    .forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1))
  return [...counts.entries()].sort((a, b) => b[1] - a[1])
})
const tags = computed(() => allTags.value.slice(0, 12))
const latestUpdate = computed(() => recent.value[0]?.document.updated_at)
</script>

<template>
  <div class="home-stage">
    <div class="home">
      <header class="workspace-header">
        <div>
          <span class="eyebrow">CHINESE ENGINEERING CURRICULUM</span>
          <h1>Damnatiox Knowledge</h1>
          <p>{{ t('homeTagline') }}</p>
        </div>
        <button class="command-search" type="button" @click="openSearch({}, $event)">
          <Search :size="17" aria-hidden="true" />
          <span>{{ t('searchAll') }}</span>
          <kbd>{{ shortcut }}</kbd>
        </button>
      </header>

      <div v-if="error" class="status-panel" role="alert">
        <span>{{ t('loadFailed') }}</span
        ><button type="button" class="button" @click="load(true)">
          {{ t('retry') }}
        </button>
      </div>
      <div v-else-if="loading" class="status-panel" role="status">
        {{ t('loading') }}
      </div>
      <template v-else>
        <section class="metrics" :aria-label="t('knowledgeStats')">
          <div>
            <Folder :size="15" aria-hidden="true" /><span
              ><strong>{{ folders.length }}</strong
              ><small>{{ t('folders') }}</small></span
            >
          </div>
          <div>
            <FileText :size="15" aria-hidden="true" /><span
              ><strong>{{ documents.length }}</strong
              ><small>{{ t('publishedDocuments') }}</small></span
            >
          </div>
          <div>
            <Tags :size="15" aria-hidden="true" /><span
              ><strong>{{ allTags.length }}</strong
              ><small>{{ t('activeTags') }}</small></span
            >
          </div>
          <div>
            <Clock3 :size="15" aria-hidden="true" /><span
              ><strong>{{
                latestUpdate
                  ? new Date(latestUpdate).toLocaleDateString(dateLocale, {
                      month: 'short',
                      day: 'numeric',
                    })
                  : '—'
              }}</strong
              ><small>{{ t('latestUpdate') }}</small></span
            >
          </div>
        </section>

        <section v-if="curriculumCards.length" class="start-strip" :aria-label="t('startHereTitle')">
          <div class="section-heading">
            <div>
              <span class="eyebrow">{{ t('startHere') }}</span>
              <h2>{{ t('startHereTitle') }}</h2>
            </div>
          </div>
          <div class="start-grid">
            <NuxtLink :to="beginnerEntry.path" class="start-card start-primary">
              <div class="start-card-head">
                <span class="start-icon"><Compass :size="18" aria-hidden="true" /></span>
                <strong>{{ t('startBeginner') }}</strong>
              </div>
              <p>{{ t('startBeginnerDesc') }}</p>
              <span class="start-cta">
                {{ t('startBeginnerCta') }}
                <template v-if="beginnerEntry.lessonTitle"> · {{ beginnerEntry.lessonTitle }}</template>
                <ArrowRight :size="14" aria-hidden="true" />
              </span>
            </NuxtLink>

            <NuxtLink :to="agentEntry.path" class="start-card">
              <div class="start-card-head">
                <span class="start-icon"><Cpu :size="18" aria-hidden="true" /></span>
                <strong>{{ t('startAgent') }}</strong>
              </div>
              <p>{{ t('startAgentDesc') }}</p>
              <span class="start-cta">
                {{ t('startAgentCta') }}
                <ArrowRight :size="14" aria-hidden="true" />
              </span>
            </NuxtLink>

            <button
              type="button"
              class="start-card start-button"
              @click="openSearch({}, $event)"
            >
              <div class="start-card-head">
                <span class="start-icon"><Sparkles :size="18" aria-hidden="true" /></span>
                <strong>{{ t('startDeveloper') }}</strong>
              </div>
              <p>{{ t('startDeveloperDesc') }}</p>
              <span class="start-cta">
                {{ t('startDeveloperCta') }}
                <ArrowRight :size="14" aria-hidden="true" />
              </span>
            </button>
          </div>
        </section>

        <section class="curriculum-section">
          <div class="section-heading">
            <div>
              <span class="eyebrow">CURRICULUM SYLLABUS</span>
              <h2>{{ t('knowledgeAreas') }}</h2>
            </div>
            <span class="muted">{{ tree.length }} {{ t('topDirectories') }}</span>
          </div>
          <div v-if="!tree.length" class="empty-state">{{ t('emptyLibrary') }}</div>
          <div v-else class="folder-grid">
            <NuxtLink
              v-for="item in curriculumCards"
              :key="item.node.id"
              :to="item.path"
              class="folder-card"
              @pointermove="track"
            >
              <div class="folder-card-top">
                <div class="folder-badge-group">
                  <span class="folder-order mono">{{ item.meta?.order }}</span>
                  <span v-if="item.meta?.stage" class="folder-stage">{{
                    item.meta.stage
                  }}</span>
                </div>
                <ArrowRight :size="16" aria-hidden="true" />
              </div>

              <h3>{{ item.node.name }}</h3>
              <p class="folder-solves">
                {{ item.meta?.solves || item.node.description || t('organizingFolder') }}
              </p>

              <dl v-if="item.meta?.audience || item.meta?.connectsTo" class="folder-details">
                <div v-if="item.meta?.audience">
                  <dt>{{ t('curriculumAudience') }}</dt>
                  <dd>{{ item.meta.audience }}</dd>
                </div>
                <div v-if="item.meta?.connectsTo">
                  <dt>{{ t('curriculumConnects') }}</dt>
                  <dd>{{ item.meta.connectsTo }}</dd>
                </div>
              </dl>

              <div class="folder-meta">
                <span>{{ item.node.children.length }} {{ t('subdirectories') }}</span>
                <span>{{ item.node.documentCount }} {{ t('documents') }}</span>
                <span v-if="item.first" class="folder-first">
                  {{ t('firstLesson') }}：{{ item.first.document.title }}
                </span>
              </div>
            </NuxtLink>
          </div>
        </section>

        <div class="home-columns">
          <section>
            <div class="section-heading">
              <div>
                <span class="eyebrow">RECENT UPDATES</span>
                <h2>{{ t('recent') }}</h2>
              </div>
            </div>
            <div v-if="!recent.length" class="empty-state">{{ t('noRecent') }}</div>
            <div v-else class="recent-list surface">
              <NuxtLink
                v-for="entry in recent"
                :key="entry.document.id"
                :to="documentPublicPath(entry.document, folders)"
              >
                <span class="doc-icon"><BookOpenText :size="16" aria-hidden="true" /></span>
                <span class="doc-info">
                  <span v-if="entry.trail" class="doc-trail">{{ entry.trail }}</span>
                  <strong>{{ entry.document.title }}</strong>
                  <small>{{ entry.document.description }}</small>
                </span>
                <span class="doc-time">{{
                  new Date(entry.document.updated_at).toLocaleDateString(dateLocale, {
                    month: '2-digit',
                    day: '2-digit',
                  })
                }}</span>
              </NuxtLink>
            </div>
          </section>
          <section>
            <div class="section-heading">
              <div>
                <span class="eyebrow">CONCEPT INDEX</span>
                <h2>{{ t('popularTags') }}</h2>
              </div>
            </div>
            <div class="tag-panel surface">
              <p v-if="!tags.length">{{ t('noTags') }}</p>
              <button
                v-for="[tag, count] in tags"
                :key="tag"
                class="tag"
                type="button"
                @click="openSearch({ tag }, $event)"
              >
                # {{ tag }} <span>{{ count }}</span>
              </button>
              <p>{{ t('tagHint') }}</p>
            </div>
          </section>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.home-stage {
  position: relative;
  min-height: 100vh;
  isolation: isolate;
  overflow: clip;
  background: var(--kb-bg);
}
.home-stage::before {
  content: '';
  position: absolute;
  z-index: 0;
  inset: 0;
  pointer-events: none;
  background: url('/images/knowledge-home-line-art.png') top center / 100% auto
    no-repeat;
  opacity: var(--kb-home-art-opacity);
  filter: var(--kb-home-art-filter);
  mix-blend-mode: var(--kb-home-art-blend);
}

.home {
  position: relative;
  z-index: 1;
  width: min(1140px, calc(100% - 64px));
  margin: 0 auto;
  padding: 56px 0 88px;
}
.workspace-header {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  padding-bottom: 28px;
  border-bottom: 1px solid var(--kb-border);
}
.workspace-header > div,
.home-columns > section {
  min-width: 0;
}
h1 {
  margin: 12px 0 14px;
  font-size: clamp(34px, 4.4vw, 56px);
  line-height: 1.1;
  letter-spacing: -0.03em;
}
.workspace-header p {
  max-width: 640px;
  margin: 0;
  color: var(--kb-text-muted);
  font-size: 16px;
  line-height: 1.8;
}
.command-search {
  width: min(100%, 560px);
  min-height: 52px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--kb-control-border);
  border-radius: var(--kb-radius-md);
  background: var(--kb-home-surface);
  color: var(--kb-text-muted);
  cursor: pointer;
  transition:
    background-color var(--kb-duration-fast),
    border-color var(--kb-duration-fast),
    transform var(--kb-duration-press);
}
.command-search:hover {
  background: var(--kb-home-surface-hover);
  border-color: var(--kb-accent);
}
.command-search > svg {
  color: var(--kb-accent);
  flex: none;
}
.command-search span {
  flex: 1;
  text-align: left;
  font-size: 14px;
}
kbd {
  border: 1px solid var(--kb-border-strong);
  border-radius: 5px;
  padding: 4px 6px;
  color: var(--kb-shortcut-text);
  font: 11px monospace;
  white-space: nowrap;
  background: var(--kb-shortcut-bg);
}
.metrics {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  margin: 16px 0 36px;
  border-bottom: 1px solid var(--kb-border);
}
.metrics > div {
  min-height: 74px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 16px;
  color: var(--kb-icon);
}
.metrics > div:first-child {
  padding-left: 0;
}
.metrics span {
  display: grid;
  gap: 5px;
}
.metrics strong {
  font-size: 21px;
  font-weight: 600;
  color: var(--kb-text);
}
.metrics small {
  font-size: 12px;
  color: var(--kb-text-subtle);
}
.section-heading {
  display: flex;
  align-items: end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}
.section-heading > div {
  display: grid;
  gap: 6px;
}
h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 650;
}
.section-heading > span {
  font-size: 12px;
}

.start-strip {
  margin-bottom: 44px;
}
.start-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
}
.start-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 18px 20px;
  border: 1px solid var(--kb-border-strong);
  border-radius: var(--kb-radius-lg);
  background: var(--kb-home-surface);
  text-align: left;
  cursor: pointer;
  transition:
    border-color var(--kb-duration-fast),
    background-color var(--kb-duration-fast),
    transform var(--kb-duration-fast) var(--kb-ease-out);
}
.start-card:hover {
  border-color: var(--kb-selected-border);
  background: var(--kb-home-surface-hover);
}
.start-primary {
  border-color: var(--kb-selected-border);
  background: var(--kb-selected-bg);
}
.start-card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.start-icon {
  width: 34px;
  height: 34px;
  flex: none;
  display: grid;
  place-items: center;
  border: 1px solid var(--kb-icon-tile-border);
  border-radius: 9px;
  background: var(--kb-icon-tile-bg);
  color: var(--kb-accent);
}
.start-card strong {
  font-size: 16px;
  font-weight: 650;
  color: var(--kb-text);
}
.start-card p {
  margin: 0;
  flex: 1;
  color: var(--kb-text-muted);
  font-size: 13.5px;
  line-height: 1.75;
}
.start-cta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--kb-accent);
  font-size: 13px;
  font-weight: 600;
  margin-top: 4px;
}

.curriculum-section {
  margin-bottom: 44px;
}
.folder-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.folder-card {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 22px 24px;
  border: 1px solid var(--kb-border-strong);
  border-radius: var(--kb-radius-lg);
  background: var(--kb-home-surface);
  transition:
    border-color var(--kb-duration-fast),
    background-color var(--kb-duration-fast),
    transform var(--kb-duration-fast) var(--kb-ease-out);
}
.folder-card::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(
    260px circle at var(--spot-x, 50%) var(--spot-y, 50%),
    var(--kb-spotlight),
    transparent 75%
  );
  transition: opacity var(--kb-duration-fast);
}
.folder-card:focus-visible {
  border-color: var(--kb-accent);
}
@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
  .folder-card:hover {
    transform: translateY(-2px);
    border-color: var(--kb-selected-border);
  }
  .folder-card:hover::after {
    opacity: 1;
  }
}
.folder-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--kb-text-subtle);
}
.folder-badge-group {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.folder-order {
  display: inline-grid;
  place-items: center;
  min-width: 34px;
  height: 28px;
  padding: 0 8px;
  border: 1px solid var(--kb-icon-tile-border);
  border-radius: 7px;
  background: var(--kb-icon-tile-bg);
  color: var(--kb-accent);
  font-size: 12px;
  font-weight: 700;
}
.folder-stage {
  font-size: 12px;
  color: var(--kb-text-subtle);
}
.folder-card-top > svg {
  transition: transform var(--kb-duration-fast);
  flex: none;
}
.folder-card:hover .folder-card-top > svg,
.folder-card:focus-visible .folder-card-top > svg {
  transform: translateX(3px);
  color: var(--kb-accent);
}
.folder-card h3 {
  margin: 16px 0 8px;
  font-size: 20px;
  font-weight: 650;
  color: var(--kb-text);
}
.folder-solves {
  margin: 0;
  color: var(--kb-text-muted);
  font-size: 14px;
  line-height: 1.75;
  text-wrap: pretty;
}
.folder-details {
  display: grid;
  gap: 6px;
  margin: 14px 0 0;
  padding-top: 12px;
  border-top: 1px dashed var(--kb-border);
  font-size: 12.5px;
  line-height: 1.6;
}
.folder-details > div {
  display: grid;
  grid-template-columns: 36px minmax(0, 1fr);
  gap: 8px;
}
.folder-details dt {
  color: var(--kb-text-subtle);
  font-weight: 600;
}
.folder-details dd {
  margin: 0;
  color: var(--kb-text-muted);
}
.folder-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: auto;
  padding-top: 14px;
  margin-top: 16px;
  border-top: 1px solid var(--kb-border);
  font-size: 12px;
  color: var(--kb-text-subtle);
}
.folder-first {
  color: var(--kb-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.home-columns {
  display: grid;
  grid-template-columns: minmax(0, 1.55fr) minmax(0, 1fr);
  gap: 28px;
}
.home-columns .surface {
  background: var(--kb-home-surface);
}
.recent-list {
  padding: 6px;
}
.recent-list a {
  min-height: 82px;
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) 46px;
  align-items: center;
  gap: 12px;
  padding: 12px 10px;
  border-radius: 8px;
  transition: background-color var(--kb-duration-fast);
}
.recent-list a:hover,
.recent-list a:active {
  background: var(--kb-surface-hover);
}
.doc-icon {
  width: 32px;
  height: 36px;
  display: grid;
  place-items: center;
  color: var(--kb-icon);
}
.doc-info {
  min-width: 0;
  display: grid;
  gap: 4px;
}
.doc-trail {
  font-size: 11px;
  color: var(--kb-accent);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.doc-info strong {
  font-size: 15px;
  font-weight: 550;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.doc-info small {
  font-size: 12px;
  line-height: 1.6;
  color: var(--kb-text-subtle);
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.doc-time {
  color: var(--kb-text-subtle);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.tag-panel {
  padding: 18px;
}
.tag-panel .tag {
  margin: 0 6px 8px 0;
  cursor: pointer;
  min-height: 36px;
}
.tag-panel .tag:hover {
  border-color: var(--kb-selected-border);
  color: var(--kb-accent);
  background: var(--kb-selected-bg);
}
.tag-panel .tag span {
  color: var(--kb-text-subtle);
}
.tag-panel p {
  margin: 12px 0 0;
  padding-top: 14px;
  border-top: 1px solid var(--kb-border);
  color: var(--kb-text-subtle);
  font-size: 12px;
  line-height: 1.75;
}
@media (min-width: 1560px) {
  .workspace-header {
    grid-template-columns: minmax(0, 1fr) 380px;
    align-items: end;
    gap: 32px;
  }
}
@media (max-width: 1180px) {
  .home {
    padding-top: 32px;
  }
  .start-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .folder-grid {
    grid-template-columns: minmax(0, 1fr);
  }
  .home-columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 760px) {
  .command-search kbd {
    display: none;
  }
}
@media (max-width: 600px) {
  .home {
    width: calc(100% - 32px);
    padding: 24px 0 48px;
  }
  h1 {
    font-size: 32px;
    overflow-wrap: anywhere;
  }
  .workspace-header p {
    font-size: 15px;
  }
  .metrics {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin-bottom: 28px;
  }
  .metrics > div:nth-child(odd) {
    padding-left: 0;
  }
  .metrics strong {
    font-size: 20px;
  }
  .folder-card {
    padding: 18px;
  }
  .tag-panel .tag {
    min-height: 44px;
  }
  .recent-list a {
    grid-template-columns: 26px minmax(0, 1fr);
    gap: 8px;
  }
  .doc-time {
    grid-column: 2;
  }
}
@media (forced-colors: active) {
  .home-stage::before {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .folder-card:hover .folder-card-top > svg,
  .folder-card:focus-visible .folder-card-top > svg {
    transform: none;
  }
}
</style>
