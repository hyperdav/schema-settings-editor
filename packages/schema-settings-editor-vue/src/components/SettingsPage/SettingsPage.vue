<script setup lang="ts">
import { computed, ref, watch } from 'vue';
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
import type {
  SettingsEditorMessage,
  SettingsEditorMessageKind,
  SettingsEditorMessageSource,
} from '../../settings-editor-messages';
import FieldEditorBody from '../FieldEditorBody/FieldEditorBody.vue';
import StatusBanner from '../StatusBanner/StatusBanner.vue';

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
    /** When false, do not render built-in banners (still emits `message`) */
    showBanners?: boolean;
    fetchSettings: () => Promise<SettingsGetResponse>;
    saveSettings: (settings: Record<string, unknown>) => Promise<void>;
    /** Default row key strategy; per-key override via `rowKeyStrategies` */
    rowKeyStrategy?: 'slugFromValue' | 'none';
    rowKeyStrategies?: Record<string, 'slugFromValue' | 'none'>;
    /** Help text above editor (inventory nav `note`) */
    notes?: Record<string, string>;
    /** Collection thead overrides by property name */
    columnHeaders?: Record<string, Record<string, string>>;
  }>(),
  {
    labels: () => ({}),
    rowKeyStrategy: 'none',
    useDefaultTheme: true,
    showBanners: true,
  },
);

function navMetaFromProps(): Record<string, { note?: string; columnHeaders?: Record<string, string> }> {
  const meta: Record<string, { note?: string; columnHeaders?: Record<string, string> }> = {};
  for (const key of props.keys) {
    const note = props.notes?.[key];
    const columnHeaders = props.columnHeaders?.[key];
    if (note || columnHeaders) {
      meta[key] = { ...(note ? { note } : {}), ...(columnHeaders ? { columnHeaders } : {}) };
    }
  }
  return meta;
}

function rowKeyStrategyFor(field: FieldDef): 'slugFromValue' | 'none' {
  return props.rowKeyStrategies?.[field.key] ?? props.rowKeyStrategy ?? 'none';
}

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
  message: [message: SettingsEditorMessage];
}>();

const loading = ref(true);
const saving = ref(false);
const bannerMessage = ref<SettingsEditorMessage | null>(null);
const internalActiveKey = ref(props.activeKey ?? props.keys[0] ?? '');

let nextMessageId = 0;

function createMessageId(): string {
  nextMessageId += 1;
  return `sse-msg-${nextMessageId}`;
}

function postMessage(
  kind: SettingsEditorMessageKind,
  text: string,
  source?: SettingsEditorMessageSource,
) {
  const message: SettingsEditorMessage = {
    id: createMessageId(),
    kind,
    text,
    ...(source ? { source } : {}),
  };
  emit('message', message);
  if (props.showBanners) {
    bannerMessage.value = message;
  }
}

function clearBanner() {
  bannerMessage.value = null;
}

const activeKey = computed({
  get: () => props.activeKey ?? internalActiveKey.value,
  set: (key: string) => {
    internalActiveKey.value = key;
    emit('update:activeKey', key);
  },
});
const fields = ref<FieldDef[]>([]);
const rawSettings = ref<Record<string, unknown>>({});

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
    postMessage('error', result.message, 'jsonToggle');
    return;
  }
  clearBanner();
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
  clearBanner();
  try {
    const resp = await props.fetchSettings();
    rawSettings.value = resp.settings;
    fields.value = buildFieldDefs(
      resp.editorSchema,
      resp.constraints,
      props.keys,
      props.labels,
      navMetaFromProps(),
    );
    for (const f of fields.value) {
      hydrateField(f, resp.settings[f.key]);
    }
  } catch (e) {
    postMessage(
      'error',
      e instanceof Error ? e.message : 'Failed to load settings',
      'load',
    );
  } finally {
    loading.value = false;
  }
}

async function save() {
  saving.value = true;
  clearBanner();
  const out: Record<string, unknown> = { ...rawSettings.value };
  for (const f of fields.value) {
    const result = serializeField(f, { rowKeyStrategy: rowKeyStrategyFor(f) });
    if (!result.ok) {
      postMessage('error', result.message, 'serialize');
      saving.value = false;
      return;
    }
    out[f.key] = result.value;
  }
  try {
    await props.saveSettings(out);
    rawSettings.value = out;
    postMessage('success', 'Saved', 'save');
  } catch (e) {
    postMessage('error', e instanceof Error ? e.message : 'Save failed', 'save');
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
  clearBanner();
});

watch(
  () => props.activeKey,
  (key) => {
    if (key != null) internalActiveKey.value = key;
  },
);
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
    <div v-if="showBanners && bannerMessage" class="sse-page-banner">
      <StatusBanner
        :kind="bannerMessage.kind"
        :text="bannerMessage.text"
        @dismiss="clearBanner"
      />
    </div>
    <div class="sse-settings-page-body">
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
            <template v-if="schemaMissingJson">
              <p class="sse-note sse-json-fallback-note">
                No editor schema returned for this key (often a stale demo API). Restart
                <code>SettingsEditor.Demo.Api</code> and refresh.
              </p>
            </template>
            <FieldEditorBody
              v-else
              :field="activeField"
              @add-row="onAddRow"
              @remove-row="onRemoveRow"
            />
          </div>

          <footer class="sse-actions">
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
  </div>
</template>

<style src="../../styles/settings-editor.layout.css"></style>
<style src="../../styles/settings-editor.theme.css"></style>
