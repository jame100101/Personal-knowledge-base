<script setup lang="ts">
import { ChevronDown, ChevronRight, FileText, FolderClosed } from 'lucide-vue-next'
import type { ChapterMapNode } from '~/utils/chapter-map'
import { extractMapSections } from '~/utils/markdown'

const props = defineProps<{
  node: ChapterMapNode
  ready: boolean
  expanded: Set<string>
  inspectedId: string | null
  current?: string
  lastRead?: string | null
  isMobile: boolean
  filterQuery: string
}>()

const emit = defineEmits<{
  toggle: [node: ChapterMapNode]
  navigate: [node: ChapterMapNode]
}>()

const { t } = useLocale()

const isFolder = computed(() => !props.node.document)
const open = computed(() =>
  isFolder.value
    ? props.expanded.has(props.node.id)
    : props.isMobile
      ? props.expanded.has(props.node.id)
      : props.inspectedId === props.node.id,
)

const previewId = ref<string | null>(null)
const headings = computed(() =>
  props.node.document ? extractMapSections(props.node.document.content) : [],
)

const isCurrent = computed(() => props.current === props.node.id)
const isLastRead = computed(
  () => !isCurrent.value && props.lastRead === props.node.id,
)

const isMatch = computed(() => {
  const q = props.filterQuery.trim().toLocaleLowerCase()
  if (!q) return false
  if (props.node.label.toLocaleLowerCase().includes(q)) return true
  if ((props.node.description || '').toLocaleLowerCase().includes(q)) return true
  return headings.value.some((h) => h.title.toLocaleLowerCase().includes(q))
})

const filteredHeadings = computed(() => {
  const q = props.filterQuery.trim().toLocaleLowerCase()
  if (!q) return headings.value
  const matched = headings.value.filter(
    (h) =>
      h.title.toLocaleLowerCase().includes(q) ||
      h.preview.toLocaleLowerCase().includes(q),
  )
  return matched.length ? matched : headings.value
})
</script>

<template>
  <li class="map-branch" :data-node-id="node.id">
    <div
      class="map-node"
      :class="{
        'map-folder': isFolder,
        'map-node-active': isCurrent,
        'map-node-inspected': !isFolder && inspectedId === node.id,
        'map-node-last-read': isLastRead,
        'map-node-match': isMatch,
      }"
    >
      <NuxtLink
        :to="node.path"
        :aria-current="isCurrent ? 'page' : undefined"
        :prefetch="false"
        @click="emit('navigate', node)"
      >
        <component
          :is="node.document ? FileText : FolderClosed"
          :size="15"
          aria-hidden="true"
        />
        <span class="map-node-body">
          <span class="map-node-kicker">
            <span class="map-order mono">{{ node.orderLabel }}</span>
            <span v-if="isFolder" class="map-count">{{
              t('mapNodeCount').replace('{count}', String(node.documentCount))
            }}</span>
            <span v-else-if="node.document?.reading_time" class="map-count">
              {{ node.document.reading_time }} {{ t('minRead') }}
            </span>
            <span v-if="isCurrent" class="map-status-badge">{{
              t('mapCurrentReading')
            }}</span>
            <span v-else-if="isLastRead" class="map-status-badge subtle-badge">{{
              t('mapLastRead')
            }}</span>
          </span>
          <span class="map-node-title">{{ node.label }}</span>
        </span>
      </NuxtLink>
      <button
        v-if="node.document || node.children.length"
        type="button"
        class="map-node-toggle"
        :aria-label="
          t(open ? 'mapCloseNode' : 'mapOpenNode').replace('{name}', node.label)
        "
        :disabled="!ready"
        :aria-expanded="open"
        @click="emit('toggle', node)"
      >
        <component
          :is="open ? ChevronDown : ChevronRight"
          :size="17"
          aria-hidden="true"
        />
      </button>
    </div>

    <ul v-if="isFolder && open && node.children.length" class="map-branches">
      <ChapterMapBranch
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :ready="ready"
        :expanded="expanded"
        :inspected-id="inspectedId"
        :current="current"
        :last-read="lastRead"
        :is-mobile="isMobile"
        :filter-query="filterQuery"
        @toggle="emit('toggle', $event)"
        @navigate="emit('navigate', $event)"
      />
    </ul>

    <div v-else-if="isMobile && open && node.document" class="map-sections map-sections-inline">
      <p v-if="node.description" class="map-sections-desc">{{ node.description }}</p>
      <ul v-if="filteredHeadings.length">
        <li
          v-for="heading in filteredHeadings"
          :key="heading.id"
          :class="{ subordinate: heading.level > 2 }"
        >
          <a
            :href="node.path + '#' + heading.id"
            @click="emit('navigate', node)"
            >{{ heading.title }}</a
          >
          <button
            v-if="heading.preview"
            type="button"
            class="map-preview-toggle"
            :aria-expanded="previewId === heading.id"
            :aria-label="
              t(previewId === heading.id ? 'mapCloseNode' : 'mapPreview').replace(
                '{name}',
                heading.title,
              )
            "
            @click="previewId = previewId === heading.id ? null : heading.id"
          >
            <component
              :is="previewId === heading.id ? ChevronDown : ChevronRight"
              :size="14"
              aria-hidden="true"
            />
          </button>
          <p v-if="heading.preview && previewId === heading.id" class="map-preview">
            {{ heading.preview }}
          </p>
        </li>
      </ul>
      <NuxtLink v-else :to="node.path" class="map-open-link" @click="emit('navigate', node)">{{
        t('startReading')
      }}</NuxtLink>
    </div>
  </li>
</template>
