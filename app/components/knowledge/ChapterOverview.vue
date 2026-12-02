<script setup lang="ts">
import { GitBranch, Minus, Plus } from 'lucide-vue-next'
import type { Folder } from '~/types/knowledge'
import { buildChapterMap, type ChapterMapNode } from '~/utils/chapter-map'

const props = defineProps<{
  folder: Folder
  summary?: string
  compact?: boolean
  current?: string
}>()
const { folders, documents } = useKnowledge()
const { t } = useLocale()
const tree = computed(() =>
  buildChapterMap(props.folder, folders.value, documents.value),
)
const expanded = ref(new Set<string>())
const visible = ref(!props.compact)
const ready = ref(false)
onMounted(() => {
  ready.value = true
})
const scale = ref(100)
const canvas = ref<HTMLElement>()
function toggle(id: string) {
  if (expanded.value.has(id)) expanded.value.delete(id)
  else expanded.value.add(id)
}
function expandAll() {
  function visit(node: ChapterMapNode) {
    expanded.value.add(node.id)
    node.children.forEach(visit)
  }
  tree.value.children.forEach(visit)
}
function collapse() {
  expanded.value.clear()
  canvas.value?.scrollTo(0, 0)
}
</script>

<template>
  <section class="chapter-overview" :aria-label="t('chapterMap')">
    <header class="map-header">
      <div>
        <GitBranch :size="21" aria-hidden="true" />
        <h2>{{ t('chapterMap') }}</h2>
      </div>
      <button
        v-if="current"
        type="button"
        :disabled="!ready"
        :aria-expanded="visible"
        @click="visible = !visible"
      >
        {{ t(visible ? 'mapHide' : 'mapShow') }}
      </button>
    </header>
    <template v-if="visible">
      <p v-if="summary" class="map-summary">{{ summary }}</p>
      <p class="map-guide">{{ t('mapGuide') }}</p>
      <fieldset v-if="tree.children.length" class="map-tools" :disabled="!ready">
        <button type="button" @click="expandAll">{{ t('mapExpandAll') }}</button>
        <button type="button" @click="collapse">{{ t('mapCollapseAll') }}</button>
        <div class="map-zoom">
          <button
            type="button"
            :disabled="scale <= 75"
            :aria-label="t('mapZoomOut')"
            @click="scale -= 25"
          >
            <Minus :size="14" />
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
            <Plus :size="14" />
          </button>
        </div>
      </fieldset>
      <div
        v-if="tree.children.length"
        ref="canvas"
        class="map-canvas"
        tabindex="0"
        role="region"
        :aria-label="t('chapterMap')"
      >
        <div class="map-tree" :style="{ zoom: scale / 100 }">
          <span class="map-root">{{ folder.name }}</span>
          <ul class="map-branches">
            <ChapterMapBranch
              v-for="node in tree.children"
              :key="node.id"
              :node="node"
              :expanded="expanded"
              :ready="ready"
              :current="current"
              @toggle="toggle"
            />
          </ul>
        </div>
      </div>
      <p v-else class="map-guide">{{ t('emptyFolder') }}</p>
    </template>
  </section>
</template>

<style>
.chapter-overview {
  margin: 24px 0 32px;
  border: 1px solid var(--kb-border);
  border-radius: 16px;
  overflow: hidden;
  background: var(--kb-surface);
}
.map-header,
.map-header > div,
.map-tools,
.map-zoom {
  display: flex;
  align-items: center;
  gap: 8px;
}
.map-header {
  justify-content: space-between;
  padding: 16px 20px;
  color: var(--kb-accent);
}
.map-header h2 {
  margin: 0;
  font-size: 19px;
  color: var(--kb-text);
}
.map-summary,
.map-guide {
  margin: 0;
  padding: 0 20px 10px;
  line-height: 1.7;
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
  padding: 2px 16px 10px;
}
.map-zoom {
  margin-inline-start: auto;
  gap: 0;
}
.chapter-overview button {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  justify-content: center;
  min-height: 34px;
  padding: 4px 9px;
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
.map-canvas {
  max-height: min(72vh, 730px);
  overflow: auto;
  border-top: 1px solid var(--kb-border);
  background: radial-gradient(var(--kb-border) 0.9px, transparent 1px) 0 0 / 16px 16px;
}
.map-tree {
  --branch: 22px;
  display: flex;
  align-items: flex-start;
  width: max-content;
  min-width: 100%;
  box-sizing: border-box;
  padding: 24px;
}
.map-root,
.map-node,
.map-sections {
  border: 1px solid var(--kb-border-strong);
  border-radius: 9px;
  background: var(--kb-surface);
}
.map-root {
  padding: 10px 14px;
  max-width: 12rem;
  font-weight: 700;
  color: var(--kb-accent);
  border-color: currentColor;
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
  padding: 0 0 12px var(--branch);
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
  top: 21px;
}
.map-branch:last-child::before {
  bottom: calc(100% - 21px);
}
.map-branch::after {
  top: 21px;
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
  width: 222px;
  overflow: hidden;
}
.map-node a {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 8px;
  min-height: 42px;
  padding: 8px 10px;
  overflow-wrap: anywhere;
  line-height: 1.45;
  font-size: 14px;
  color: var(--kb-text);
}
.map-node a svg {
  flex-shrink: 0;
  color: var(--kb-text-muted);
}
.map-folder a svg {
  box-sizing: content-box;
  padding: 4px;
  border: 1px solid var(--kb-icon-tile-border);
  border-radius: 6px;
  background: var(--kb-icon-tile-bg);
  color: var(--kb-accent);
}
.map-folder a,
.map-node a[aria-current] {
  font-weight: 650;
}
.map-node a[aria-current] {
  color: var(--kb-accent);
}
.map-node button {
  width: 35px;
  flex-shrink: 0;
  border: 0;
  border-left: 1px solid var(--kb-border);
  border-radius: 0;
}
.map-sections {
  position: relative;
  width: 280px;
  padding: 12px 14px;
  margin-left: var(--branch);
  font-size: 13px;
}
.map-sections::before {
  content: '';
  position: absolute;
  top: 20px;
  right: 100%;
  width: var(--branch);
  border-top: 1px solid var(--kb-border-strong);
}
.map-sections p {
  margin: 0 0 8px;
  line-height: 1.65;
  color: var(--kb-text-muted);
}
.map-sections ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
.map-sections li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1px 4px;
  align-items: center;
}
.map-sections .map-preview-toggle {
  min-width: 30px;
  min-height: 30px;
  padding: 4px;
  border-color: transparent;
}
.map-sections p.map-preview {
  grid-column: 1 / -1;
  margin: 0 2px 9px;
  padding: 6px 10px;
  border-left: 2px solid var(--kb-accent);
  background: var(--kb-surface-hover);
  overflow-wrap: anywhere;
}
.map-sections li a {
  display: block;
  padding: 5px 4px;
  color: var(--kb-text);
}
.map-sections .subordinate {
  margin-left: 12px;
}
@media (max-width: 640px) {
  .map-tree {
    display: block;
    width: 100%;
    min-width: 260px;
    padding: 14px;
    --branch: 10px;
  }
  .map-root {
    display: inline-block;
    margin-bottom: 12px;
  }
  .map-branch {
    display: block;
    min-width: 0;
  }
  .map-branch:first-child::after {
    left: 0;
    width: var(--branch);
  }
  .map-branch:first-child::before {
    top: -12px;
  }
  .map-node,
  .map-sections {
    width: 100%;
  }
  .map-branch > .map-branches,
  .map-sections {
    margin: 10px 0 0;
  }
  .map-sections::before {
    display: none;
  }
  .map-node button {
    width: 44px;
    min-height: 44px;
  }
}
</style>
