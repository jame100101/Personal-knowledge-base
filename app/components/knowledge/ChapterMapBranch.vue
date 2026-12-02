<script setup lang="ts">
import { ChevronDown, ChevronRight, FileText, FolderClosed } from 'lucide-vue-next'
import type { ChapterMapNode } from '~/utils/chapter-map'
import { extractMapSections } from '~/utils/markdown'

const props = defineProps<{
  node: ChapterMapNode
  ready: boolean
  expanded: Set<string>
  current?: string
}>()
const emit = defineEmits<{ toggle: [id: string] }>()
const { t } = useLocale()
const open = computed(() => props.expanded.has(props.node.id))
const previewId = ref<string | null>(null)
const headings = computed(() =>
  props.node.document ? extractMapSections(props.node.document.content) : [],
)
</script>

<template>
  <li class="map-branch">
    <div class="map-node" :class="{ 'map-folder': !node.document }">
      <NuxtLink
        :to="node.path"
        :aria-current="current === node.id ? 'page' : undefined"
        :prefetch="false"
      >
        <component
          :is="node.document ? FileText : FolderClosed"
          :size="16"
          aria-hidden="true"
        />
        {{ node.label }}
      </NuxtLink>
      <button
        v-if="node.document || node.children.length"
        type="button"
        :aria-label="
          t(open ? 'mapCloseNode' : 'mapOpenNode').replace('{name}', node.label)
        "
        :disabled="!ready"
        :aria-expanded="open"
        @click="emit('toggle', node.id)"
      >
        <component
          :is="open ? ChevronDown : ChevronRight"
          :size="17"
          aria-hidden="true"
        />
      </button>
    </div>
    <ul v-if="open && node.children.length" class="map-branches">
      <ChapterMapBranch
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :ready="ready"
        :expanded="expanded"
        :current="current"
        @toggle="emit('toggle', $event)"
      />
    </ul>
    <div v-else-if="open && node.document" class="map-sections">
      <p v-if="node.description">{{ node.description }}</p>
      <ul v-if="headings.length">
        <li
          v-for="heading in headings"
          :key="heading.id"
          :class="{ subordinate: heading.level > 2 }"
        >
          <a :href="node.path + '#' + heading.id">{{ heading.title }}</a>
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
      <NuxtLink v-else :to="node.path">{{ t('startReading') }}</NuxtLink>
    </div>
  </li>
</template>
