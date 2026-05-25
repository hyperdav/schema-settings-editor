<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import {
  addTableRow,
  buildFieldDefs,
  effectiveEditor,
  hydrateField,
  removeTableRow,
  serializeField,
  setForceJsonEditor,
  type FieldDef,
  type SettingsGetResponse,
} from '@hyperdav/schema-settings-editor';
import StringListEditor from '../StringListEditor/StringListEditor.vue';
import TableEditor from '../TableEditor/TableEditor.vue';

const props = withDefaults(
  defineProps<{
    keys: string[];
    labels?: Record<string, string>;
    activeKey?: string;
    /** CSS length for editor panel width, e.g. `100%`, `960px` */
    panelWidth?: string;
    /**
     * Fixed panel height (pins footer, scrolls `.sse-editor-body`).
     * Omit for document flow — footer follows content, page may scroll.
     */
    editorHeight?: string;
    /** Grid shell height when `editorHeight` is set, e.g. `100%` inside a flex host */
    layoutHeight?: string;
    /** Force fixed panel layout without `editorHeight` (or set via CSS + `.sse-editor--fixed`) */
    fixedPanel?: boolean;
    /** When false, skip default theme (layout CSS still applies) */
    useDefaultTheme?: boolean;
    fetchSettings: () => Promise<SettingsGetResponse>;
    saveSettings: (settings: Record<string, unknown>) => Promise<void>;
    rowKeyStrategy?: 'slugFromValue' | 'none';
  }>(),
  {
    labels: () => ({}),
    rowKeyStrategy: 'none',
    useDefaultTheme: true,
  },
);

/** Pinned footer + internal scroll; default on when `fixedPanel` or `editorHeight` is set */
const fixedPanel = computed(() => props.fixedPanel ?? !!props.editorHeight);

const pageStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.panelWidth) style['--sse-panel-width'] = props.panelWidth;
  if (props.layoutHeight) {
    style['--sse-layout-height'] = props.layoutHeight;
    // Direct height so % resolves reliably (var(--sse-layout-height) alone can stay content-sized)
    style.height = props.layoutHeight;
  }
  if (props.editorHeight) style['--sse-editor-height'] = props.editorHeight;
  return style;
});

const emit = defineEmits<{
  'update:activeKey': [key: string];
}>();

const loading = ref(true);
const saving = ref(false);
const error = ref('');
const savedMessage = ref('');
const internalActiveKey = ref(props.activeKey ?? props.keys[0] ?? '');

const activeKey = computed({
  get: () => props.activeKey ?? internalActiveKey.value,
  set: (key: string) => {
    internalActiveKey.value = key;
    emit('update:activeKey', key);
  },
});
const fields = ref<FieldDef[]>([]);
const rawSettings = ref<Record<string, unknown>>({});

let savedMessageTimer: ReturnType<typeof setTimeout> | undefined;

function showSavedFeedback() {
  savedMessage.value = 'Saved';
  if (savedMessageTimer) clearTimeout(savedMessageTimer);
  savedMessageTimer = setTimeout(() => {
    savedMessage.value = '';
    savedMessageTimer = undefined;
  }, 2500);
}

const activeField = computed(() => fields.value.find((f) => f.key === activeKey.value));

const useJson = computed(() => {
  const f = activeField.value;
  return f ? effectiveEditor(f) === 'json' : false;
});

const jsonFallback = computed(() => !!activeField.value?._useJsonFallback);

const forceJsonEditor = computed(() => !!activeField.value?._forceJsonEditor);

/** Schema missing from API — buildFieldDefs falls back to editor: json */
const schemaMissingJson = computed(() => {
  const f = activeField.value;
  return !!f && f.editor === 'json' && !jsonFallback.value && !forceJsonEditor.value;
});

function onJsonViewToggle(enabled: boolean) {
  const f = activeField.value;
  if (!f || jsonFallback.value) return;
  const result = setForceJsonEditor(f, enabled, rawSettings.value[f.key]);
  if (!result.ok) {
    error.value = result.message;
    return;
  }
  error.value = '';
}

const showHideInactive = computed(() => {
  const f = activeField.value;
  return !!f?.softDelete && f.editor === 'table' && !useJson.value;
});

const inactiveCount = computed(() => {
  const rows = activeField.value?.rows ?? [];
  return rows.filter((r) => r.active === false).length;
});

const hideInactive = computed({
  get: () => activeField.value?.hideInactive !== false,
  set: (v: boolean) => {
    const f = activeField.value;
    if (f) f.hideInactive = v;
  },
});

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const resp = await props.fetchSettings();
    rawSettings.value = resp.settings;
    fields.value = buildFieldDefs(
      resp.editorSchema,
      resp.constraints,
      props.keys,
      props.labels,
    );
    for (const f of fields.value) {
      hydrateField(f, resp.settings[f.key]);
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Failed to load settings';
  } finally {
    loading.value = false;
  }
}

async function save() {
  saving.value = true;
  savedMessage.value = '';
  error.value = '';
  const out: Record<string, unknown> = { ...rawSettings.value };
  for (const f of fields.value) {
    const result = serializeField(f, { rowKeyStrategy: props.rowKeyStrategy });
    if (!result.ok) {
      error.value = result.message;
      saving.value = false;
      return;
    }
    out[f.key] = result.value;
  }
  try {
    await props.saveSettings(out);
    rawSettings.value = out;
    showSavedFeedback();
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Save failed';
  } finally {
    saving.value = false;
  }
}

function onAddRow() {
  const f = activeField.value;
  if (f) addTableRow(f);
}

function onRemoveRow(index: number) {
  const f = activeField.value;
  if (f) removeTableRow(f, index);
}

watch(() => props.keys, load, { immediate: true });

watch(activeKey, () => {
  savedMessage.value = '';
  if (savedMessageTimer) {
    clearTimeout(savedMessageTimer);
    savedMessageTimer = undefined;
  }
});

watch(
  () => props.activeKey,
  (key) => {
    if (key != null) internalActiveKey.value = key;
  },
);

onBeforeUnmount(() => {
  if (savedMessageTimer) clearTimeout(savedMessageTimer);
});
</script>

<template>
  <div
    class="sse-settings-page"
    :class="{
      'sse--no-theme': !useDefaultTheme,
      'sse-settings-page--fixed': fixedPanel,
    }"
    :style="pageStyle"
  >
    <nav class="sse-nav">
      <button
        v-for="key in keys"
        :key="key"
        type="button"
        :class="{ active: key === activeKey }"
        @click="activeKey = key"
      >
        {{ labels[key] ?? key }}
      </button>
    </nav>
    <section class="sse-editor" :class="{ 'sse-editor--fixed': fixedPanel }">
      <div v-if="loading" class="sse-editor-body sse-editor-body--centered">
        <p class="sse-status">Loading settings…</p>
      </div>
      <div v-else-if="error" class="sse-editor-body sse-editor-body--centered">
        <p class="sse-error">{{ error }}</p>
      </div>
      <div v-else-if="!activeField" class="sse-editor-body sse-editor-body--centered">
        <p class="sse-status">No field selected.</p>
      </div>
      <template v-else>
        <header class="sse-editor-header">
          <div class="sse-editor-header-top">
            <h2 class="sse-editor-title">{{ activeField.label }}</h2>
            <label v-if="showHideInactive" class="sse-hide-inactive sse-editor-header-actions">
              <span class="sse-hide-inactive-label">Hide inactive ({{ inactiveCount }})</span>
              <span class="sse-editor-header-checkbox-slot">
                <input v-model="hideInactive" type="checkbox" />
              </span>
            </label>
          </div>
          <p v-if="activeField.note" class="sse-note">{{ activeField.note }}</p>
        </header>

        <div class="sse-editor-body">
          <StringListEditor
            v-if="activeField.editor === 'stringList' && !useJson"
            v-model="activeField.lines"
          />
          <TableEditor
            v-else-if="activeField.editor === 'table' && !useJson"
            :field="activeField"
            @add-row="onAddRow"
            @remove-row="onRemoveRow"
          />
          <div v-else class="sse-json">
            <p v-if="jsonFallback" class="sse-note sse-json-fallback-note">
              Showing JSON because the stored value does not match the schema editor shape.
            </p>
            <p v-else-if="schemaMissingJson" class="sse-note sse-json-fallback-note">
              No editor schema returned for this key (often a stale demo API). Restart
              <code>SettingsEditor.Demo.Api</code> and refresh.
            </p>
            <textarea v-model="activeField.jsonText" rows="12" class="sse-textarea" />
          </div>
        </div>

        <footer class="sse-actions">
          <span v-if="savedMessage" class="sse-saved sse-actions-status">{{ savedMessage }}</span>
          <div class="sse-actions-end">
            <label
              v-if="!jsonFallback"
              class="sse-json-view-toggle"
              :title="forceJsonEditor ? 'Switch to structured editor' : 'Edit raw JSON for this setting'"
            >
              <input
                type="checkbox"
                :checked="forceJsonEditor"
                :disabled="saving"
                @change="onJsonViewToggle(($event.target as HTMLInputElement).checked)"
              />
              <span>JSON view</span>
            </label>
            <button
              type="button"
              class="sse-btn sse-btn--primary sse-actions-save"
              :disabled="saving"
              @click="save"
            >
              {{ saving ? 'Saving…' : 'Save' }}
            </button>
          </div>
        </footer>
      </template>
    </section>
  </div>
</template>

<style src="../../styles/settings-editor.layout.css"></style>
<style src="../../styles/settings-editor.theme.css"></style>
