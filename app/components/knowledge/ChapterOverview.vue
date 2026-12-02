<script setup lang="ts">
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  GitBranch,
  Maximize2,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-vue-next'
import type { Folder } from '~/types/knowledge'
import {
  buildChapterMap,
  findAncestorFolderIds,
  flattenMapDocuments,
  type ChapterMapNode,
} from '~/utils/chapter-map'
import { extractMapSections } from '~/utils/markdown'

const props = defineProps<{
  folder: Folder
  summary?: string
  mode?: string
  compact?: boolean
  current?: string
}>()

const { folders, documents } = useKnowledge()
const { t } = useLocale()

const tree = computed(() =>
  buildChapterMap(props.folder, folders.value, documents.value),
)
const allDocs = computed(() => flattenMapDocuments(tree.value))

const expanded = ref(new Set<string>())
const inspectedId = ref<string | null>(null)
const lastReadId = ref<string | null>(null)
const inspectorPreviewId = ref<string | null>(null)
const filterQuery = ref('')
const visible = ref(!props.compact)
const ready = ref(false)
const isMobile = ref(false)
const scale = ref(100)
const canvas = ref<HTMLElement>()

const isPanning = ref(false)
let panStartX = 0
let panStartY = 0
let panScrollLeft = 0
let panScrollTop = 0
let mediaQuery: MediaQueryList | undefined

const storageKey = computed(() => `kb-map-context:${props.folder.id}`)

const inspectedNode = computed(() =>
  inspectedId.value
    ? allDocs.value.find((doc) => doc.id === inspectedId.value) || null
    : null,
)
const inspectedIndex = computed(() =>
  inspectedNode.value
    ? allDocs.value.findIndex((doc) => doc.id === inspectedNode.value!.id)
    : -1,
)
const inspectedPrev = computed(() =>
  inspectedIndex.value > 0 ? allDocs.value[inspectedIndex.value - 1] : null,
)
const inspectedNext = computed(() =>
  inspectedIndex.value >= 0 && inspectedIndex.value < allDocs.value.length - 1
    ? allDocs.value[inspectedIndex.value + 1]
    : null,
)
const inspectedHeadings = computed(() =>
  inspectedNode.value?.document
    ? extractMapSections(inspectedNode.value.document.content)
    : [],
)
const filteredInspectorHeadings = computed(() => {
  const q = filterQuery.value.trim().toLocaleLowerCase()
  if (!q) return inspectedHeadings.value
  const matched = inspectedHeadings.value.filter(
    (h) =>
      h.title.toLocaleLowerCase().includes(q) ||
      h.preview.toLocaleLowerCase().includes(q),
  )
  return matched.length ? matched : inspectedHeadings.value
})

const matchingNodes = computed(() => {
  const q = filterQuery.value.trim().toLocaleLowerCase()
  if (!q) return []
  return allDocs.value.filter((node) => {
    if (node.label.toLocaleLowerCase().includes(q)) return true
    if ((node.description || '').toLocaleLowerCase().includes(q)) return true
    if (!node.document) return false
    return extractMapSections(node.document.content).some((h) =>
      h.title.toLocaleLowerCase().includes(q),
    )
  })
})

function saveContext(articleId?: string) {
  if (!import.meta.client) return
  try {
    sessionStorage.setItem(
      storageKey.value,
      JSON.stringify({
        expanded: [...expanded.value],
        inspectedId: inspectedId.value,
        lastArticleId: articleId ?? lastReadId.value ?? props.current ?? null,
      }),
    )
  } catch {
    /* Storage optional. */
  }
}

function restoreContext() {
  if (!import.meta.client) return
  try {
    const raw = sessionStorage.getItem(storageKey.value)
    if (!raw) return
    const saved = JSON.parse(raw)
    if (Array.isArray(saved.expanded)) {
      expanded.value = new Set(saved.expanded.filter((id: unknown) => typeof id === 'string'))
    }
    if (typeof saved.lastArticleId === 'string') {
      lastReadId.value = saved.lastArticleId
    }
    if (!props.compact && typeof saved.inspectedId === 'string') {
      if (allDocs.value.some((doc) => doc.id === saved.inspectedId)) {
        inspectedId.value = saved.inspectedId
        if (isMobile.value) expanded.value.add(saved.inspectedId)
      }
    }
    if (lastReadId.value) {
      for (const ancestor of findAncestorFolderIds(tree.value, lastReadId.value)) {
        expanded.value.add(ancestor)
      }
    }
  } catch {
    /* Ignore malformed storage. */
  }
}

function updateViewport() {
  const mobile = mediaQuery?.matches ?? false
  isMobile.value = mobile
  if (mobile && inspectedId.value) {
    expanded.value.add(inspectedId.value)
  }
}

function toggleNode(node: ChapterMapNode) {
  if (!node.document) {
    if (expanded.value.has(node.id)) expanded.value.delete(node.id)
    else expanded.value.add(node.id)
    saveContext()
    return
  }
  if (isMobile.value) {
    if (expanded.value.has(node.id)) {
      expanded.value.delete(node.id)
      if (inspectedId.value === node.id) inspectedId.value = null
    } else {
      expanded.value.add(node.id)
      inspectedId.value = node.id
    }
  } else {
    inspectedId.value = inspectedId.value === node.id ? null : node.id
    inspectorPreviewId.value = null
  }
  saveContext()
}

function inspectDocument(node: ChapterMapNode) {
  inspectedId.value = node.id
  inspectorPreviewId.value = null
  for (const ancestor of findAncestorFolderIds(tree.value, node.id)) {
    expanded.value.add(ancestor)
  }
  if (isMobile.value) expanded.value.add(node.id)
  saveContext()
  nextTick(() => {
    canvas.value
      ?.querySelector<HTMLElement>(`[data-node-id="${node.id}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  })
}

function handleNavigate(node: ChapterMapNode) {
  if (node.document) {
    lastReadId.value = node.id
    saveContext(node.id)
  } else {
    saveContext()
  }
}

function expandAll() {
  function visit(node: ChapterMapNode) {
    expanded.value.add(node.id)
    node.children.forEach(visit)
  }
  tree.value.children.forEach(visit)
  const preferred =
    (props.current && allDocs.value.find((d) => d.id === props.current)) ||
    (lastReadId.value && allDocs.value.find((d) => d.id === lastReadId.value)) ||
    allDocs.value[0] ||
    null
  if (preferred) {
    inspectedId.value = preferred.id
    inspectorPreviewId.value = null
  }
  saveContext()
}

function collapse() {
  expanded.value.clear()
  inspectedId.value = null
  inspectorPreviewId.value = null
  canvas.value?.scrollTo(0, 0)
  saveContext()
}

function fitView() {
  scale.value = 100
  canvas.value?.scrollTo({ left: 0, top: 0 })
}

function onCanvasPointerDown(event: PointerEvent) {
  if (isMobile.value || event.button !== 0) return
  const target = event.target as HTMLElement | null
  if (target?.closest('a, button, input')) return
  if (!canvas.value) return
  isPanning.value = true
  panStartX = event.clientX
  panStartY = event.clientY
  panScrollLeft = canvas.value.scrollLeft
  panScrollTop = canvas.value.scrollTop
}

function onCanvasPointerMove(event: PointerEvent) {
  if (!isPanning.value || !canvas.value) return
  canvas.value.scrollLeft = panScrollLeft - (event.clientX - panStartX)
  canvas.value.scrollTop = panScrollTop - (event.clientY - panStartY)
}

function stopCanvasPan() {
  isPanning.value = false
}

function onCanvasKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && inspectedId.value && !isMobile.value) {
    inspectedId.value = null
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const links = [
    ...(canvas.value?.querySelectorAll<HTMLAnchorElement>('.map-node > a') || []),
  ]
  if (!links.length) return
  const currentIdx = links.indexOf(document.activeElement as HTMLAnchorElement)
  if (currentIdx < 0) return
  event.preventDefault()
  const nextIdx =
    (currentIdx + (event.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length
  links[nextIdx]?.focus()
}

watch(filterQuery, (value) => {
  const q = value.trim()
  if (!q) return
  const first = matchingNodes.value[0]
  if (first) {
    for (const ancestor of findAncestorFolderIds(tree.value, first.id)) {
      expanded.value.add(ancestor)
    }
    inspectedId.value = first.id
    if (isMobile.value) expanded.value.add(first.id)
  }
})

watch(visible, (open) => {
  if (open && props.current) {
    for (const ancestor of findAncestorFolderIds(tree.value, props.current)) {
      expanded.value.add(ancestor)
    }
    if (!isMobile.value && !inspectedId.value) {
      inspectedId.value = props.current
    }
  }
})

onMounted(() => {
  mediaQuery = window.matchMedia('(max-width: 760px)')
  updateViewport()
  mediaQuery.addEventListener('change', updateViewport)
  restoreContext()
  if (props.current) {
    for (const ancestor of findAncestorFolderIds(tree.value, props.current)) {
      expanded.value.add(ancestor)
    }
  }
  ready.value = true
})

onUnmounted(() => {
  mediaQuery?.removeEventListener('change', updateViewport)
})
</script>

<template>
  <section
    class="chapter-overview"
    :class="{ 'is-compact': compact && !visible }"
    :aria-label="t('chapterMap')"
  >
    <header class="map-header">
      <div class="map-header-title">
        <GitBranch :size="19" aria-hidden="true" />
        <h2>{{ t('chapterMap') }}</h2>
        <span class="map-mode-pill">
          {{ mode === 'choices' ? t('mapChoicesMode') : t('mapSequenceMode') }}
        </span>
        <span class="map-total-pill mono">
          {{ t('mapNodeCount').replace('{count}', String(tree.documentCount)) }}
        </span>
      </div>
      <button
        v-if="current"
        type="button"
        class="map-toggle-visible"
        :disabled="!ready"
        :aria-expanded="visible"
        @click="visible = !visible"
      >
        {{ t(visible ? 'mapHide' : 'mapShow') }}
      </button>
    </header>

    <template v-if="visible">
      <p v-if="summary" class="map-summary">{{ summary }}</p>
      <p class="map-guide">{{ isMobile ? t('mapGuideMobile') : t('mapGuide') }}</p>

      <fieldset v-if="tree.children.length" class="map-tools" :disabled="!ready">
        <div class="map-tool-actions">
          <button type="button" @click="expandAll">{{ t('mapExpandAll') }}</button>
          <button type="button" @click="collapse">{{ t('mapCollapseAll') }}</button>
          <button v-if="!isMobile" type="button" @click="fitView">
            <Maximize2 :size="13" aria-hidden="true" />
            <span>{{ t('mapFitView') }}</span>
          </button>
        </div>

        <div class="map-filter">
          <Search :size="14" aria-hidden="true" />
          <input
            v-model="filterQuery"
            type="search"
            autocomplete="off"
            :placeholder="t('mapFilterPlaceholder')"
            :aria-label="t('mapFilterPlaceholder')"
            @keydown.esc="filterQuery = ''"
          >
          <button
            v-if="filterQuery"
            type="button"
            class="map-filter-clear"
            :aria-label="t('mapClearFilter')"
            @click="filterQuery = ''"
          >
            <X :size="14" aria-hidden="true" />
          </button>
        </div>

        <div class="map-zoom">
          <button
            type="button"
            :disabled="scale <= 75"
            :aria-label="t('mapZoomOut')"
            @click="scale -= 25"
          >
            <Minus :size="14" aria-hidden="true" />
          </button>
          <button type="button" :aria-label="t('mapResetZoom')" @click="scale = 100">
            {{ scale }}%
          </button>
          <button
            type="button"
            :disabled="scale >= 150"
            :aria-label="t('mapZoomIn')"
            @click="scale += 25"
          >
            <Plus :size="14" aria-hidden="true" />
          </button>
        </div>
      </fieldset>

      <p
        v-if="filterQuery.trim() && !matchingNodes.length"
        class="map-filter-empty"
        role="status"
      >
        {{ t('mapFilterEmpty').replace('{query}', filterQuery.trim()) }}
      </p>

      <div
        v-if="tree.children.length"
        class="map-workspace"
        :class="{ 'has-inspector': !isMobile && !!inspectedNode }"
      >
        <div
          ref="canvas"
          class="map-canvas"
          :class="{ panning: isPanning }"
          tabindex="0"
          role="region"
          :aria-label="t('chapterMap')"
          @pointerdown="onCanvasPointerDown"
          @pointermove="onCanvasPointerMove"
          @pointerup="stopCanvasPan"
          @pointercancel="stopCanvasPan"
          @pointerleave="stopCanvasPan"
          @keydown="onCanvasKeydown"
        >
          <div class="map-tree" :style="{ zoom: scale / 100 }">
            <span class="map-root">{{ folder.name }}</span>
            <ul class="map-branches">
              <ChapterMapBranch
                v-for="node in tree.children"
                :key="node.id"
                :node="node"
                :expanded="expanded"
                :inspected-id="inspectedId"
                :ready="ready"
                :current="current"
                :last-read="lastReadId"
                :is-mobile="isMobile"
                :filter-query="filterQuery"
                @toggle="toggleNode"
                @navigate="handleNavigate"
              />
            </ul>
          </div>
        </div>

        <aside
          v-if="!isMobile && inspectedNode && inspectedNode.document"
          class="map-inspector"
          :aria-label="inspectedNode.label"
        >
          <div class="map-inspector-head">
            <div>
              <span class="map-inspector-kicker">
                {{ inspectedNode.parentLabel || folder.name }}
                <template v-if="inspectedIndex >= 0">
                  · {{ inspectedIndex + 1 }} / {{ allDocs.length }}</template
                >
              </span>
              <h3>{{ inspectedNode.label }}</h3>
            </div>
            <button
              type="button"
              class="map-inspector-close"
              :aria-label="t('mapCloseInspector')"
              @click="inspectedId = null"
            >
              <X :size="16" aria-hidden="true" />
            </button>
          </div>

          <div class="map-inspector-cta">
            <NuxtLink
              :to="inspectedNode.path"
              class="button primary small"
              @click="handleNavigate(inspectedNode)"
            >
              <span>{{ t('mapOpenArticle') }}</span>
              <ArrowRight :size="14" aria-hidden="true" />
            </NuxtLink>
            <span class="map-inspector-count mono">
              {{
                t('mapSectionCount').replace(
                  '{count}',
                  String(inspectedHeadings.length),
                )
              }}
            </span>
          </div>

          <div class="map-sections map-sections-docked">
            <p v-if="inspectedNode.description" class="map-sections-desc">
              {{ inspectedNode.description }}
            </p>
            <ul v-if="filteredInspectorHeadings.length">
              <li
                v-for="heading in filteredInspectorHeadings"
                :key="heading.id"
                :class="{ subordinate: heading.level > 2 }"
              >
                <a
                  :href="inspectedNode.path + '#' + heading.id"
                  @click="handleNavigate(inspectedNode)"
                  >{{ heading.title }}</a
                >
                <button
                  v-if="heading.preview"
                  type="button"
                  class="map-preview-toggle"
                  :aria-expanded="inspectorPreviewId === heading.id"
                  :aria-label="
                    t(
                      inspectorPreviewId === heading.id ? 'mapCloseNode' : 'mapPreview',
                    ).replace('{name}', heading.title)
                  "
                  @click="
                    inspectorPreviewId =
                      inspectorPreviewId === heading.id ? null : heading.id
                  "
                >
                  <component
                    :is="inspectorPreviewId === heading.id ? ChevronDown : ChevronRight"
                    :size="14"
                    aria-hidden="true"
                  />
                </button>
                <p
                  v-if="heading.preview && inspectorPreviewId === heading.id"
                  class="map-preview"
                >
                  {{ heading.preview }}
                </p>
              </li>
            </ul>
            <NuxtLink
              v-else
              :to="inspectedNode.path"
              class="map-open-link"
              @click="handleNavigate(inspectedNode)"
              >{{ t('startReading') }}</NuxtLink
            >
          </div>

          <footer v-if="inspectedPrev || inspectedNext" class="map-inspector-nav">
            <button
              v-if="inspectedPrev"
              type="button"
              @click="inspectDocument(inspectedPrev)"
            >
              <ArrowLeft :size="13" aria-hidden="true" />
              <span>{{ inspectedPrev.label }}</span>
            </button>
            <span v-else />
            <button
              v-if="inspectedNext"
              type="button"
              class="next"
              @click="inspectDocument(inspectedNext)"
            >
              <span>{{ inspectedNext.label }}</span>
              <ArrowRight :size="13" aria-hidden="true" />
            </button>
          </footer>
        </aside>
      </div>
      <p v-else class="map-guide">{{ t('emptyFolder') }}</p>
    </template>
  </section>
</template>

<style>
.chapter-overview {
  margin: 20px 0 32px;
  border: 1px solid var(--kb-border);
  border-radius: 14px;
  overflow: hidden;
  background: var(--kb-surface);
}
.chapter-overview.is-compact {
  margin: 0 0 24px;
}
.map-header,
.map-header-title,
.map-tools,
.map-tool-actions,
.map-zoom {
  display: flex;
  align-items: center;
  gap: 8px;
}
.map-header {
  justify-content: space-between;
  flex-wrap: wrap;
  padding: 14px 18px;
  color: var(--kb-accent);
}
.map-header-title {
  flex-wrap: wrap;
  min-width: 0;
}
.map-header h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 650;
  color: var(--kb-text);
}
.map-mode-pill,
.map-total-pill {
  padding: 2px 8px;
  border: 1px solid var(--kb-border);
  border-radius: 99px;
  background: var(--kb-surface-secondary);
  color: var(--kb-text-subtle);
  font-size: 11px;
  line-height: 1.5;
}
.map-summary,
.map-guide {
  margin: 0;
  padding: 0 18px 10px;
  line-height: 1.7;
}
.map-summary {
  font-size: 14.5px;
  color: var(--kb-text);
}
.map-guide {
  color: var(--kb-text-muted);
  font-size: 13px;
}
.map-tools {
  min-width: 0;
  margin: 0;
  border: 0;
  flex-wrap: wrap;
  gap: 8px 10px;
  padding: 4px 18px 12px;
}
.map-tool-actions {
  flex-wrap: wrap;
}
.map-filter {
  position: relative;
  display: flex;
  align-items: center;
  flex: 1 1 200px;
  max-width: 280px;
  min-width: 160px;
  color: var(--kb-text-subtle);
}
.map-filter > svg {
  position: absolute;
  left: 10px;
  pointer-events: none;
}
.map-filter input {
  width: 100%;
  min-height: 34px;
  padding: 5px 30px 5px 30px;
  border: 1px solid var(--kb-border);
  border-radius: 6px;
  background: var(--kb-input-bg);
  color: var(--kb-text);
  font-size: 13px;
}
.map-filter input::-webkit-search-cancel-button {
  -webkit-appearance: none;
}
.map-filter .map-filter-clear {
  position: absolute;
  right: 2px;
  min-height: 28px;
  min-width: 28px;
  padding: 0;
  border: 0;
  background: transparent;
}
.map-filter-empty {
  margin: 0;
  padding: 10px 18px;
  border-top: 1px solid var(--kb-border);
  color: var(--kb-text-muted);
  font-size: 13px;
}
.map-zoom {
  margin-inline-start: auto;
  gap: 0;
}
.map-zoom button:first-child {
  border-radius: 6px 0 0 6px;
}
.map-zoom button:nth-child(2) {
  border-radius: 0;
  border-left: 0;
  border-right: 0;
  min-width: 52px;
  font-variant-numeric: tabular-nums;
}
.map-zoom button:last-child {
  border-radius: 0 6px 6px 0;
}
.chapter-overview button {
  display: inline-flex;
  gap: 5px;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 4px 10px;
  border: 1px solid var(--kb-border);
  background: var(--kb-surface);
  color: var(--kb-text-muted);
  border-radius: 6px;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.chapter-overview button:disabled {
  opacity: 0.4;
  cursor: default;
}
.chapter-overview button:hover:enabled,
.chapter-overview a:hover {
  background: var(--kb-surface-hover);
  color: var(--kb-accent);
}
.chapter-overview :focus-visible {
  outline: 2px solid var(--kb-accent);
  outline-offset: -2px;
}

.map-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  border-top: 1px solid var(--kb-border);
}
.map-workspace.has-inspector {
  grid-template-columns: minmax(0, 1fr) 360px;
}
.map-canvas {
  max-height: min(72vh, 720px);
  overflow: auto;
  background: radial-gradient(var(--kb-border) 0.9px, transparent 1px) 0 0 / 16px 16px;
  cursor: grab;
}
.map-canvas.panning {
  cursor: grabbing;
  user-select: none;
}
.map-tree {
  --branch: 22px;
  display: flex;
  align-items: flex-start;
  width: max-content;
  min-width: 100%;
  box-sizing: border-box;
  padding: 24px 22px;
}
.map-root,
.map-node {
  border: 1px solid var(--kb-border-strong);
  border-radius: 10px;
  background: var(--kb-surface);
}
.map-root {
  flex: none;
  padding: 11px 14px;
  max-width: 12.5rem;
  font-size: 14px;
  font-weight: 700;
  line-height: 1.45;
  color: var(--kb-accent);
  border-color: var(--kb-selected-border);
  background: var(--kb-selected-bg);
}
.map-branches {
  display: grid;
  gap: 0;
  list-style: none;
  padding: 0 0 0 var(--branch);
  margin: 0;
}
.map-branch {
  position: relative;
  display: flex;
  align-items: flex-start;
  padding: 0 0 10px var(--branch);
}
.map-branch::before,
.map-branch::after {
  content: '';
  position: absolute;
  left: 0;
  border-color: var(--kb-border-strong);
  border-style: solid;
  border-width: 0;
}
.map-branch::before {
  top: 0;
  bottom: 0;
  border-left-width: 1px;
}
.map-branch:first-child::before {
  top: 24px;
}
.map-branch:last-child::before {
  bottom: calc(100% - 24px);
}
.map-branch::after {
  top: 24px;
  width: var(--branch);
  border-top-width: 1px;
}
.map-branch:first-child::after {
  left: calc(-1 * var(--branch));
  width: calc(2 * var(--branch));
}
.map-node {
  display: flex;
  align-items: stretch;
  width: 288px;
  overflow: hidden;
  transition:
    border-color var(--kb-duration-fast),
    background-color var(--kb-duration-fast);
}
.map-node-active,
.map-node-inspected {
  border-color: var(--kb-selected-border);
  background: var(--kb-selected-bg);
}
.map-node-match {
  border-color: var(--kb-accent);
}
.map-node > a {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: flex-start;
  gap: 9px;
  min-height: 48px;
  padding: 9px 11px;
  line-height: 1.45;
  font-size: 13.5px;
  color: var(--kb-text);
}
.map-node > a svg {
  flex-shrink: 0;
  margin-top: 2px;
  color: var(--kb-text-muted);
}
.map-folder > a svg {
  box-sizing: content-box;
  padding: 4px;
  border: 1px solid var(--kb-icon-tile-border);
  border-radius: 6px;
  background: var(--kb-icon-tile-bg);
  color: var(--kb-accent);
}
.map-node-body {
  display: grid;
  gap: 3px;
  min-width: 0;
  flex: 1;
}
.map-node-kicker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: var(--kb-text-subtle);
}
.map-order {
  font-weight: 700;
  color: var(--kb-accent);
  font-variant-numeric: tabular-nums;
}
.map-count {
  font-variant-numeric: tabular-nums;
}
.map-status-badge {
  padding: 0 6px;
  border-radius: 99px;
  background: var(--kb-accent);
  color: var(--kb-accent-ink);
  font-size: 10px;
  font-weight: 700;
  line-height: 1.6;
}
.map-status-badge.subtle-badge {
  background: var(--kb-surface-secondary);
  color: var(--kb-accent);
  border: 1px solid var(--kb-selected-border);
}
.map-node-title {
  overflow-wrap: break-word;
  word-break: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.map-folder > a .map-node-title,
.map-node > a[aria-current] .map-node-title {
  font-weight: 650;
}
.map-node > a[aria-current] .map-node-title {
  color: var(--kb-accent);
}
.map-node-toggle {
  width: 38px;
  flex-shrink: 0;
  border: 0;
  border-left: 1px solid var(--kb-border);
  border-radius: 0;
}

.map-inspector {
  display: flex;
  flex-direction: column;
  max-height: min(72vh, 720px);
  border-left: 1px solid var(--kb-border);
  background: var(--kb-surface);
  min-width: 0;
}
.map-inspector-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  padding: 16px 16px 12px;
  border-bottom: 1px solid var(--kb-border);
}
.map-inspector-kicker {
  display: block;
  font-size: 11px;
  color: var(--kb-accent);
  margin-bottom: 4px;
}
.map-inspector-head h3 {
  margin: 0;
  font-size: 16px;
  line-height: 1.4;
  color: var(--kb-text);
  overflow-wrap: break-word;
}
.map-inspector-close {
  flex: none;
  width: 32px;
  height: 32px;
  padding: 0;
}
.map-inspector-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 16px;
  border-bottom: 1px solid var(--kb-border);
  background: var(--kb-surface-secondary);
}
.map-inspector-cta a.button.primary {
  color: var(--kb-accent-ink);
  background: var(--kb-accent);
}
.map-inspector-cta a.button.primary:hover {
  background: var(--kb-accent-hover);
  color: var(--kb-accent-ink);
}
.map-inspector-count {
  font-size: 11.5px;
  color: var(--kb-text-subtle);
}

.map-sections {
  font-size: 13px;
}
.map-sections-docked {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 14px 16px;
}
.map-sections-inline {
  margin-top: 8px;
  padding: 12px 14px;
  border: 1px solid var(--kb-border-strong);
  border-radius: 10px;
  background: var(--kb-surface-secondary);
}
.map-sections-desc {
  margin: 0 0 12px;
  line-height: 1.65;
  color: var(--kb-text-muted);
}
.map-sections ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 2px;
}
.map-sections li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 2px 6px;
  align-items: center;
}
.map-sections .map-preview-toggle {
  min-width: 32px;
  min-height: 32px;
  padding: 4px;
  border-color: transparent;
  background: transparent;
}
.map-sections p.map-preview {
  grid-column: 1 / -1;
  margin: 2px 0 8px;
  padding: 8px 10px;
  border-left: 2px solid var(--kb-accent);
  border-radius: 0 6px 6px 0;
  background: var(--kb-surface-hover);
  color: var(--kb-text-muted);
  line-height: 1.65;
  overflow-wrap: break-word;
}
.map-sections li a {
  display: block;
  padding: 6px 6px;
  border-radius: 6px;
  line-height: 1.45;
  color: var(--kb-text);
}
.map-sections .subordinate {
  margin-left: 14px;
}
.map-sections .subordinate a {
  font-size: 12.5px;
  color: var(--kb-text-muted);
}
.map-open-link {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: 6px;
  color: var(--kb-accent);
  font-weight: 600;
}

.map-inspector-nav {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--kb-border);
  background: var(--kb-surface-secondary);
}
.map-inspector-nav button {
  min-width: 0;
  justify-content: flex-start;
  font-size: 12px;
  padding: 6px 8px;
}
.map-inspector-nav button.next {
  justify-content: flex-end;
}
.map-inspector-nav button span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

@media (max-width: 980px) {
  .map-workspace.has-inspector {
    grid-template-columns: minmax(0, 1fr) 310px;
  }
  .map-node {
    width: 248px;
  }
}

@media (max-width: 760px) {
  .map-header {
    padding: 12px 14px;
  }
  .map-summary,
  .map-guide {
    padding: 0 14px 8px;
  }
  .map-tools {
    padding: 4px 14px 12px;
  }
  .map-filter {
    max-width: none;
    flex-basis: 100%;
    order: 3;
  }
  .map-filter input {
    min-height: 44px;
    font-size: 16px;
  }
  .map-workspace,
  .map-workspace.has-inspector {
    grid-template-columns: minmax(0, 1fr);
  }
  .map-canvas {
    max-height: none;
    overflow: visible;
    background: var(--kb-bg);
    cursor: default;
  }
  .map-tree {
    display: block;
    width: 100%;
    min-width: 0;
    padding: 12px;
    --branch: 12px;
  }
  .map-root {
    display: inline-block;
    max-width: 100%;
    margin-bottom: 12px;
  }
  .map-branch {
    display: block;
    min-width: 0;
    padding: 0 0 10px var(--branch);
  }
  .map-branch:first-child::after {
    left: 0;
    width: var(--branch);
  }
  .map-branch:first-child::before {
    top: -12px;
  }
  .map-node {
    width: 100%;
  }
  .map-node > a {
    min-height: 48px;
    padding: 10px 12px;
  }
  .map-node-toggle {
    width: 46px;
    min-height: 48px;
  }
  .map-branch > .map-branches {
    margin: 10px 0 0;
    padding-left: 10px;
  }
  .map-sections li a {
    min-height: 42px;
    display: flex;
    align-items: center;
  }
  .map-sections .map-preview-toggle {
    min-width: 44px;
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .map-node,
  .chapter-overview button {
    transition: none;
  }
}
</style>
